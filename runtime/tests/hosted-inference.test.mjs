import test from 'node:test'
import assert from 'node:assert/strict'
import { createQueue } from '../adapters/fal-queue.mjs'
import { inference } from '../inference.mjs'
import { falOperations } from '../../web/src/models/fal.js'

// Exercise the installed SDK with a recording transport. No HTTP server or vendor network.
// https://fal.ai/docs/api-reference/inference-api/openapi/{sync,queue}.json
const prompt = { prompt: 'Blue clouds' }
const id = 'abc-01'
const headers = { 'x-fal-request-id': id, 'x-fal-billable-units': '1.25' }
const jobs = 'https://queue.fal.run/demo/paint/requests/' + id
const receipt = { request_id: id, status: 'IN_QUEUE', queue_position: 1,
  response_url: jobs, status_url: jobs + '/status', cancel_url: jobs + '/cancel' }
async function setup(handle) {
  const calls = []
  const queue = await createQueue('fixture', async (url, init) => {
    calls.push([init.method, String(url), init.headers.Authorization, init.redirect])
    return handle(String(url), init)
  })
  const operations = falOperations({ inference: (input) => inference(input, queue) })
  return { queue, operations, calls }
}

for (const endpoint of ['demo/paint', 'demo/paint/v2/edit']) {
  test('SDK direct and queued lifecycle at ' + endpoint, async () => {
    let reads = 0, cancel = 0
    const actual = { images: [{ url: 'https://cdn.fal.media/result.png' }] }
    const { calls, operations } = await setup((url, init) => {
      if (init.method === 'POST') {
        assert.deepEqual(JSON.parse(init.body), prompt)
        return Response.json(url.startsWith('https://fal.run/') ? actual : receipt, { headers })
      }
      if (url === receipt.status_url + '?logs=0') {
        reads++
        return reads === 1 ? Response.json(receipt, { status: 202 }) :
          Response.json({ ...receipt, status: 'COMPLETED', metrics: { inference_time: 0.125 } })
      }
      if (url === receipt.status_url + '/stream?logs=1') {
        const log = { message: 'Rendering', timestamp: '2026-12-29T12:00:00Z' }
        const records = [{ ...receipt, status: 'IN_PROGRESS', logs: [log] }, { ...receipt, status: 'COMPLETED' }]
        return new Response(records.map(e => 'data: ' + JSON.stringify(e) + '\n\n').join(''),
          { headers: { 'content-type': 'text/event-stream' } })
      }
      if (url === receipt.cancel_url) return ++cancel === 1 ?
        Response.json({ status: 'CANCELLATION_REQUESTED' }, { status: 202 }) : Response.json({ status: 'OK' })
      if (url === jobs) return Response.json(actual, { headers })
      throw Error('Unexpected request')
    })
    const direct = await operations.run(endpoint, prompt)
    assert.equal(direct.requestId, id)
    assert.equal(direct.billableUnits, 1.25)
    assert.deepEqual(direct.data, actual)
    assert.equal(await operations.submit(endpoint, prompt), id)
    const pending = await operations.status(endpoint, id)
    assert.equal(pending.pending, true)
    assert.equal(pending.data.httpStatus, 202)
    const { events } = await operations.readLog(endpoint, id)
    assert.deepEqual(events.map(e => e.status), ['IN_PROGRESS', 'COMPLETED'])
    assert.equal(events[0].logs[0].message, 'Rendering')
    assert.equal((await operations.status(endpoint, id)).complete, true)
    assert.deepEqual(await operations.result(endpoint, id), actual)
    assert.equal((await operations.cancel(endpoint, id)).status, 'Cancellation requested')
    assert.equal((await operations.cancel(endpoint, id)).status, 'Cancelled')
    assert.deepEqual(calls, [
      ['POST', 'https://fal.run/' + endpoint],
      ['POST', 'https://queue.fal.run/' + endpoint],
      ['GET', receipt.status_url + '?logs=0'],
      ['GET', receipt.status_url + '/stream?logs=1'],
      ['GET', receipt.status_url + '?logs=0'],
      ['GET', jobs],
      ['PUT', receipt.cancel_url],
      ['PUT', receipt.cancel_url],
    ].map(call => [...call, 'Key fixture', 'error']))
  })
}

test('invalid inputs and missing credentials never reach the SDK transport', async () => {
  const { queue, calls } = await setup(() => assert.fail('No network expected'))
  const run = { endpoint: 'demo/paint', input: prompt, action: 'run' }
  await assert.rejects(inference(run, undefined, undefined, {}), /FAL_KEY/)
  await assert.rejects(inference(run, queue), /Confirm/)
  for (const input of [[], null, true]) await assert.rejects(inference({ ...run, input }, queue), /JSON/)
  for (const endpoint of ['demo/../x', 'x', 'demo//a', 'x/a?b', 'https://outside.example/path'])
    await assert.rejects(inference({ ...run, endpoint }, queue), /endpoint/)
  for (const action of ['status', 'stream', 'cancel', 'result'])
    await assert.rejects(inference({ ...run, action, requestId: '../other' }, queue), /request ID/)
  assert.equal(calls.length, 0)
})

test('permissions, validation, throttling, service failures and lost acknowledgements never replay a POST', async () => {
  for (const action of ['run', 'submit']) {
    for (const status of [401, 403, 422, 429, 503, null]) {
      const { calls, operations } = await setup(() => {
        if (!status) throw TypeError('fetch failed')
        return Response.json({ detail: 'sensitive body' }, { status, headers: { 'x-fal-needs-retry': '1' } })
      })
      await assert.rejects(operations[action]('demo/paint', prompt), e => {
        assert.doesNotMatch(e.message, /sensitive|fixture/)
        assert.match(e.message, status ? new RegExp('HTTP ' + status) : /billing/)
        return true
      })
      assert.equal(calls.length, 1)
    }
  }
})

test('read errors recover by ID without resubmitting', async () => {
  let attempts = 0
  const { calls, operations } = await setup(() => {
    if (++attempts === 1) return Response.json({}, { status: 403 })
    if (attempts === 2) return Response.json({ ...receipt, request_id: 'wrong' })
    return Response.json(receipt, { status: 202 })
  })
  const read = () => operations.status('demo/paint', id)
  await assert.rejects(read(), /permissions/)
  await assert.rejects(read(), /same request ID/)
  assert.equal((await read()).pending, true)
  assert.ok(calls.every(([method, url]) => method === 'GET' && url === receipt.status_url + '?logs=0'))
})

test('SDK uploads only to the signed destination with no API key on media PUT', async () => {
  const upload = 'https://upload.fal.media/file'
  const file = 'https://cdn.fal.media/image.png'
  const { calls, operations } = await setup((url, init) => {
    if (url.startsWith('https://rest.fal.ai/storage/upload/initiate?'))
      return Response.json({ upload_url: upload, file_url: file })
    if (url === upload) {
      assert.equal(init.body.size, 3)
      return new Response(null, { status: 204 })
    }
    assert.deepEqual(JSON.parse(init.body), { image_url: file })
    return Response.json(receipt)
  })
  await operations.submit('demo/paint/edit', { image_url: 'data:image/png;base64,AQID' })
  assert.deepEqual(calls.map(([method,, auth]) => [method, auth]), [
    ['POST', 'Key fixture'], ['PUT', undefined], ['POST', 'Key fixture'],
  ])
})
