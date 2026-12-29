import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Writable } from 'node:stream'
import test from 'node:test'
import operations from '../control/platform-api.json' with { type: 'json' }
import { platformClient, servePlatform } from '../control/platform-api.mjs'

// The only network tests are explicitly opt-in and use public reads with no key.
const sentinel = 'transport-only'
const target = 'https://storage.example.org/files/pine.png?size=8&v=3'
const asset = { asset_id: 'photo' }
const logFilters = [{ key: 'stage', condition_type: 'in', value: ['load', 'render'] }]
const bodies = {
  estimatePricing: { items: [{ endpoint_id: 'studio/sky', input: { prompt: 'Rain' } }] },
  createWorkflow: {
    name: 'study', title: 'Light study', is_public: false,
    contents: {
      name: 'study', version: '1.0.0', schema: { input: { text: { type: 'string' } }, output: {} },
      nodes: { sky: { id: 'sky', type: 'run', app: 'studio/sky', input: { prompt: '$input.text' } } },
      output: { result: '$sky.images.0.url' },
    },
  },
  createAssetCollection: { name: 'Sky', description: 'Cloud studies' },
  updateAssetCollection: { name: 'Evening' },
  moveAssetCollection: { parent_collection_id: null },
  addAssetToCollection: asset,
  removeAssetFromCollection: asset,
  createAssetCharacter: { name: 'Robin', description: 'A bird', reference_images: [target] },
  updateAssetCharacter: { name: 'Swift' },
  createAssetEntity: { name: 'Glade', type: 'environment', reference_images: [target] },
  updateAssetEntity: { handle: 'meadow' },
  createAssetTag: { name: 'cloud' },
  setAssetTagsForAsset: { ...asset, tag_ids: ['tag'] },
  updateAssetTag: { name: 'sun' },
  uploadAsset: { type: 'image', url: target, favorite: false },
  favoriteAsset: asset,
  unfavoriteAsset: asset,
  assignAssetTag: asset,
  unassignAssetTag: asset,
  setStorageFileAcl: { default: 'forbid', rules: [{ user: 'river', decision: 'allow' }] },
  signStorageFileUrl: { expiration_seconds: 300 },
  updateStorageSettings: { expiration_duration_seconds: 3600, initial_acl: { default: 'forbid' } },
  serverlessUploadFromUrl: { url: target },
  serverlessUploadLocalFile: { name: 'study.bin', base64: 'AP+A' },
  serverlessLogsHistory: logFilters,
  serverlessLogsStream: logFilters,
  createApiKey: { alias: 'review', permissions: ['assets:read'], expires_at: '2030-05-20T00:00:00Z' },
}
const fields = {
  request_id: '39b6a8a1-fcc9-487d-8c10-56bae8f9e608',
  username: 'river', workflow_name: 'study', collection_id: 'sky', character_id: 'bird',
  entity_id: 'glade', tag_id: 'tag', asset_id: 'photo', owner: 'river', name: 'sky',
  file: 'art/cloud study.bin', target_path: 'upload/study.bin', dir: 'art/2026',
  id: 'gpu-2', key_id: 'review', 'Idempotency-Key': 'retry-01',
  url: target, endpoint_id: ['studio/sky', 'studio/field'], compute_cluster: 'lab', source: 'invoice',
}
const filters = {
  getModels: { q: 'moon & sky', limit: 1, cursor: 'e+x=' },
  listAssets: { media_type: ['image', 'audio'], source: ['upload'] },
  searchRequests: { only_api_requests: false, min_similarity: 0 },
  serverlessUploadLocalFile: { unzip: false },
  listOrganizationAuditEvents: { start: '2026-01-01T00:00:00Z' },
  getOrganizationUsage: { team_username: ['studio', 'research'] },
}
const payloads = {
  'text/event-stream': 'data: {"stage":"render"}\n\n',
  'text/csv': 'date,cost\n2026-01-01,3.5\n',
  'text/plain': 'requests_total 2\n',
  'application/octet-stream': Buffer.from([0, 255, 128]),
}
test('the client covers every platform method and path in the operation checklist', async () => {
  const doc = await readFile(new URL('../../docs/reuse-sources.md', import.meta.url), 'utf8')
  const section = doc.split('### api.fal.ai/v1')[1].split('\n## ')[0]
  const pairs = [...section.matchAll(/^\| `([^`]+)` \| (.+?) \|$/gm)].flatMap(([, path, methods]) =>
    methods.replace(' (deprecated)', '').split(', ').map(method => method + ' ' + path),
  )
  assert.equal(pairs.length, 90)
  assert.deepEqual(operations.map(o => o.method + ' ' + o.path).sort(), pairs.sort())
  assert.equal(new Set(operations.map(o => o.id)).size, pairs.length)
  assert.deepEqual(operations.filter(o => !o.auth).map(o => o.id).sort(), ['getMeta', 'getModels'])
  assert.equal(operations.find(o => o.id === 'deleteApiKey').deprecated, true)
})

for (const op of operations) {
  test(op.method + ' ' + op.path + ' validates before sending and recovers after denial', async () => {
    const params = { ...filters[op.id] }
    for (const p of op.params) if (p.required || p.place === 'header') params[p.name] = fields[p.name]
    const input = { operation: op.id, params, confirm: true }
    if (op.input) {
      assert.ok(bodies[op.id], 'Missing body fixture for ' + op.id)
      input.body = bodies[op.id]
    }
    const sent = []
    const denied = op.auth ? 403 : 429
    const payload = op.status === 204 ? null : payloads[op.type] ?? JSON.stringify({ id: op.id })
    const transport = async request => {
      sent.push(request)
      if (sent.length === 1) return new Response(sentinel, { status: denied, headers: { 'Retry-After': '8' } })
      return new Response(payload, { status: op.status, headers: { 'Set-Cookie': 'discard', 'X-Private': sentinel } })
    }
    const send = platformClient({ key: sentinel, transport })
    if (op.auth) await assert.rejects(platformClient({ transport })(input), /FAL_KEY/)
    if (op.method !== 'GET') await assert.rejects(send({ ...input, confirm: false }), /Confirm/)
    await assert.rejects(send({ ...input, params: { ...params, unknown: 'extra' } }), /additional properties/)
    for (const p of op.params.filter(p => p.required))
      await assert.rejects(send({ ...input, params: { ...params, [p.name]: undefined } }), /required/)
    if (op.input) await assert.rejects(send({ ...input, body: 42 }), /must/)
    assert.equal(sent.length, 0)

    const refusal = await send(input)
    assert.equal(refusal.status, denied)
    const { error } = await refusal.json()
    assert.match(error, op.auth ? /permissions/ : /8 seconds/)
    assert.ok(!error.includes(sentinel))
    assert.equal(sent.length, 1)
    const response = await send(input)
    assert.equal(sent.length, 2, 'only explicit retries may send another request')
    assert.equal(response.status, op.status)
    assert.equal(response.headers.get('set-cookie'), null)
    assert.equal(response.headers.get('x-private'), null)
    if (op.type) assert.equal(response.headers.get('content-type'), op.type)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), Buffer.from(payload ?? ''))

    for (const request of sent) {
      const url = new URL(request.url)
      assert.equal(url.origin, 'https://api.fal.ai')
      assert.equal(decodeURIComponent(url.pathname), '/v1' + op.path.replace(/\{(\w+)\}/g, (_, k) => params[k]))
      assert.equal(request.method, op.method)
      assert.equal(request.redirect, 'error')
      assert.equal(request.headers.get('authorization'), op.auth ? 'Key ' + sentinel : null)
      assert.equal(request.headers.get('idempotency-key'), params['Idempotency-Key'] ?? null)
      const query = op.params.filter(p => p.place === 'query' && Object.hasOwn(params, p.name))
      assert.deepEqual([...url.searchParams.keys()].sort(), query.flatMap(p => [params[p.name]].flat().map(() => p.name)).sort())
      for (const p of query) assert.deepEqual(url.searchParams.getAll(p.name), [params[p.name]].flat().map(String))
      if (op.input === 'multipart/form-data') {
        const form = await request.formData()
        assert.deepEqual([...form.keys()], ['file_upload'])
        const file = form.get('file_upload')
        assert.equal(file.name, input.body.name)
        assert.deepEqual(Buffer.from(await file.arrayBuffer()), Buffer.from(input.body.base64, 'base64'))
      } else if (op.input) {
        assert.equal(request.headers.get('content-type'), 'application/json')
        assert.deepEqual(await request.json(), input.body)
      } else assert.equal(request.body, null)
    }
  })
}

test('invalid paths, headers, query parameters and bodies never reach the network', async () => {
  let calls = 0
  const send = platformClient({ key: sentinel, transport: async () => { calls++ } })
  const invalid = [
    { operation: 'unknown', params: {} },
    { operation: 'getMeta', params: {}, baseUrl: 'https://example.org' },
    { operation: 'getModels', params: { limit: 0 } },
    { operation: 'deleteRequestPayloads', params: { request_id: 'bad' } },
    { operation: 'getAsset', params: { asset_id: 'a/b' } },
    { operation: 'deleteAssetTag', params: { tag_id: 'tag', 'Idempotency-Key': 'a\nb' } },
    { operation: 'serverlessDownloadFile', params: { file: '../billing' } },
    { operation: 'serverlessDownloadFile', params: { file: 'images/%2e%2e/other' } },
    { operation: 'serverlessUploadLocalFile', params: { target_path: 'art' }, body: { name: 'x', base64: '*' } },
    { operation: 'serverlessUploadLocalFile', params: { target_path: 'art' }, body: { name: 'x', base64: 'A' } },
    { operation: 'signStorageFileUrl', params: { url: target }, body: { expiration_seconds: 0 } },
    { operation: 'createApiKey', params: {}, body: { alias: 'report', preset: 'INVALID' } },
    { operation: 'getFocusReport', params: { source: 'invoice', billing_month: 'April' } },
    { operation: 'listOrganizationAuditEvents', params: { start: 'today' } },
  ]
  for (const input of invalid) await assert.rejects(send({ ...input, confirm: true }))
  assert.equal(calls, 0)
})

test('a lost write response can be reconciled and explicitly retried with the same idempotency key', async () => {
  const records = new Map()
  const history = []
  const send = platformClient({
    key: sentinel,
    transport: async request => {
      history.push(request.method)
      if (request.method === 'GET') return Response.json({ collections: [...records.values()] })
      const key = request.headers.get('idempotency-key')
      if (!records.has(key)) {
        records.set(key, await request.json())
        throw Error('lost response')
      }
      return Response.json(records.get(key), { status: 201 })
    },
  })
  const request = {
    operation: 'createAssetCollection', confirm: true,
    params: { 'Idempotency-Key': 'create-clouds' }, body: bodies.createAssetCollection,
  }
  await assert.rejects(send(request), /Check the hosted resource/)
  assert.deepEqual(history, ['POST'])
  assert.ok(records.has('create-clouds'))
  const current = await send({ operation: 'listAssetCollections', params: {} })
  assert.deepEqual((await current.json()).collections, [request.body])
  assert.equal((await send(request)).status, 201)
  assert.deepEqual(history, ['POST', 'GET', 'POST'])
  assert.equal(records.size, 1)
})

test('runner streams bytes without upstream cookies and cancels work on disconnect', async () => {
  const frames = []
  const output = new Writable({ write(chunk, encoding, cb) { frames.push(chunk); cb() } })
  let outgoing, signal
  output.writeHead = (status, headers) => { outgoing = { status, headers } }
  const send = platformClient({
    key: sentinel,
    transport: async request => {
      signal = request.signal
      return new Response(payloads['text/event-stream'], { headers: { 'Set-Cookie': 'private' } })
    },
  })
  const input = { operation: 'serverlessLogsStream', params: {}, confirm: true }
  await servePlatform(send, input, output)
  assert.deepEqual(outgoing, {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  })
  assert.equal(Buffer.concat(frames).toString(), payloads['text/event-stream'])
  const disconnected = new Writable()
  const pending = servePlatform(platformClient({
    key: sentinel,
    transport: async request => {
      signal = request.signal
      return new Promise((resolve, reject) => {
        signal.addEventListener('abort', () => reject(signal.reason), { once: true })
      })
    },
  }), input, disconnected)
  disconnected.destroy()
  await assert.rejects(pending, /interrupted/)
  assert.equal(signal.aborted, true)
})

test('public metadata and model search work without credentials', {
  skip: process.env.OPENFAL_PUBLIC_API_TEST !== '1',
}, async () => {
  const send = platformClient()
  const meta = await send({ operation: 'getMeta', params: {} })
  assert.equal(meta.status, 200)
  assert.ok(Array.isArray((await meta.json()).webhook_ip_ranges))
  const result = await send({ operation: 'getModels', params: { limit: 1 } })
  assert.equal(result.status, 200)
  const { models } = await result.json()
  assert.equal(models.length, 1)
  assert.ok(models[0].endpoint_id)
})
