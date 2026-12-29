import test from 'node:test'
import assert from 'node:assert/strict'
import { compatibleFields, readOperation, validateInput } from '../web/src/models/schema.js'
import models from '../web/src/models/bundled-fields.json' with { type: 'json' }

test('the same validation rejects malformed references and typed settings in JSON and forms', () => {
  const schema = {
    type: 'object',
    properties: {
      steps: { type: 'number', minimum: 0, exclusiveMinimum: true, multipleOf: 2 },
      title: { type: 'string', minLength: 3, pattern: '^a' },
      choice: { oneOf: [{ type: 'number' }, { type: 'integer' }] },
      refs: { type: 'array', minItems: 1, maxItems: 2, uniqueItems: true, items: {
        type: 'object', required: ['url'], properties: { url: { type: 'string', format: 'uri' } },
      } },
      note: { type: 'string', nullable: true },
    }, additionalProperties: false,
  }
  const ref = { url: 'https://example.org/photo.png' }
  const good = { title: 'abc', steps: 2, refs: [ref], choice: 1.2, note: null }
  assert.deepEqual(validateInput(schema, good), good)
  for (const input of [
    { refs: [] }, { refs: [ref, ref] }, { refs: [ref, ref, ref] }, { refs: [{ url: 'photo' }] },
    { refs: [{}] }, { title: 'a' }, { title: 'bbb' }, { choice: 1 }, { steps: 0 }, { steps: 3 }, { extra: true },
  ]) assert.throws(() => validateInput(schema, input))
  assert.deepEqual(compatibleFields(schema, { ...good, refs: [ref, ref], steps: 1 }),
    { title: 'abc', choice: 1.2, note: null })
})

test('saved fields preserve typed image presets, manual dimensions and media limits', () => {
  const { input } = models['fal-ai/flux/schnell']
  for (const size of ['square', { width: 700, height: 896 }])
    validateInput(input, { prompt: 'Lake', seed: 0, image_size: size })
  for (const size of ['other', { width: 15000 }])
    assert.throws(() => validateInput(input, { prompt: 'Lake', image_size: size }))
  for (const { input } of Object.values(models)) {
    const defaults = Object.fromEntries(Object.entries(input.properties).filter(([, p]) => Object.hasOwn(p, 'default')).map(([name, p]) => [name, p.default]))
    assert.deepEqual(compatibleFields(input, defaults), defaults)
    assert.throws(() => validateInput(input, {}))
  }
})

test('nested result types and recursive fields retain their own references', () => {
  const ref = { $ref: '#/components/schemas/Branch' }
  const body = (schema) => ({ content: { 'application/json': { schema } } })
  const { input, output } = readOperation({
    components: { schemas: { Branch: { type: 'object', properties: {
      weight: { type: 'number' }, nodes: { type: 'array', items: ref },
    } } } },
    paths: { '/team/demo': { post: { requestBody: body(ref), responses: { 200: body({ type: 'array', items: ref }) } } } },
  }, '/team/demo')
  assert.equal(output.items.properties.weight.type, 'number')
  validateInput(input, { nodes: [{ weight: 0.2 }] })
  assert.throws(() => validateInput(input, { nodes: [{ weight: 'not a number' }] }))
})
