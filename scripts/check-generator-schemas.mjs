// Public schema GETs only. No key, upload, estimate or inference.
import assert from 'node:assert/strict'
import { falSchema } from '../web/src/models/fal.js'
import { comparisonEngine } from '../web/src/sandbox/engine.js'
import { generators, endpointFor } from '../web/src/tools/generator-catalog.js'
import { generatorRequest, followsFrame } from '../web/src/tools/generator-contract.js'

const fields = new Map()
for (const route of ['endpoint', 'reference']) {
  const url = new URL('https://api.fal.ai/v1/models')
  for (const tool of generators) url.searchParams.append('endpoint_id', tool[route])
  url.searchParams.set('expand', 'openapi-3.0')
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) })
  assert.ok(response.ok, 'Public model list HTTP ' + response.status)
  for (const model of (await response.json()).models) fields.set(model.endpoint_id, model)
}
const schema = falSchema(async (url) => {
  const id = new URL(url).searchParams.get('endpoint_id')
  const model = fields.get(id)
  assert.equal(model?.metadata?.status, 'active', id)
  return Response.json({ models: [model] })
})
const engine = comparisonEngine({ schema })
const image = 'https://example.org/input.png'
let checked = 0
for (const tool of generators) {
  for (const reference of [false, true]) {
    const id = endpointFor(tool, reference, !reference)
    const model = await schema.load(id)
    const mode = (reference ? 'image' : 'text') + '-to-' + (tool.video ? 'video' : 'image')
    assert.equal(model.category, mode, id)
    const props = model.output.properties
    assert.ok(tool.video ? props.video || props.videos : props.image || props.images, id + ' media output')
    for (const ratio of tool.video ? ['16:9', '9:16', '1:1'] : ['1:1', '4:3', '3:4']) {
      const config = await engine.prepare({ provider: 'fal', category: mode, id }, {
        prompt: 'Daylight over a city park', seed: 1234, images: reference ? [image] : [], ratio, mode,
      })
      const { input } = generatorRequest(tool, model, config, ratio,
        reference ? { width: 1024, height: 768, size: 4096 } : undefined)
      assert.equal(input.prompt, 'Daylight over a city park', id)
      assert.equal(input.image_url || input.image_urls?.[0], reference ? image : undefined, id)
      if (reference && followsFrame(tool))
        assert.equal(input.aspect_ratio, tool.slug === 'seedance-2.5-free' ? 'auto' : undefined, id)
      else if (input.image_size) {
        const [w, h] = ratio.split(':').map(Number)
        assert.equal(input.image_size.width * h, input.image_size.height * w, id)
      } else assert.equal(input.aspect_ratio, ratio, id)
      checked++
    }
  }
}
assert.equal(checked, 54)
console.log('Validated', checked, 'generator inputs against the published operations.')
