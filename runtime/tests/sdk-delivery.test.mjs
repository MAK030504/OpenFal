import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sdkClient } from '../sdk/client.mjs'
import { sdkGateway } from '../sdk/gateway.mjs'

test('an unreadable response after acceptance never repeats a hosted POST with spare quota', async () => {
  let posts = 0
  const gateway = sdkGateway({
    configured: () => ['fal'],
    async inference({ action }) {
      assert.equal(action, 'submit')
      return { request_id: 'job-' + ++posts }
    },
  })
  const { secret } = gateway.manage({
    action: 'issue', endpoint: 'demo/paint', limit: 4, cancel: false, confirmed: true,
  })
  const client = await sdkClient({
    token: secret,
    async fetch(url, init) {
      const response = await gateway.handle({
        url: new URL(url).pathname, port: 8789, method: init.method,
        secret: init.headers.authorization.slice(7), read: () => JSON.parse(init.body),
        res: { setHeader() {} }, reply: (status, value) => Response.json(value, { status }),
      })
      if (init.method !== 'POST' || posts !== 1) return response
      // The runner already has a receipt. Drop the response body after fetch resolves
      // so the installed SDK's own queue retry policy observes the connection reset.
      return new Response(new ReadableStream({
        start(controller) {
          controller.error(Object.assign(new TypeError('fetch failed'), { code: 'ECONNRESET' }))
        },
      }), { headers: response.headers })
    },
  })
  const submit = () => client.submit({ prompt: 'Mountain' }, { confirmed: true })
  await assert.rejects(submit(), /Inspect existing requests/)
  const info = await client.info()
  assert.equal(posts, 1)
  assert.equal(info.used, 1)
  assert.deepEqual(info.requests, ['job-1'])
  assert.equal((await submit()).request_id, 'job-2')
  assert.equal(posts, 2)
})
