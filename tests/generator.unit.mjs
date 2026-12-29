import { comparisonEngine } from '../web/src/sandbox/engine.js'
import { generatorRequest, followsFrame } from '../web/src/tools/generator-contract.js'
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


const toolFor = (slug) => generators.find((tool) => tool.slug === slug)
test('video shapes switch between text, first frame, and Seedance 2.5 auto without leaking a stale ratio', async () => {
  const reference = { width: 800, height: 600, size: 1500 }
  for (const tool of generators.filter((t) => t.video)) {
    assert.equal(endpointFor(tool, false, true), tool.endpoint)
    assert.equal(endpointFor(tool, true, true), tool.reference)
    for (const active of [false, true]) {
      const mode = active ? 'image-to-video' : 'text-to-video'
      const auto = active && tool.slug === 'seedance-2.5-free'
      const model = { category: mode, input: {
        properties: {
          prompt: { type: 'string' },
          duration: { type: tool.slug.startsWith('seedance') ? 'string' : 'integer' },
          resolution: { type: 'string' }, generate_audio: { type: 'boolean' },
          ...((!active || !followsFrame(tool) || auto) && { aspect_ratio: { type: 'string' } }),
          ...(active && { image_url: { type: 'string' } }),
        },
      } }
      const item = { provider: 'fal', category: mode, id: endpointFor(tool, active, !active) }
      const engine = comparisonEngine({ schema: { load: async () => model } })
      const config = await engine.prepare(item, { mode, ratio: '9:16', prompt: 'Pond', seed: 7, images: active ? ['input'] : [] })
      const { input } = generatorRequest(tool, model, config, '9:16', active && reference)
      assert.equal(input.aspect_ratio, auto ? 'auto' : active && followsFrame(tool) ? undefined : '9:16')
      assert.equal(input.image_url, active ? 'input' : undefined)
      assert.equal(Number(input.duration), tool.seconds)
      assert.equal(input.generate_audio, true)
    }
  }
})

test('check reference limits from array metadata and the published MiniMax side limits', () => {
  const config = { input: { prompt: 'City', image_urls: ['url'], aspect_ratio: '4:3' }, warnings: [] }
  const model = { input: { properties: {
    image_urls: { type: 'array', items: { type: 'string', 'x-fal': { min_height: 300, min_width: 300,
      min_aspect_ratio: 0.4, max_aspect_ratio: 2.5, max_file_size: 4096 } } },
  } } }
  const check = (width, height, size = 4096) =>
    generatorRequest(toolFor('kling-image-4'), model, config, '4:3', { width, height, size })
  assert.equal(check(300, 750).input.image_urls[0], 'url')
  assert.throws(() => check(299, 300), /Reference image.*width.*300/)
  assert.throws(() => check(300, 751), /aspect ratio/)
  assert.throws(() => check(400, 300, 4097), /file size.*4096/)
  assert.throws(() => generatorRequest(toolFor('minimax-h3-image'), { input: { properties: {} } }, config, '1:1',
    { width: 127, height: 512 }), /width.*128/)
})

test('provider output size, ratio and whole request restrictions apply after inserting defaults', () => {
  const tool = toolFor('minimax-h3-image')
  const config = { input: { prompt: 'hello' }, warnings: [] }
  const image = (rules) => ({ input: { properties: { image_size: { type: 'object', 'x-fal': rules } } } })
  const check = (rules) => generatorRequest(tool, image(rules), config, '3:4')
  assert.throws(() => check({ min_area: 4000000 }), /area.*4000000/)
  assert.throws(() => check({ multiple_of: 1024 }), /multiple of 1024/)
  assert.throws(() => generatorRequest(tool, { input: { properties: { aspect_ratio: {} } } }, config, '3:4'), /support 3:4/)
  const incompatible = image({})
  incompatible.input.required = ['new_setting']
  assert.throws(() => generatorRequest(tool, incompatible, config, '3:4'), /Required field/)
})
