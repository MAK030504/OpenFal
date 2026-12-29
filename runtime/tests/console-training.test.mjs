import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runMedia } from '../adapters/media.mjs'

test('trainer sends the selected mode and presents queue observations and real training artifacts', async () => {
  const updates = [
    { status: 'IN_QUEUE', queue_position: 0 },
    { status: 'IN_PROGRESS', logs: [{ message: 'starting' }] },
    { status: 'COMPLETED' },
  ]
  const received = []
  const url = 'https://fal.media/test/ink.safetensors'
  const config = 'https://fal.media/test/settings.json'
  const client = { queue: {
    async submit(endpoint, { input }) {
      assert.equal(endpoint, 'fal-ai/flux-lora-fast-training')
      received.push(input)
      return { request_id: 'example' }
    },
    async status(endpoint, params) {
      assert.deepEqual(params, { requestId: 'example', logs: true })
      return updates.shift()
    },
    async result() {
      return { data: { diffusers_lora_file: { url }, config_file: { url: config } } }
    },
  } }
  const body = { action: 'submit', kind: 'train', source: 'data:application/zip;base64,UEsDBA==',
    confirmed: true, rights: true, steps: 1000, trigger: 'INKBLOOM' }
  await runMedia(body, client)
  await runMedia({ ...body, mode: 'subject' }, client)
  await assert.rejects(runMedia({ ...body, mode: 'photo' }, client), /subject/)
  assert.deepEqual(received.map(input => input.is_style), [true, false])
  const poll = () => runMedia({ action: 'status', kind: 'train', requestId: 'example' }, client)
  assert.equal((await poll()).position, 0)
  assert.deepEqual((await poll()).messages, ['starting'])
  assert.deepEqual(await poll(), { status: 'COMPLETED', url, config })
})
