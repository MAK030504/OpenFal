import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { setImmediate } from 'node:timers/promises'
import { Webhook } from 'standardwebhooks'
import { platform } from '../control/platform.mjs'
import { falCallback } from '../control/webhooks.mjs'
import { inference } from '../inference.mjs'
import { createQueue } from '../adapters/fal-queue.mjs'
import { sdkGateway } from '../sdk/gateway.mjs'

const env = { OPENFAL_HOOK_USER: 'account', OPENFAL_CALLBACK: 'https://example.org/result' }
const example = { request_id: 'original', gateway_request_id: 'retry', status: 'OK', payload: { seed: 3 } }

function storage(t) {
  const dir = mkdtempSync(join(process.cwd(), '.hooks-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return join(dir, 'control.sqlite')
}

test('SDK sends the configured callback on queue submissions only', async () => {
  const calls = []
  const queue = await createQueue('fixture', async url => {
    calls.push(new URL(url))
    return Response.json({ ...example }, { headers: { 'x-fal-request-id': example.request_id } })
  })
  for (const action of ['submit', 'run']) {
    await inference({ action, input: {}, confirmed: true, endpoint: 'team/model' }, queue, undefined, env)
  }
  assert.equal(calls[0].searchParams.get('fal_webhook'), env.OPENFAL_CALLBACK)
  assert.equal(calls[1].searchParams.has('fal_webhook'), false)

  const gateway = sdkGateway({
    configured: () => ['fal'],
    inference: input => inference(input, queue, undefined, env),
  })
  const grant = gateway.manage({ action: 'issue', endpoint: 'team/model', limit: 1, cancel: false, confirmed: true })
  const response = await gateway.handle({
    method: 'POST', url: '/sdk/jobs', secret: grant.secret, port: 9999,
    read: async () => ({ endpoint: 'team/model', input: {}, confirmed: true, webhookUrl: 'https://other.example/' }),
    reply: (status, data) => ({ status, data }), res: { setHeader() {} },
  })
  assert.equal(response.status, 200)
  assert.equal(response.data.request_id, example.request_id)
  assert.equal(calls[2].searchParams.get('fal_webhook'), env.OPENFAL_CALLBACK)
  assert.ok(!JSON.stringify(response).includes(env.OPENFAL_CALLBACK))

  assert.deepEqual(falCallback({}), {})
  assert.throws(() => falCallback({ OPENFAL_CALLBACK: env.OPENFAL_CALLBACK }))
  for (const url of ['http://example.org', 'https://user@example.org', 'bad-url']) {
    assert.throws(() => falCallback({ ...env, OPENFAL_CALLBACK: url }))
  }
})

test('verified intake binds user and signed raw bytes, suppresses duplicates across restarts and permits deletion', async t => {
  const { publicKey, privateKey } = generateKeyPairSync('ed25519')
  const file = storage(t)
  let count = 0, unavailable = true
  const transport = async (url, options) => {
    assert.equal(url, 'https://rest.fal.ai/.well-known/jwks.json')
    assert.equal(options.redirect, 'error')
    count++
    if (unavailable) return new Response('', { status: 503 })
    return Response.json({ keys: [publicKey.export({ format: 'jwk' })] })
  }
  const start = () => platform({ file, hookOptions: { env, transport } })
  let api = start()
  t.after(() => api.close())
  const post = (input = example, overrides = {}) => {
    const text = JSON.stringify(input, null, 2)
    const bytes = Buffer.from(text)
    const timestamp = String(Math.floor(Date.now() / 1000) - (overrides.age || 0))
    const id = overrides.id || input.request_id
    const message = Buffer.from([id, 'account', timestamp, createHash('sha256').update(bytes).digest('hex')].join('\n'))
    const signature = sign(null, message, privateKey).toString('hex')
    const req = Readable.from([overrides.bytes ?? bytes])
    req.method = 'POST'
    req.headers = {
      'content-type': 'application/json',
      'x-fal-webhook-user-id': overrides.user || 'account',
      'x-fal-webhook-request-id': id,
      'x-fal-webhook-timestamp': timestamp,
      'x-fal-webhook-signature': overrides.signature ?? signature,
    }
    return api.receiveHook(req, code => code)
  }
  assert.equal(await post(example, { user: 'other' }), 401)
  assert.equal(await post(example, { age: 301 }), 401)
  assert.equal(await post(example, { signature: '' }), 401)
  assert.equal(await post(example, { bytes: Buffer.alloc(2 * 1024 * 1024 + 1) }), 413)
  assert.equal(count, 0)
  assert.equal(await post(), 503)
  unavailable = false
  assert.equal(await post(example, { bytes: Buffer.from(JSON.stringify(example)) }), 401)
  assert.equal(await post(example, { id: 'wrong' }), 400)
  assert.equal(await post({ ...example, status: 'UNKNOWN' }), 400)
  assert.equal(api.call({ action: 'hooks' }).events.length, 0)
  assert.deepEqual(await Promise.all([post(), post(example, { id: 'retry' })]), [200, 200])
  const { events: [event] } = api.call({ action: 'hooks', query: 'retry' })
  const { idx } = event
  assert.equal(event.duplicates, 1)
  assert.equal(event.kind, 'hosted-completed')
  assert.equal(event.id, example.request_id)
  assert.equal(event.gateway, example.gateway_request_id)
  assert.equal(api.call({ action: 'hookDetail', idx, metadataOnly: true }).payload, null)
  assert.deepEqual(api.call({ action: 'hookDetail', idx }).payload, example)
  api.close()
  api = platform({ file, hookOptions: { env: { ...env, OPENFAL_HOOK_USER: 'different' }, transport } })
  assert.deepEqual(api.call({ action: 'hooks' }).events, [])
  assert.deepEqual(api.call({ action: 'summary' }).events, [])
  for (const action of ['hookDetail', 'forgetHook', 'replay'])
    assert.throws(() => api.call({ action, idx }), /unavailable/)
  api.close()
  api = start()
  api.call({ action: 'forgetHook', idx })
  api.close()
  api = start()
  assert.equal(await post(), 200)
  assert.equal(count, 2)
  assert.equal(api.call({ action: 'hookDetail', idx }).payload, null)
  const events = api.call({ action: 'hooks' }).events
  assert.equal(events.length, 1)
  assert.equal(events[0].duplicates, 2)
  assert.equal(await post({ ...example, request_id: 'another', status: 'ERROR', error: 'Invalid field' }), 200)
  assert.equal(api.call({ action: 'hooks' }).events[0].kind, 'hosted-failed')
  // A runner using a separate transport cannot inherit the first runner's cached verification keys.
  api.close()
  const other = generateKeyPairSync('ed25519').publicKey.export({ format: 'jwk' })
  api = platform({ hookOptions: { env, transport: async () => Response.json({ keys: [other] }) } })
  assert.equal(await post(), 401)
  assert.equal(api.call({ action: 'hooks' }).events.length, 0)
})

test('event choices, signed delivery, failed attempt diagnostics, safe replay and restart recovery', async t => {
  const file = storage(t)
  const secret = 'whsec_' + randomBytes(32).toString('base64')
  const receiver = new Webhook(secret)
  const accepted = []
  let finish
  const transport = async (url, init) => {
    assert.equal(url.href, 'https://example.org/receiver?opaque=value')
    assert.equal(init.redirect, 'manual')
    assert.equal(init.headers.authorization, undefined)
    assert.equal(init.headers['idempotency-key'], init.headers['webhook-id'])
    const verified = receiver.verify(init.body, init.headers)
    accepted.push({ verified, id: init.headers['webhook-id'] })
    if (accepted.length === 1) return new Response('sensitive message', { status: 503 })
    if (accepted.length === 3) await new Promise(resolve => { finish = resolve })
    return new Response(null, { status: 204 })
  }
  const start = () => platform({ file, available: () => false, hookOptions: {
    env: { OPENFAL_HOOK_SECRET: secret, OPENFAL_HOOK: 'https://example.org/receiver?opaque=value' }, transport,
  } })
  let api = start()
  t.after(() => api.close())
  const call = (action, input) => api.call({ action, ...input })
  assert.throws(() => call('selectHooks', { kinds: ['invalid'] }))
  call('selectHooks', { kinds: ['queued'] })
  const name = 'landscapes'
  await call('deploy', { name, config: { engine: 'landscape' } })
  const { id } = call('submit', { name, input: { prompt: 'sensitive prompt' } })
  await setImmediate()
  assert.equal(accepted.length, 1)
  const view = call('hooks')
  assert.equal(view.signed, true)
  assert.equal(view.events[1].delivery, 'filtered')
  assert.equal(view.events[0].delivery, 'failed')
  const { idx } = view.events[0]
  assert.equal(call('hooks', { delivery: 'failed' }).events.length, 1)
  assert.equal(call('hooks', { before: idx }).events.length, 1)
  assert.equal(accepted[0].verified.id, id)
  assert.deepEqual(Object.keys(accepted[0].verified).sort(), ['at','id','idx','kind'])
  assert.equal((await call('replay', { idx })).outcome, 'delivered')
  assert.deepEqual(accepted[0], accepted[1])
  const detail = call('hookDetail', { idx })
  assert.deepEqual(detail.attempts.map(a => a.status), [204, 503])
  assert.doesNotMatch(JSON.stringify([detail, view]), /sensitive|whsec_|opaque/)
  const restricted = call('issue', { name, label: 'scoped' })
  for (const action of ['hooks', 'selectHooks', 'hookDetail', 'forgetHook', 'replay'])
    assert.throws(() => api.call({ action, idx }, restricted.secret))
  const sending = call('replay', { idx })
  await assert.rejects(call('replay', { idx }), /already sending/)
  api.close()
  finish()
  await sending
  api = start()
  assert.deepEqual(call('hooks').selection, ['queued'])
  assert.equal(call('hooks').events[0].delivery, 'interrupted')
  assert.equal(call('hookDetail', { idx }).attempts[0].outcome, 'interrupted')
  assert.equal((await call('replay', { idx })).status, 204)
  assert.equal(accepted.length, 4)
})

test('worker health changes and drains send signed events once and obey preferences', async t => {
  const secret = 'whsec_' + randomBytes(32).toString('base64')
  const receiver = new Webhook(secret)
  const accepted = []
  let connected = true
  const api = platform({
    workers: [{ name: 'studio' }],
    workerRequest: async () => {
      if (!connected) throw Error('Worker disconnected')
      return { busy: false, models: [] }
    },
    hookOptions: {
      env: { OPENFAL_HOOK_SECRET: secret, OPENFAL_HOOK: 'https://example.org/events' },
      transport: async (_, { headers, body }) => {
        accepted.push(receiver.verify(body, headers))
        return new Response(null, { status: 204 })
      },
    },
  })
  t.after(() => api.close())
  const call = (action, input) => api.call({ action, ...input })
  const kinds = ['offline', 'reconnected', 'draining']
  for (const kind of kinds) assert.ok(call('hooks').types.includes(kind))
  call('selectHooks', { kinds })
  await call('refreshWorkers')
  connected = false
  await call('refreshWorkers')
  await call('refreshWorkers')
  connected = true
  await call('refreshWorkers')
  call('drainWorker', { name: 'studio', value: true })
  call('drainWorker', { name: 'studio', value: false })
  call('selectHooks', { kinds: [] })
  call('drainWorker', { name: 'local', value: true })
  await setImmediate()
  assert.deepEqual(accepted.map(e => [e.kind, e.id]), kinds.map(k => [k, 'worker/studio']))
  const { events } = call('hooks', { query: 'worker/', delivery: 'filtered' })
  assert.deepEqual(events.map(e => e.kind), ['draining', 'resumed'])
  assert.equal(call('hooks', { query: 'worker/studio', delivery: 'delivered' }).events.length, 3)
})
