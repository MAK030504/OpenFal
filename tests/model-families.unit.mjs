import test from 'node:test'
import assert from 'node:assert/strict'
import rows from '../web/public/model-index.json' with { type: 'json' }
import { checkFamilies } from '../scripts/check-model-families.mjs'

const offline = { interval: 0, log() {} }
const indexed = new Map(rows.map((row) => [row[0], row]))
const content = (schema) => ({ content: { 'application/json': { schema } } })
function model(url) {
  const { searchParams } = new URL(url)
  const [id, category, , , , , , kind] = indexed.get(searchParams.get('endpoint_id'))
  return {
    endpoint_id: id,
    metadata: {
      status: 'active', category: category === 'unknown' ? undefined : category,
      kind: kind === 'unspecified' ? undefined : kind,
    },
    openapi: {
      components: { schemas: { Media: { type: 'array', items: { type: 'string' } } } },
      paths: {
        '/internal/alias': {
          post: { requestBody: content({ properties: {
            image_urls: { $ref: '#/components/schemas/Media' },
            options: { properties: { size: { type: 'integer', minimum: 1 } } },
          } }) },
        },
        '/internal/alias/requests/{request_id}': {
          get: { responses: { 200: content({ type: 'object', properties: { url: { type: 'string' } } }) } },
        },
      },
    },
  }
}

test('each indexed family gets an active public GET with resolved controls and queue output', async () => {
  const calls = [], waits = []
  const samples = await checkFamilies({
    ...offline, wait: async (ms) => waits.push(ms),
    async fetcher(url, options) {
      const { origin, pathname, searchParams } = new URL(url)
      assert.equal(origin + pathname, 'https://api.fal.ai/v1/models')
      assert.equal(searchParams.get('expand'), 'openapi-3.0')
      assert.equal(options.method, 'GET')
      assert.equal(options.credentials, 'omit')
      assert.equal(options.redirect, 'error')
      assert.equal(options.headers, undefined)
      assert.equal(options.body, undefined)
      calls.push(url)
      if (calls.length === 1) return new Response(null, { status: 429, headers: { 'Retry-After': '14' } })
      const item = model(url)
      if (calls.length === 2) item.metadata.status = 'inactive'
      return Response.json({ models: [item] })
    },
  })
  assert.deepEqual(waits, [14000])
  assert.equal(calls[0], calls[1])
  assert.equal(calls.length, samples.length + 2)
  assert.equal(new Set(samples.map((item) => item.category)).size, 29)
  assert.deepEqual(new Set(samples.map((item) => item.kind)), new Set(['inference', 'training', 'unspecified']))
  assert.ok(samples.every((item) => item.inputs === 2 && item.media === 1 && item.output === 'object'))
})

test('missing rows, stale metadata, unavailable public schemas and missing output fail explicitly', async () => {
  const subset = rows.filter((row) => row[1] !== 'workflow' && row[7] !== 'training')
  await assert.rejects(checkFamilies({
    ...offline, rows: subset, async fetcher(url) {
      const item = model(url)
      if (item.metadata.category === 'vision') item.metadata.category = 'llm'
      if (item.metadata.category === 'worlds') delete item.openapi.paths['/internal/alias/requests/{request_id}']
      if (item.metadata.category === 'text-to-image') return new Response(null, { status: 503 })
      return Response.json({ models: [item] })
    },
  }), (error) => {
    assert.match(error.message, /category workflow: no untested indexed endpoint/)
    assert.match(error.message, /kind training: no untested indexed endpoint/)
    assert.match(error.message, /category worlds: .*Missing result schema/)
    assert.match(error.message, /category vision: .*differs from the index/)
    assert.match(error.message, /category text-to-image: .*503/)
    return true
  })
})

test('continued throttling stops the check before another endpoint is tried', async () => {
  let attempts = 0
  await assert.rejects(checkFamilies({
    ...offline, wait: async () => {}, async fetcher() {
      attempts++
      return new Response(null, { status: 429 })
    },
  }), /rate limit persisted/)
  assert.equal(attempts, 2)
})
