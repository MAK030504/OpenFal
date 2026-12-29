import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { pack } from '../web/src/console/image-archive.js'
import { selectedImages, validateDataset, fluxInput, trainer, trainingRequest } from '../web/src/console/training-data.js'
import { runMedia } from '../runtime/adapters/media.mjs'

const photos = ['jpg', 'png', 'webp'].map((id) => ({ id, data: 'data:image/' + id + ';base64,QUJD' }))
const items = selectedImages(photos, [['png', 'A boat'], ['jpg', 'MY Cat'], ['webp', '']], 'MY')

test('dataset export, ZIP handoff and provider request shape agree on captions and trigger', async () => {
  assert.throws(() => validateDataset(items, 'MY', false), /rights/)
  assert.throws(() => validateDataset(items.slice(1), 'MY', true), /3–30/)
  assert.throws(() => selectedImages(photos, [['missing', 'a']], 'MY'), /deleted/)
  validateDataset(items, 'MY', true)
  const bytes = Buffer.from(await pack(items, true).arrayBuffer())
  const source = 'data:application/zip;base64,' + bytes.toString('base64')
  const body = { action: 'submit', kind: 'train', source, trigger: 'MY', steps: 500, rights: true }
  await assert.rejects(runMedia(body, {}), /Confirm/)
  const reply = await runMedia({ ...body, confirmed: true }, {
    queue: { async submit(endpoint, { input }) {
      assert.equal(endpoint, trainer)
      assert.equal(input.trigger_word, 'MY')
      assert.equal(input.steps, 500)
      assert.equal(input.is_style, true)
      assert.equal(input.data_archive_format, 'zip')
      const files = unzipSync(new Uint8Array(await input.images_data_url.arrayBuffer()))
      assert.equal(strFromU8(files['image-0001.png']), 'ABC')
      assert.equal(strFromU8(files['image-0001.txt']), 'MY A boat')
      assert.equal(strFromU8(files['image-0002.txt']), 'MY Cat')
      assert.equal(strFromU8(files['image-0003.txt']), 'MY')
      return { request_id: 'job_7' }
    } },
  })
  assert.equal(reply.requestId, 'job_7')
})

test('training status, logs, cancellation and FLUX weights reuse stay on the same request', async () => {
  const calls = []
  const url = 'https://v3.fal.media/files/weights.safetensors'
  const client = { queue: {
    status: async (endpoint, params) => {
      assert.equal(endpoint, trainer)
      assert.equal(params.logs, true)
      calls.push(params.requestId)
      if (calls.length === 1) return { status: 'IN_QUEUE', queue_position: 2 }
      return { status: 'COMPLETED', logs: [{ message: 'Training finished' }] }
    },
    cancel: async (_, params) => calls.push(params.requestId),
    result: async (_, params) => {
      calls.push(params.requestId)
      return { data: { diffusers_lora_file: { url }, config_file: { url: 'https://fal.media/settings.json' } } }
    },
  } }
  assert.throws(() => trainingRequest(undefined), /valid/)
  assert.throws(() => trainingRequest('../wrong'), /valid/)
  const input = { kind: 'train', requestId: trainingRequest('job-7'), action: 'status' }
  assert.equal((await runMedia(input, client)).position, 2)
  await runMedia({ ...input, action: 'cancel' }, client)
  const result = await runMedia(input, client)
  assert.deepEqual(calls, Array(4).fill('job-7'))
  assert.deepEqual(result.logs, ['Training finished'])
  assert.equal(result.config, 'https://fal.media/settings.json')
  assert.deepEqual(fluxInput(result.url, 'MY', 'lake', 0.7), { prompt: 'MY lake', loras: [{ path: url, scale: 0.7 }] })
  assert.throws(() => fluxInput('https://fal.media.evil.test/path', 'MY', 'lake', 1), /weights/)
})
