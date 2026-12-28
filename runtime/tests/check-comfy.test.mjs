import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkComfy } from '../control/check-comfy.mjs'
import { runner } from '../server.mjs'
import { once } from 'node:events'
test('a busy ComfyUI queue never receives a diagnostic submission', async () => {
  const routes = []
  await assert.rejects(
    checkComfy({
      call: async (url) => {
        routes.push(url)
        return { queue_running: [{}] }
      },
    }),
    /busy/,
  )
  assert.equal(routes.length, 1)
})
test('the diagnostic only runs a fixed graph and validates its returned preview', async () => {
  const run = () =>
    checkComfy({
      sleep: async () => {},
      call: async (url, args) => {
        if (url.endsWith('/queue')) return {}
        if (url.endsWith('/prompt')) {
          const nodes = Object.values(JSON.parse(args.body).prompt)
          assert.deepEqual(
            nodes.map((x) => x.class_type),
            ['EmptyImage', 'ImageScale', 'PreviewImage'],
          )
          return { prompt_id: 'abc' }
        }
        return { abc: { outputs: { 3: { images: [{ filename: 'test.png', type: 'temp' }] } } } }
      },
      read: async () => 'data:image/png;base64,AQID',
    })
  await assert.rejects(run(), /dimensions/)
})
test('only the paired owner can test the local queue', async (t) => {
  let calls = 0
  const server = runner('owner', {
    env: {},
    checkComfy: async () => {
      calls++
      return { width: 128, height: 96 }
    },
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const send = (token) =>
    fetch('http://127.0.0.1:' + server.address().port + '/check-comfy', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: '{}',
    })
  assert.equal((await send('wrong')).status, 401)
  assert.equal((await send('owner')).status, 200)
  assert.equal(calls, 1)
})
