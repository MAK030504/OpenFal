import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
const { createCanvas, loadImage } = createRequire(new URL('../runtime/package.json', import.meta.url))(
  '@napi-rs/canvas',
)
const kind = process.argv[2]
assert(['sprite', 'speech', 'zimage', 'workflow', 'story'].includes(kind))
const root = new URL('../docs/real-runs/', import.meta.url)
const meta = JSON.parse(await readFile(new URL(kind + '.json', root)))
assert.equal(meta.platform, 'darwin arm64')
assert(meta.seconds > 0 && meta.prompt.length > 0 && meta.revision.length === 40)
assert(['MIT', 'Apache-2.0'].includes(meta.license))
assert.equal(meta.file, kind + (kind === 'speech' ? '.wav' : kind === 'story' ? '.mp4' : '.png'))
const data = await readFile(new URL(meta.file, root))
assert.equal(meta.bytes, data.length)
assert.equal(meta.sha256, createHash('sha256').update(data).digest('hex'))
if (kind === 'story') {
  assert.equal(data.toString('ascii', 4, 8), 'ftyp')
  assert(data.includes(Buffer.from('avc1')) && data.includes(Buffer.from('mp4a')))
  assert(meta.playback.rms > 0.001 && meta.playback.sound > 0.5 && meta.playback.colors > 10)
  assert.equal(meta.playback.width, 1280)
  assert.equal(meta.playback.height, 720)
  assert.equal(meta.imageModel.license, 'MIT')
} else if (kind === 'speech') {
  assert.equal(data.toString('ascii', 0, 4), 'RIFF')
  assert.equal(data.toString('ascii', 8, 12), 'WAVE')
  assert.equal(data.readUInt32LE(24), 24000)
  assert.equal(data.readUInt16LE(34), 16)
  assert.equal(data.readUInt32LE(40), data.length - 44)
  let energy = 0
  for (let i = 44; i < data.length; i += 2) energy += data.readInt16LE(i) ** 2
  assert(data.length > 48044 && energy / (data.length / 2) > 100 ** 2)
} else {
  const image = await loadImage(data)
  assert.equal(image.width, kind === 'sprite' ? 16 : meta.width)
  assert(image.height > 0)
  if (kind === 'zimage') {
    assert.equal(meta.model, 'Z-Image Turbo')
    assert.equal(meta.quality, 'full')
    assert.equal(image.height, meta.height)
    assert(Math.min(image.width, image.height) >= 768)
    const pack = JSON.parse(
      await readFile(new URL('../runtime/workflows/z-image.files.json', import.meta.url)),
    )
    assert.equal(meta.revision, pack.revision)
    assert.equal(meta.native.sha256, meta.sha256)
    assert.deepEqual([meta.native.width, meta.native.height], [image.width, image.height])
    assert(Number.isSafeInteger(meta.native.seed) && meta.native.steps > 0)
  }
  const context = createCanvas(image.width, image.height).getContext('2d')
  context.drawImage(image, 0, 0)
  const pixels = context.getImageData(0, 0, image.width, image.height).data
  assert(new Set(new Uint32Array(pixels.buffer)).size >= 5)
  if (kind === 'sprite') {
    assert.equal(image.height, 16)
    assert.equal(meta.model, 'AnticPan/mini-pixel-art L-P1')
    const code = await readFile(new URL('../web/src/pixel/worker.js', import.meta.url), 'utf8')
    assert(code.includes(meta.revision))
  }
}
console.log('Verified', meta.model, meta.file, meta.bytes)
