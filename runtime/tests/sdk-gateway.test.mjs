import { test } from 'node:test'
import assert from 'node:assert/strict'
import { platform } from '../control/platform.mjs'
import { sdkGateway } from '../sdk/gateway.mjs'
import { sdkClient } from '../sdk/client.mjs'

function transport(gateway) {
  return async (url, { method, headers, body, redirect }) => {
    const target = new URL(url)
    assert.equal(target.origin, 'http://127.0.0.1:8789')
    assert.equal(redirect, 'error')
    const output = new Headers()
    return gateway.handle({
      method, url: target.pathname, port: 8789, secret: headers.authorization.slice(7),
      read: () => JSON.parse(body), res: { setHeader: (...args) => output.set(...args) },
      reply: (status, data) => Response.json(data, { status, headers: output }),
    })
  }
}

test('scoped JS SDK submits and cancels in the actual queue without cross-token reads', async (t) => {
  const control = platform({ available: () => false })
  t.after(() => control.close())
  await control.call({ action: 'deploy', name: 'test', config: { engine: 'landscape' } })
  const gateway = sdkGateway({ control, configured: () => [] })
  const options = { action: 'issue', endpoint: 'local/test', limit: 1, cancel: true }
  const { id, secret } = gateway.manage(options)
  const second = gateway.manage({ ...options, cancel: false })
  const fetch = transport(gateway)
  const a = await sdkClient({ token: secret, fetch })
  const b = await sdkClient({ token: second.secret, fetch })
  assert.equal(control.hasKey(secret), false)
  assert.equal(JSON.stringify(gateway.manage({ action: 'list' })).includes(secret), false)
  await assert.rejects(a.submit({ prompt: '' }))
  const first = await a.submit({ prompt: 'Clouds' })
  assert.equal((await a.status(first.request_id)).status, 'IN_QUEUE')
  await assert.rejects(a.submit({ prompt: 'Trees' }), /limit/)
  await assert.rejects(b.result(first.request_id), /cannot access/)
  await assert.rejects(b.status(first.request_id), /cannot access/)
  await assert.rejects(b.cancel(first.request_id), /cannot access/)
  const another = await b.submit({ prompt: 'Lake' })
  await assert.rejects(b.cancel(another.request_id), /not granted/)
  await a.cancel(first.request_id)
  assert.equal(control.call({ action: 'result', id: first.request_id }).status, 'cancelled')
  gateway.manage({ action: 'revoke', id })
  await assert.rejects(a.info(), /OPENFAL_SDK_TOKEN/)
  assert.equal((await b.info()).used, 1)
})

test('hosted grant requires approval, budgets concurrent calls and hides provider URLs', async () => {
  let submissions = 0
  const gateway = sdkGateway({
    configured: () => ['fal'],
    async inference({ action, endpoint, requestId }) {
      assert.equal(endpoint, 'studio/mountain/edit')
      if (action === 'submit') {
        submissions++
        return { request_id: 'provider-id', status_url: 'https://external.invalid/' }
      }
      assert.equal(requestId, 'provider-id')
      if (action === 'status') return { status: 'COMPLETED' }
      if (action === 'result') return { data: { output: 7 } }
      assert.fail('Unexpected action')
    },
  })
  const options = { action: 'issue', endpoint: 'studio/mountain/edit', cancel: false, limit: 1 }
  assert.throws(() => gateway.manage(options), /approve/)
  const { secret } = gateway.manage({ ...options, confirmed: true })
  const client = await sdkClient({ token: secret, fetch: transport(gateway) })
  await assert.rejects(client.submit({ prompt: 'Test' }), /Confirm/)
  const send = () => client.submit({ prompt: 'Test' }, { confirmed: true })
  const jobs = await Promise.allSettled([send(), send()])
  assert.equal(submissions, 1)
  assert.equal(jobs.filter(r => r.status === 'rejected').length, 1)
  const receipt = jobs.find(r => r.status === 'fulfilled').value
  assert.match(receipt.status_url, /^http:\/\/127\.0\.0\.1:/)
  assert.deepEqual(await client.wait(receipt.request_id), { output: 7 })
})

test('failed hosted submissions consume one slot and never replay or leak diagnostics', async () => {
  let calls = 0
  const gateway = sdkGateway({
    configured: () => ['fal'],
    async inference() {
      calls++
      throw Error('sensitive provider diagnostic')
    },
  })
  const { secret } = gateway.manage({
    action: 'issue', endpoint: 'studio/paint', limit: 4, cancel: true, confirmed: true,
  })
  const client = await sdkClient({ token: secret, fetch: transport(gateway) })
  await assert.rejects(client.submit({ prompt: 'Lake' }, { confirmed: true }), /Check provider history/)
  assert.equal(calls, 1)
  assert.equal((await client.info()).used, 1)
})
