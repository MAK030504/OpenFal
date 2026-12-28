import test from 'node:test'
import assert from 'node:assert/strict'
import { createModelModules } from '../web/src/models/index.js'
import { falCatalog, falOperations, falSchema, falReference } from '../web/src/models/fal.js'
import { validateInput, compatibleFields, parseField } from '../web/src/models/schema.js'

test('modules can be swapped independently and incompatible contracts fail at startup', () => {
  const schema = { contract: 1, version: '3.1.4', load: async () => ({ input: {} }) }
  const modules = createModelModules(null, { schema })
  assert.equal(modules.schema, schema)
  assert.equal(modules.catalog.name, 'fal')
  assert.throws(() => createModelModules(null, { schema: { ...schema, contract: 2 } }), /schema contract/)
  assert.throws(() => createModelModules(null, { schema: { ...schema, load: null } }), /schema.load/)
})

test('catalog maps only inference records and groups operations within one model', async () => {
  const catalog = falCatalog(async (url) => {
    assert.equal(new URL(url).searchParams.get('q'), 'a & b')
    return Response.json({
      models: [
        {
          endpoint_id: 'demo/model/edit',
          metadata: { kind: 'inference', status: 'active', display_name: 'Edit' },
        },
        { endpoint_id: 'demo/model/old', metadata: { kind: 'inference', status: 'inactive' } },
      ],
      has_more: true,
      next_cursor: 'next',
    })
  })
  const page = await catalog.page({ query: 'a & b' })
  assert.equal(page.items.length, 1)
  assert.equal(page.nextCursor, 'next')
  const items = [...page.items, { id: 'demo/model' }, { id: 'demo/model/fast' }, { id: 'demo/other/edit' }]
  assert.deepEqual(
    catalog.variants('demo/model/edit', items).map((x) => x.id),
    ['demo/model', 'demo/model/fast'],
  )
})

test('schema fetch resolves the selected POST, nested pointers, allOf and output', async () => {
  const content = (schema) => ({ content: { 'application/json': { schema } } })
  const openapi = {
    paths: {
      '/demo/model': {
        post: {
          requestBody: content({
            allOf: [{ $ref: '#/components/schemas/Base' }, { properties: { count: { type: 'integer' } } }],
          }),
          responses: { 200: content({ $ref: '#/components/schemas/Photo' }) },
        },
      },
    },
    components: {
      schemas: {
        Base: {
          required: ['prompt'],
          properties: { prompt: { $ref: '#/components/schemas/A~1B' } },
        },
        'A/B': { type: 'string' },
        Photo: { type: 'object', title: 'Photo' },
        UnrelatedOutput: { type: 'array' },
      },
    },
  }
  const schema = falSchema(async () =>
    Response.json({ models: [{ endpoint_id: 'demo/model', metadata: {}, openapi }] }),
  )
  const { input, output } = await schema.load('demo/model')
  assert.equal(output.title, 'Photo')
  assert.equal(input.properties.prompt.type, 'string')
  assert.equal(input.properties.count.type, 'integer')
  assert.throws(() => validateInput(input, {}), /Required field/)
  await assert.rejects(schema.load('demo/../model'), /Invalid endpoint/)
  await assert.rejects(schema.load('demo/other'), /Unknown endpoint/)
})

test('form and JSON preserve typed enums, false, zero and complex values across operations', () => {
  const schema = {
    properties: {
      steps: { type: 'integer', enum: [0, 4] },
      sync: { anyOf: [{ type: 'boolean' }, { type: 'null' }] },
      dims: { type: 'array', items: { type: 'integer', minimum: 1 } },
    },
  }
  const data = Object.fromEntries(
    ['0', 'false', '[1,2]'].map((value, i) => {
      const [key, spec] = Object.entries(schema.properties)[i]
      return [key, parseField(spec, value)]
    }),
  )
  assert.deepEqual(validateInput(schema, data), { steps: 0, sync: false, dims: [1, 2] })
  assert.deepEqual(validateInput(schema, { sync: null }), { sync: null })
  assert.throws(() => validateInput(schema, { dims: [0] }), /range/)
  assert.throws(() => validateInput(schema, { steps: '4' }), /option/)
  assert.deepEqual(compatibleFields(schema, { ...data, steps: 3, other: 'test' }), {
    sync: false,
    dims: [1, 2],
  })
})

test('queue adapts runner calls and never resubmits while polling or cancelling', async () => {
  const calls = []
  const queue = falOperations({
    status: { providers: ['fal'] },
    inference: async (request) => {
      calls.push(request)
      return { request_id: 'abc', status: 'IN_QUEUE', data: 'image' }
    },
  })
  const id = 'demo/model'
  const job = await queue.submit(id, { prompt: 'Test' })
  assert.equal(job, 'abc')
  assert.equal((await queue.status(id, job)).pending, true)
  assert.equal(await queue.result(id, job), 'image')
  await queue.cancel(id, job)
  assert.deepEqual(
    calls.map((r) => r.action),
    ['submit', 'status', 'result', 'cancel'],
  )
  assert.ok(calls.slice(1).every((r) => r.requestId === job && r.endpoint === id))
  assert.match(falReference.snippet(id, {}, 'cURL'), /\$FAL_KEY/)
})

test('public screen modules reject unsupported interfaces', async () => {
  const { publicRouter } = await import('../web/src/public-router.js')
  assert.throws(
    () => publicRouter({ worlds: { version: '1.0.1', contract: 2, load: () => {} } }),
    /Incompatible/,
  )
  assert.throws(() => publicRouter({ rates: { version: '1.0.1', contract: 1 } }), /Incompatible/)
})

test('snapshot consumes every cursor, excludes inactive rows, and rejects incomplete responses', async () => {
  const { collect } = await import('../scripts/snapshot.mjs')
  const page = (id, status, more) => ({
    models: [{ endpoint_id: id, metadata: { status } }],
    has_more: more,
    next_cursor: 'two',
  })
  const rows = await collect((cursor) =>
    cursor ? page('demo/stale', 'deprecated', false) : page('demo/v1', 'active', true),
  )
  assert.deepEqual(
    rows.map((row) => row[0]),
    ['demo/v1'],
  )
  await assert.rejects(
    collect(() => page('demo/v1', 'active', true)),
    /Repeated/,
  )
  await assert.rejects(
    collect(() => ({ models: [] })),
    /Incomplete/,
  )
})

test('the completed request schema takes precedence over the submission receipt', async () => {
  const content = (schema) => ({ content: { 'application/json': { schema } } })
  const openapi = {
    paths: {
      '/demo/model': {
        post: { requestBody: content({ type: 'object' }), responses: { 200: content({ title: 'Queue' }) } },
      },
      '/demo/model/requests/{request_id}': {
        get: { responses: { 200: content({ $ref: '#/components/schemas/Result' }) } },
      },
    },
    components: { schemas: { Result: { title: 'Image result', properties: { images: { type: 'array' } } } } },
  }
  const adapter = falSchema(async () =>
    Response.json({ models: [{ endpoint_id: 'demo/model', metadata: {}, openapi }] }),
  )
  const model = await adapter.load('demo/model')
  assert.equal(model.output.title, 'Image result')
  assert.equal(model.output.properties.images.type, 'array')
})
