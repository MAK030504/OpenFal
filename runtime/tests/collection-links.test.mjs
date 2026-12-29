import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { assetLinks } from '../control/asset-links.mjs'

const bytes = await readFile(new URL('../../docs/real-runs/workflow.png', import.meta.url))
const image = 'data:image/png;base64,' + bytes.toString('base64')
const item = () => ({ id: randomUUID(), image })
const view = (api, url) => {
  const response = {
    headers: {},
    setHeader(k, v) { this.headers[k] = v },
    writeHead(status, headers) { this.status = status; Object.assign(this.headers, headers) },
    end(body) { this.body = body },
  }
  api.serve(new URL(url).pathname, response)
  return response
}
test('a selection shares immutable bytes, rotates, expires and revokes all related grants on deletion', (t) => {
  let now = 100
  const api = assetLinks(() => now)
  t.after(() => api.close())
  const call = (data) => api.call(data, 40000)
  const a = item(), b = item(), c = item()
  const group = { action: 'collection', id: randomUUID(), items: [a,b], minutes: 5 }
  const single = call({ action: 'share', ...a, minutes: 15 })
  const first = call(group)
  assert.equal(view(api, first.url).status, 200)
  assert.match(view(api, first.url).body, /Shared pictures/)
  assert.doesNotMatch(view(api, first.url).body, /base64/)
  assert.equal(view(api, first.url + '/0').body, view(api, single.url).body)
  assert.equal(view(api, first.url + '/1').body, view(api, single.url).body)
  assert.deepEqual(view(api, first.url + '/1').body, bytes)
  assert.equal(view(api, first.url + '/2').status, 404)
  assert.equal(view(api, first.url + '/0/secret').status, 404)
  assert.equal(view(api, single.url + '/0').status, 404)
  assert.throws(() => call({ ...group, items: [a,a] }))
  assert.throws(() => call({ ...group, items: [a,{...b,image:'bad'}] }))
  assert.equal(view(api, first.url).status, 200)
  const second = call(group)
  assert.equal(view(api, first.url + '/1').status, 404)
  const other = call({ ...group, items: [c], id: randomUUID() })
  assert.deepEqual(call({ action: 'collections' }).collections[0].members, [a.id,b.id])
  call({ action: 'remove', id: a.id })
  for (const path of [single.url, second.url, second.url + '/0', second.url + '/1'])
    assert.equal(view(api, path).status, 404)
  assert.equal(view(api, other.url).status, 200)
  now = other.expires
  assert.equal(view(api, other.url + '/0').status, 404)
  assert.deepEqual(call({action:'collections'}), { collections: [] })
  const last = call(group)
  call({action:'revoke',id:group.id})
  assert.equal(view(api, last.url).status, 404)
})
