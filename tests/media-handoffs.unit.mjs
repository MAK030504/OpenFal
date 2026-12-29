import assert from 'node:assert/strict'
import test from 'node:test'
import { falSchema } from '../web/src/models/fal.js'
import { validateInput, compatibleFields } from '../web/src/models/schema.js'
import { voices } from '../web/src/media/speech.js'

const offline = falSchema(async () => { throw new TypeError('Offline') })
for (const [accent, list] of Object.entries(voices)) {
  test('offline hosted handoff preserves each ' + accent + ' voice and controls', async () => {
    const id = 'fal-ai/kokoro/' + accent + '-english'
    const model = await offline.load(id)
    assert(model.bundled)
    assert.equal(model.output.properties.audio.properties.url.type, 'string')
    for (const voice of list) {
      const params = { prompt: 'Speak softly.', voice, speed: 1.5 }
      assert.deepEqual(compatibleFields(model.input, params), params)
      assert.throws(() => validateInput(model.input, { ...params, speed: 6 }), /speed/)
      assert.throws(() => validateInput(model.input, { ...params, voice: 'invalid' }), /voice/)
    }
  })
}

test('offline mesh and recording handoffs require real input fields', async () => {
  const mesh = await offline.load('fal-ai/trellis')
  assert.throws(() => validateInput(mesh.input, {}), /image_url/)
  const data = { image_url: 'data:image/png;base64,abc', texture_size: 2048, mesh_simplify: 0.95 }
  assert.deepEqual(compatibleFields(mesh.input, data), data)
  assert.throws(() => validateInput(mesh.input, { ...data, texture_size: 4096 }), /texture_size/)
  const speech = await offline.load('fal-ai/whisper')
  assert.throws(() => validateInput(speech.input, {}), /audio_url/)
  const recording = { audio_url: 'data:audio/wav;base64,abc', task: 'transcribe', language: null }
  assert.deepEqual(compatibleFields(speech.input, recording), recording)
  const timed = await offline.load('fal-ai/wizper')
  const segments = { ...recording, max_segment_len: 10, merge_chunks: false, chunk_level: 'segment' }
  assert.deepEqual(compatibleFields(timed.input, segments), segments)
  assert.throws(() => validateInput(timed.input, { ...segments, max_segment_len: 5 }), /max_segment_len/)
  const gone = falSchema(async () => new Response('', { status: 410 }))
  await assert.rejects(gone.load('fal-ai/whisper'), /410/)
})
