import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { runner } from '../server.mjs'
import { assetLinks } from '../control/asset-links.mjs'
const data = await readFile(new URL('../../docs/real-runs/workflow.png', import.meta.url))
const image = 'data:image/png;base64,' + data.toString('base64')
test('only the paired owner creates links, the address reads exactly one file until rotated or withdrawn', async (t) => {
  const server = runner('owner', { env: {} })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => server.close())
  const origin = 'http://127.0.0.1:' + server.address().port
  const id = randomUUID()
  const call = (data, token = 'owner') =>
    fetch(origin + '/asset-links', {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ id, ...data }),
    })
  const request = { action: 'share', image, minutes: 15 }
  assert.equal((await call(request, 'wrong')).status, 401)
  assert.equal((await call({ ...request, minutes: 10000 })).status, 400)
  assert.equal((await call({ ...request, image: image.replace('png', 'jpeg') })).status, 400)
  assert.equal((await call({ ...request, image: 'data:image/svg+xml;base64,YQ==' })).status, 400)
  const grant = await (await call(request)).json()
  assert.equal(new URL(grant.url).origin, origin)
  const view = await fetch(grant.url)
  assert.equal(view.status, 200)
  assert.equal(view.headers.get('content-type'), 'image/png')
  assert.equal(view.headers.get('x-content-type-options'), 'nosniff')
  assert.match(view.headers.get('cache-control'), /no-store/)
  assert.deepEqual(Buffer.from(await view.arrayBuffer()), data)
  const next = await (await call(request)).json()
  assert.notEqual(next.url, grant.url)
  assert.equal((await fetch(grant.url)).status, 404)
  assert.equal((await (await call({ action: 'check' })).json()).url, next.url)
  await call({ action: 'revoke' })
  assert.equal((await fetch(next.url)).status, 404)
})
test('expiry occurs at the chosen time and one image cannot revoke another', () => {
  let now = 1000
  const api = assetLinks(() => now)
  const id = randomUUID()
  try {
    const first = api.call({ action: 'share', id, image, minutes: 5 }, 8080)
    api.call({ action: 'revoke', id: randomUUID() }, 8080)
    now = first.expires - 1
    assert.equal(api.call({ action: 'check', id }, 8080).url, first.url)
    now++
    assert.deepEqual(api.call({ action: 'check', id }, 8080), { active: false })
  } finally {
    api.close()
  }
})
