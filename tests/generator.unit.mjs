import test from 'node:test'
import assert from 'node:assert/strict'
import { schemaPath, falSchema } from '../web/src/models/fal.js'
import { generators, quickDefaults, endpointFor } from '../web/src/tools/generator-catalog.js'
import { readFileSync } from 'node:fs'
test('public model aliases keep the public id and use declared input and result types', async () => {
  const endpoint_id = 'minimax/h3-image/text-to-image',
    alias = 'fal-ai/minimax-h3-image-cpu'
  const content = (schema) => ({ content: { 'application/json': { schema } } })
  const input = { type: 'object', required: ['prompt'], properties: { prompt: { type: 'string' } } },
    output = { type: 'object', properties: { images: { type: 'array' } } }
  const paths = {
    ['/' + alias]: { post: { requestBody: content(input) } },
    ['/' + alias + '/requests/{request_id}']: { get: { responses: { 200: content(output) } } },
  }
  const openapi = { info: { 'x-fal-metadata': { endpointId: alias } }, paths }
  const model = await falSchema(async (url) => {
    assert.equal(new URL(url).searchParams.get('endpoint_id'), endpoint_id)
    return Response.json({ models: [{ endpoint_id, metadata: {}, openapi }] })
  }).load(endpoint_id)
  assert.deepEqual(model.input, input)
  assert.deepEqual(model.output, output)
  assert.equal(schemaPath({ paths }, endpoint_id), '/' + alias)
  assert.equal(
    schemaPath({ paths: { ...paths, '/other/model': paths['/' + alias] } }, endpoint_id),
    '/' + endpoint_id,
  )
})
test('all nine tools use registered endpoints and route optional or required images independently', () => {
  const entries = new Map(
    JSON.parse(readFileSync('web/public/model-index.json', 'utf8')).map(([id, category]) => [id, category]),
  )
  assert.equal(new Set(generators.map((t) => t.slug)).size, 9)
  for (const tool of generators) {
    const kind = tool.video ? 'video' : 'image'
    assert.equal(entries.get(endpointFor(tool, true)), 'image-to-' + kind)
    assert.equal(entries.get(endpointFor(tool, false)), (tool.needsImage ? 'image' : 'text') + '-to-' + kind)
  }
})
test('quick settings honor exact enum case and preserve supported image dimensions', () => {
  const input = {
    properties: { duration: { type: 'string' }, resolution: { type: 'string', enum: ['480P', '768P'] } },
  }
  assert.deepEqual(
    quickDefaults(
      generators.find((t) => t.slug === 'minimax-h3-max'),
      input,
      '16:9',
    ),
    { duration: '5', resolution: '768P' },
  )
  assert.deepEqual(
    quickDefaults(
      generators.find((t) => t.slug === 'minimax-h3-image'),
      { properties: { image_size: { type: 'object' } } },
      '3:4',
    ),
    { image_size: { width: 1536, height: 2048 } },
  )
})
