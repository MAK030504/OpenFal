import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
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
  const post = (path, body) =>
    fetch(base + path, {
      method: 'POST',
      headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
  const configure = async (action, args = {}) =>
    (await post('/control', { action, name: 'forest', ...args })).json()
  await configure('deploy', { config: { engine: 'landscape', size: 'square' } })
  return { base, port, post, configure, client: localClient('owner', port) }
}
test('real fal SDK subscribe returns local pixels and a usable request ID without a cloud key', async (t) => {
  const { client, base } = await setup(t)
  const result = await client.subscribe('local/forest', { input: { prompt: 'owl' }, pollInterval: 50 })
  assert.match(result.data.images[0].url, /^data:image\/png;base64,/)
  assert.equal(result.data.revision, 1)
  const status = await client.queue.status('local/forest', { requestId: result.requestId, logs: true })
  assert.equal(status.status, 'COMPLETED')
  assert.equal(status.response_url, base + '/local/forest/requests/' + result.requestId)
  assert.equal(status.logs.length, 3)
  assert.equal((await fetch(status.response_url)).status, 401)
  const headers = { authorization: 'Key owner' }
  assert.equal((await fetch(status.response_url.replace('/forest/', '/wrong/'), { headers })).status, 404)
  assert.equal((await fetch(status.cancel_url, { headers, method: 'PUT' })).status, 409)
  assert.equal((await fetch(base + '/status', { headers })).status, 401)
})
test('queue submit validates inputs and rejects paused endpoints, nonlocal SDK requests stay blocked', async (t) => {
  const { client, configure, post } = await setup(t)
  assert.equal((await post('/local/forest', { prompt: '' })).status, 400)
  await configure('pause', { value: true })
  assert.equal((await post('/local/forest', { prompt: 'test' })).status, 400)
  await assert.rejects(client.queue.submit('demo/model', { input: { prompt: 'x' } }), /local\//)
})

test('waiting jobs cancel through the route and mismatched paths cannot affect them', async (t) => {
  const { httpQueue } = await import('../control/http-queue.mjs')
  const { platform } = await import('../control/platform.mjs')
  const control = platform({ available: () => false })
  t.after(() => control.close())
  await control.call({ action: 'deploy', name: 'forest', config: { engine: 'landscape' } })
  const handle = (method, path) =>
    httpQueue.handle({
      method,
      path,
      port: 8789,
      control,
      read: () => ({ prompt: 'test' }),
      res: { setHeader() {} },
      reply: (code, data) => ({ code, data }),
    })
  const { data } = await handle('POST', '/local/forest')
  const path = new URL(data.cancel_url).pathname
  assert.equal(data.queue_position, 0)
  assert.equal((await handle('PUT', path.replace('forest', 'other'))).code, 404)
  assert.equal((await handle('PUT', path)).code, 202)
  assert.equal((await handle('GET', new URL(data.status_url).pathname)).code, 410)
})
