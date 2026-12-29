import test from 'node:test'
import assert from 'node:assert/strict'
import { workflowStream } from '../runtime/control/workflow-stream.mjs'
import { readEvents, describe } from '../web/src/workflows/events.js'

const body = { endpoint: 'workflows/team/demo', input: { prompt: 'dawn' }, confirm: true }
const stream = (events) => {
  const frames = events.map((e) => 'data: ' + JSON.stringify(e) + '\r\n\r\n').join('')
  const data = new TextEncoder().encode(frames)
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < data.length; i += 7) controller.enqueue(data.slice(i, i + 7))
      controller.close()
    },
  }), { headers: { 'content-type': 'text/event-stream; charset=utf-8' } })
}

test('hosted workflow uses one authorised request and displays fallback and final payloads separately', async () => {
  const events = [
    { type: 'submit', node_id: 'a', app_id: 'team/start', request_id: 'one' },
    { type: 'warning', node_id: 'a', message: 'Check settings' },
    { type: 'recovery', node_id: 'a', failed_app: 'team/start', app: 'team/next', reason: 'server_error', outcome: 'submitted' },
    { type: 'submit', node_id: 'a', app_id: 'team/next', request_id: 'two' },
    { type: 'completion', node_id: 'a', output: { images: [{ url: 'https://example.org/out.png' }] } },
    { type: 'output', output: { image: 'https://example.org/out.png' } },
  ]
  const calls = [], seen = []
  const post = workflowStream({ key: 'test', transport: async (req) => {
    calls.push(req)
    return stream(events)
  } })
  const response = await post(body)
  assert.deepEqual((await readEvents(response, e => seen.push(e))).data, events.at(-1).output)
  assert.deepEqual(seen, events)
  assert.match(describe(seen[2]), /server_error.*team\/next/)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].url, 'https://fal.run/workflows/team/demo/stream')
  assert.equal(calls[0].redirect, 'error')
  assert.equal(calls[0].headers.get('authorization'), 'Key test')
  assert.deepEqual(await calls[0].json(), body.input)
})

test('missing credentials, invalid addresses and absent confirmation fail before a request', async () => {
  let sent = 0
  const post = workflowStream({ key: 'test', transport: () => { sent++ } })
  for (const endpoint of ['team/demo', 'workflows/team/../secret', 'https://example.org', 'workflows/team/demo?x=1'])
    await assert.rejects(post({ ...body, endpoint }), /confirm/)
  await assert.rejects(post({ ...body, confirm: false }), /confirm/)
  await assert.rejects(workflowStream()(body), /key/)
  assert.equal(sent, 0)
})

test('interrupted streams, provider errors and step-only results cannot count as completion', async () => {
  let sent = 0
  const post = workflowStream({ key: 'test', transport: async () => {
    sent++
    return new Response('private details', { status: 503 })
  } })
  await assert.rejects(post(body), /HTTP 503/)
  assert.equal(sent, 1)
  await assert.rejects(readEvents(stream([{ type: 'error', message: 'bad step' }]), () => {}), /bad step/)
  await assert.rejects(readEvents(stream([{ type: 'completion', output: {} }]), () => {}), /without a final/)
})
