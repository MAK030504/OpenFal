// Check non-package media and worker assets without loading the models or running WASM.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { dictionary, kokoro, voices } from '../web/src/on-device/files.ts'

const read = (path) => readFile(new URL('../' + path, import.meta.url))
const text = async (path) => (await read(path)).toString('utf8').replaceAll('\r\n', '\n')
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const credits = await text('web/public/third-party-notices.txt')
const notice = await text('web/public/models/NOTICE-embedded-media.txt')
const kokoroRevision = '1939ad2a8e416c0acfeecc08a694d14ef25f2231'

test('the browser ships the attribution, full licence and source for each adapted module', async () => {
  assert(credits.includes('models/NOTICE-embedded-media.txt'))
  assert(credits.includes((await text('web/src/pixel/LICENSE-massless.txt')).trim()))
  assert(credits.includes((await text('LICENSE')).trim()))
  assert(notice.includes('imagine-art/OpenHiggsfield/tree/e1de9131d6116acb90815b95b4df6691a3997e11'))
  assert(notice.includes('imagine-art/OpenKrea/tree/61b41a0685b972140d1086556b270733b86c2d08'))
  assert(notice.includes('osk/node-webvtt/tree/af2dbb541ae29f9ccada05db9b9250111cb4848c'))
  // Exact upstream text from osk/node-webvtt at the revision above.
  assert.equal(digest(await text('web/public/LICENSE-node-webvtt.txt')), 'f80607a5e59c4a98b761a49633ab5080df68abd39295c61a98167384c74af062')
  for (const name of ['mp4-muxer', 'webm-muxer']) {
    assert(notice.includes('LICENSE-' + name + '.txt'))
    assert.match(await text('web/public/LICENSE-' + name + '.txt'), /Copyright .*Vanilagy/)
  }
})

test('the CMUdict download still matches the word list and Carnegie Mellon licence reviewed together', () => {
  const revision = '74790861f652b15e4ac49015a90074ad62a27690'
  assert(notice.includes('cmusphinx/cmudict/tree/' + revision))
  assert.equal(dictionary.url, 'https://cdn.jsdelivr.net/gh/cmusphinx/cmudict@' + revision + '/cmudict.dict')
  assert.equal(dictionary.sha256, '81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22')
  // Hash the 1754-byte upstream LICENSE independently of the notices surrounding it.
  const start = credits.indexOf('Copyright (C) 1993-2015 Carnegie Mellon University.')
  assert(start >= 0)
  assert.equal(digest(credits.slice(start, start + 1754)), 'bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a')
})

test('the speech model and English voices match the Apache-2.0 Hub revision and LFS metadata', async () => {
  const model = 'onnx-community/Kokoro-82M-v1.0-ONNX'
  const root = 'https://huggingface.co/' + model + '/resolve/' + kokoroRevision + '/'
  assert(notice.includes(model + '/tree/' + kokoroRevision))
  assert.equal(kokoro.files.wasm.url, root + 'onnx/model_quantized.onnx')
  assert.equal(kokoro.files.wasm.sha256, 'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478')
  // Hub files matching voices/[ab][fm]_*.bin, sorted by ID. Pin sizes and hashes together.
  const entries = Object.keys(voices).sort().map((id) => {
    const file = voices[id]
    assert.equal(file.url, root + 'voices/' + id + '.bin')
    return [id, file.size, file.sha256].join(' ')
  })
  assert.equal(entries.length, 28)
  assert.equal(digest(entries.join('\n')), 'ccac2b43d08a5b5305d404d8ea54f5e30e5d879e4d0b32990c9a103a2b5c6e91')
  const example = JSON.parse(await text('docs/real-runs/speech.json'))
  assert.equal(example.revision, kokoroRevision)
  assert.equal(digest(await read('web/public/examples/openfal-voice.wav')), example.sha256)
})

test('depth uses the Apache-2.0 Small variant and the bundled super-resolution model is unmodified', async () => {
  const revision = '4472b7362082ad9968fee890ca0f1e5aca36b93d'
  const model = 'onnx-community/depth-anything-v2-small'
  const depth = await text('web/src/media/depth-worker.js')
  assert(notice.includes(model + '/tree/' + revision))
  assert(depth.includes(model + '/resolve/' + revision + '/onnx/model_quantized.onnx'))
  assert(depth.includes('fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d'))
  assert.equal(digest(await read('web/public/models/super-resolution-10.onnx')), '85f36ff88cc504a24af5e0602148bc56a8aa09a58eca8c0da2756f3e8186035e')
  assert.match(await text('web/public/models/LICENSE-ONNX.txt'), /Apache License\s+Version 2\.0/)
})

test('ONNX workers use only the reviewed WebAssembly pair and ship the Eigen source links', async () => {
  const prefix = 'ort-wasm-simd-threaded.'
  const assets = {
    wasm: '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d',
    mjs: '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3',
  }
  for (const [extension, expected] of Object.entries(assets)) {
    assert.equal(digest(await read('node_modules/onnxruntime-web/dist/' + prefix + extension)), expected)
  }
  for (const path of ['on-device/model-runtime.js', 'media/depth-worker.js', 'tools/super-resolution.js']) {
    const worker = await text('web/src/' + path)
    const files = [...worker.matchAll(/onnxruntime-web\/([^'"]+)/g)].map(([_, file]) => file)
    assert.deepEqual(files.sort(), ['wasm', prefix + 'mjs?url', prefix + 'wasm?url'].sort(), path)
  }
  assert(notice.includes('eigen-mirror/eigen/tree/1d8b82b0740839c0de7f1242a3585e3390ff5f33'))
  assert(notice.includes('onnxruntime/tree/6af1a932e2286d5c58166085d24c68783033edee/cmake/patches/eigen'))
  assert.match(await text('web/public/models/NOTICE-ONNX-Runtime.txt'), /Eigen\s+MPL v2.0\s+Mozilla Public License Version 2.0/)
})
