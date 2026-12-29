import test from 'node:test'
import assert from 'node:assert/strict'
import { wave } from '../web/src/media/wave.js'
import { checkGlb } from '../web/src/media/geometry.js'
import { resultKind } from '../web/src/media/bridge.js'

test('PCM clipping, stereo interleaving, frame counts and gain validation', async () => {
  const input = {
    length: 4,
    sampleRate: 16000,
    numberOfChannels: 2,
    getChannelData: (i) => [0, 1, 0.25, 0].map((n) => (i ? -n : n)),
  }
  const blob = wave(input, 1 / 16000, 3 / 16000, 0, false)
  const bytes = new DataView(await blob.arrayBuffer())
  assert.equal(bytes.byteLength, 52)
  assert.equal(bytes.getUint32(24, true), 16000)
  assert.equal(bytes.getInt16(44, true), 32767)
  assert.equal(bytes.getInt16(46, true), -32768)
  assert.equal(bytes.getInt16(48, true), 8192)
  assert.throws(() => wave(input, 0, 1, 24, false), /level/)
})
test('GLB importer rejects invalid headers and linked resources before loading textures', () => {
  assert.throws(() => checkGlb(new ArrayBuffer(50)), /binary/)
  const body = Buffer.from(JSON.stringify({ images: [{ uri: 'https://example.com/img.png' }] }))
  const file = new ArrayBuffer(body.byteLength + 20),
    view = new DataView(file)
  ;[0x46546c67, 2, file.byteLength, body.byteLength, 0x4e4f534a].forEach((v, i) =>
    view.setUint32(4 * i, v, true),
  )
  new Uint8Array(file, 20).set(body)
  assert.throws(() => checkGlb(file), /self-contained/)
})
test('hosted previews use typed media or file paths and ignore query strings', () => {
  assert.equal(resultKind('https://example.org/asset?ext=.png', 'audio/wav'), 'audio')
  assert.equal(resultKind('https://example.org/model.GLB?token=1'), 'mesh')
  assert.equal(resultKind('https://example.org/media', 'model/gltf-binary'), 'mesh')
  assert.equal(resultKind('https://example.org/open?url=.mp4'), '')
  assert.equal(resultKind('javascript:foo.wav'), '')
})

test('media edits restore the original, branch after undo, and drop history on a fresh source', async () => {
  const { editHistory } = await import('../web/src/media/history.js')
  const undo = {}, redo = {}
  const host = { querySelector: (q) => q === '[data-undo]' ? undo : redo, addEventListener() {} }
  let state = { start: 0, end: 2 }
  const history = editHistory(host, () => state, (next) => { state = next })
  assert.equal(undo.disabled, true)
  state = { start: 0.25, end: 2 }
  history.capture()
  undo.onclick()
  assert.deepEqual(state, { start: 0, end: 2 })
  redo.onclick()
  assert.equal(state.start, 0.25)
  undo.onclick()
  state = { start: 0, end: 1 }
  history.capture()
  assert.equal(redo.disabled, true)
  history.reset()
  assert(undo.disabled && redo.disabled)
})
