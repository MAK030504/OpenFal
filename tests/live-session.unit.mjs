import { test } from 'node:test'
import assert from 'node:assert/strict'
import { streamFrames } from '../web/src/console/live.js'

test('a truncated transfer cannot be offered for download as a completed image', async (t) => {
  const first = { part: 'abcdefgh', offset: 8, length: 10 }
  for (const frames of [
    [], [first], [{ ...first, offset: 7 }], [{ ...first, length: 4 }],
    [first, { part: 'ij', length: 11, offset: 10 }], [{ ...first, length: 2 ** 30 }],
  ]) {
    const body = [...frames, { status: 'COMPLETED' }].map(f => 'data: ' + JSON.stringify(f) + '\n\n').join('')
    const results = []
    const request = t.mock.method(globalThis, 'fetch', async () => new Response(body))
    await assert.rejects(streamFrames('http://127.0.0.1:8789', 'test', {
      name: 'lake', input: { prompt: 'Maples' }, receive: (frame) => results.push(frame),
    }), /Incomplete transfer/)
    assert.ok(!results.some((frame) => frame.images))
    request.mock.restore()
  }
})

test('an independent status feed can complete without image data', async (t) => {
  const frames = []
  t.mock.method(globalThis, 'fetch', async () => new Response('data: {"status":"COMPLETED"}\n\n'))
  await streamFrames('http://127.0.0.1:8789', 'test', {
    name: 'lake', id: '123', receive: frame => frames.push(frame),
  })
  assert.deepEqual(frames, [{ status: 'COMPLETED' }])
})
