import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once, on } from 'node:events'
import { WebSocket } from 'ws'
import { encode, decode } from '@msgpack/msgpack'
import { runner } from '../server.mjs'
import { localClient } from '../local-client.mjs'

async function setup(t) {
  const server = runner('owner', { env: {} })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  const { port } = server.address()
  const base = 'http://127.0.0.1:' + port
  const control = async (action, body) => (await fetch(base + '/control', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ action, name: 'woods', ...body })
  })).json()
  await control('deploy', { config: { engine: 'landscape', size: 'square' } })
  return { control, base, client: localClient('owner', port), socket: 'ws://127.0.0.1:' + port + '/local/woods/realtime' }
}

test('SDK HTTP stream sends live queue states then real pixels, status stream resumes without replaying the job', {timeout: 15000}, async (t) => {
  const { base, client, control } = await setup(t)
  const frames = []
  const stream = await client.stream('local/woods', { input: { prompt: 'Forest at dawn' } })
  stream.on('data', (frame) => frames.push(frame.status))
  const done = await stream.done()
  assert.deepEqual(frames, ['IN_QUEUE','IN_PROGRESS','COMPLETED'])
  assert.match(done.images[0].url, /^data:image\/png;base64,iVBOR/)
  const requestId = done.request_id
  assert.equal(stream.requestId, requestId)
  const follow = await client.queue.streamStatus('local/woods', { requestId, logs: true })
  const complete = await follow.done()
  assert.equal(complete.status, 'COMPLETED')
  assert.equal(complete.images, undefined)
  assert.equal(complete.logs.length, 3)
  assert.equal((await control('summary')).jobs.length, 1)
  assert.equal((await fetch(complete.status_url + '/stream')).status, 401)
  assert.equal((await fetch(base + '/local/woods/stream', {method: 'POST'})).status, 401)
})

test('WebSocket session authenticates once, runs JSON and MessagePack prompts, bounds input and closes', {timeout:15000}, async (t) => {
  const { socket, control } = await setup(t)
  const unauthorized = new WebSocket(socket)
  await once(unauthorized, 'open')
  unauthorized.send(JSON.stringify({ prompt: 'unpaired' }))
  assert.equal((await once(unauthorized, 'close'))[0], 1008)
  const ws = new WebSocket(socket)
  t.after(() => ws.terminate())
  const messages = on(ws, 'message')
  const next = async () => {
    const {value: [bytes, binary]} = await messages.next()
    return binary ? decode(bytes) : JSON.parse(bytes.toString())
  }
  await once(ws, 'open')
  ws.send(JSON.stringify({ token: 'owner' }))
  assert.equal((await next()).status, 'READY')
  ws.send('bad json')
  assert.match((await next()).error, /prompt/)
  const images = new Set()
  for (const input of [JSON.stringify({ prompt: 'Night' }), encode({ prompt: 'Sunset' })]) {
    ws.send(input)
    const queued = await next()
    assert.equal(queued.status, 'IN_QUEUE')
    assert.equal((await next()).status, 'IN_PROGRESS')
    const complete = await next()
    assert.equal(complete.status, 'COMPLETED')
    assert.equal(complete.request_id, queued.request_id)
    images.add(complete.images[0].url)
  }
  assert.equal(images.size, 2)
  assert.equal((await control('summary')).jobs.length, 2)
  ws.send('a'.repeat(17000))
  assert.equal((await once(ws, 'close'))[0], 1009)
})
