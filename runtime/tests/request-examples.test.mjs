import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createFalClient } from '@fal-ai/client'
import { localClient } from '../local-client.mjs'
import { falReference } from '../../web/src/models/fal.js'
import { exampleInput, exampleQueue, localQueueExample } from '../../web/src/models/request-examples.js'

const language = 'JavaScript'
const id = 'fal-ai/flux/schnell'
const draft = { prompt: 'A "dock"\n$HOME `date`', seed: 0, sync_mode: false }
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor
const logger = { log() {}, error() {} }

// Execute only the static test cases here. The SDK uses a transport with no network.
test('the first request, queue and cancel examples use the official client and preserve a nested endpoint', async () => {
  const requests = []
  const fal = createFalClient({
    credentials: 'offline',
    fetch: async (target, options) => {
      const url = new URL(target)
      assert.equal(url.origin, 'https://queue.fal.run')
      assert.equal(new Headers(options.headers).get('Authorization'), 'Key offline')
      requests.push([url.pathname, options.method])
      if (options.method === 'POST') {
        assert.deepEqual(JSON.parse(options.body), draft)
        return Response.json({ request_id: 'check-1', status: 'IN_QUEUE' })
      }
      return Response.json(url.pathname.endsWith('/status') ? { status: 'COMPLETED' } : { answer: 42 })
    },
  })
  const first = falReference.snippet(id, draft, language)
  const code = exampleQueue(id, language, draft, first)
  const execute = (...chunks) => new AsyncFunction('fal', 'console', chunks.join('\n').replace(/^import .*\n/, ''))(fal, logger)
  assert.deepEqual(await execute(first, 'return data'), { answer: 42 })
  assert.deepEqual(await execute(code.submit, code.status, code.error, code.result, code.cancel, 'return result.data'),
    { answer: 42 })
  const base = '/fal-ai/flux/requests/check-1'
  assert.deepEqual(requests, [
    ['/' + id, 'POST'], [base + '/status', 'GET'], [base, 'GET'],
    ['/' + id, 'POST'], [base + '/status', 'GET'], [base + '/status', 'GET'],
    [base, 'GET'], [base + '/cancel', 'PUT'],
  ])
})

test('current input examples preserve values and scrub nested private fields and attachments', () => {
  const input = exampleInput({
    ...draft, api_key: 'do-not-copy', inputs: [{ password: 'do-not-copy', url: 'data:image/jpeg;base64,abc' }],
    refs: ['https://example.org/source?secret=token', 'https://example.org/image.png', 'blob:https://example.org/1'],
  })
  assert.equal(input.seed, 0)
  assert.equal(input.sync_mode, false)
  assert.equal(input.prompt, draft.prompt)
  assert.deepEqual(input.refs, ['YOUR_FILE_URL', 'https://example.org/image.png', 'YOUR_FILE_URL'])
  for (const lang of falReference.languages) {
    const first = falReference.snippet(id, input, lang)
    const code = exampleQueue(id, lang, input, first)
    assert.doesNotMatch(first + JSON.stringify(code), /do-not-copy|base64,abc|secret=token|blob:/)
    assert.match(code.upload, /input.png/)
    assert.match(code.submit, /fal-ai\/flux\/schnell/)
    assert.match(code.cancel, /cancel/i)
    assert.match(code.error, /raise|throw|exit/)
  }
})

test('local examples use the selected deployment and port, and cannot send the token to a different origin', async (t) => {
  const app = { name: 'dock' }
  const origin = 'http://127.0.0.1:44621'
  const code = localQueueExample(app, draft, language, origin)
  const calls = []
  t.mock.method(globalThis, 'fetch', async (target, init) => {
    const url = new URL(target)
    calls.push(url.pathname)
    assert.equal(url.origin, origin)
    assert.equal(new Headers(init.headers).get('Authorization'), 'Bearer offline')
    if (init.method === 'POST') {
      assert.deepEqual(JSON.parse(init.body), { prompt: draft.prompt, seed: 0 })
      return Response.json({ request_id: 'local-id' })
    }
    return Response.json({ status: 'COMPLETED' })
  })
  await new AsyncFunction('localClient', 'process', 'console', code.replace(/^import .*\n/, ''))(
    localClient, { env: { STUDIO_TOKEN: 'offline' } }, logger)
  assert.deepEqual(calls, ['/local/dock', '/local/dock/requests/local-id/status', '/local/dock/requests/local-id'])
  for (const lang of falReference.languages) {
    const text = localQueueExample(app, draft, lang, origin)
    assert.match(text, /STUDIO_TOKEN/)
    assert.doesNotMatch(text, /FAL_KEY|fal.run|sync_mode/)
    assert.throws(() => localQueueExample(app, draft, lang, 'https://example.org'))
    assert.throws(() => localQueueExample({ ...app, paused: true }, draft, lang, origin))
    assert.throws(() => localQueueExample({ name: '../unsafe' }, draft, lang, origin))
  }
})
