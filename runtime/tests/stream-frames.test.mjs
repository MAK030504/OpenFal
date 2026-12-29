import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough, Readable } from 'node:stream'
import { platform } from '../control/platform.mjs'
import { streamJob } from '../control/streams.mjs'
import { streamFrames } from '../../web/src/console/live.js'

function pipe(t, state) {
  const res = new PassThrough({ highWaterMark: 4096 })
  res.writeHead = (code, headers) => {
    assert.equal(code, 200)
    assert.equal(headers['Content-Type'], 'text/event-stream')
  }
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(init.redirect, 'error')
    assert.equal(init.headers.Authorization, 'Bearer test')
    assert.ok(url.endsWith(state.inference ? 'stream?chunks=1' : 'status/stream'))
    return new Response(Readable.toWeb(res))
  })
  const frames = []
  const done = streamFrames('http://127.0.0.1:8789', 'test', {
    name: 'test', id: state.inference ? undefined : state.job.id, receive: f => frames.push(f),
  })
  streamJob({ ...state, res })
  return done.then(() => frames)
}

test('status stream reports a waiting cancellation and detaches cleanly', async (t) => {
  const control = platform({ available: () => false })
  t.after(() => control.close())
  await control.call({ action: 'deploy', name: 'test', config: { engine: 'landscape' } })
  const { id } = control.call({ action: 'submit', name: 'test', input: { prompt: 'Coastal hills' } })
  const job = control.call({ action: 'result', id })
  const frames = pipe(t, { control, job, logs: true })
  control.call({ action: 'cancel', id })
  const result = await frames
  assert.deepEqual(result.map(f => f.status), ['IN_QUEUE', 'CANCELLED'])
  assert.equal(result[1].logs.at(-1).message, 'cancelled')
  assert.equal(result[1].request_id, id)
  assert.equal(result[1].images, undefined)
})

test('image transfer honors backpressure and reassembles chunks into one result', async (t) => {
  const image = 'data:image/png;base64,' + Buffer.alloc(152000, 3).toString('base64')
  const job = { id: 'example', rev: 7, status: 'completed', image }
  const control = { watch: () => () => {} }
  const frames = await pipe(t, { control, job, inference: true, chunks: true })
  assert.equal(frames.length, 5)
  assert.equal(frames[0].received, 65536)
  assert.equal(frames.at(-2).received, image.length)
  assert.equal(frames.at(-1).images[0].url, image)
  assert.equal(frames.at(-1).revision, 7)
})
