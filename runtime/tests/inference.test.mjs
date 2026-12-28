import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inference } from '../inference.mjs'

test('fal queue actions preserve IDs and arguments without a paid request', async () => {
  const calls = []
  const queue = Object.fromEntries(
    ['submit', 'status', 'result', 'cancel'].map((action) => [
      action,
      (...args) => calls.push([action, ...args]),
    ]),
  )
  const endpoint = 'fal-ai/flux/schnell'
  const input = { prompt: 'Sunrise', num_inference_steps: 4 }
  const requestId = 'req-0001'
  await inference({ endpoint, input, action: 'submit' }, queue)
  for (const action of ['status', 'result', 'cancel']) await inference({ endpoint, requestId, action }, queue)
  assert.deepEqual(calls, [
    ['submit', endpoint, { input }],
    ['status', endpoint, { requestId }],
    ['result', endpoint, { requestId }],
    ['cancel', endpoint, { requestId }],
  ])
  await assert.rejects(inference({ endpoint: 'https://other.example', action: 'submit', input }, queue))
  await assert.rejects(inference({ endpoint, action: 'cancel' }, queue))
})

test('single and array URLs become native SDK uploads while other strings stay literal', async () => {
  const data = 'data:image/png;base64,AQID'
  const queue = { submit: (_, args) => args.input }
  const submit = (input) => inference({ action: 'submit', endpoint: 'demo/model', input }, queue)
  const result = await submit({
    image_url: data,
    video_urls: ['https://example.com/v.mp4', data],
    prompt: data,
  })
  assert.equal(result.image_url.type, 'image/png')
  assert.equal(result.video_urls[1].size, 3)
  assert.equal(result.video_urls[0], 'https://example.com/v.mp4')
  assert.equal(result.prompt, data)
  await assert.rejects(submit({ image_url: 'data:image/png;base64,bad' }), /Invalid attachment/)
  await assert.rejects(submit({ image_url: 'data:text/html;base64,AQID' }), /Unsupported/)
})
