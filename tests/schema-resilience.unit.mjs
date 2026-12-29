import assert from 'node:assert/strict'
import test from 'node:test'
import { falSchema } from '../web/src/models/fal.js'
const id = 'fal-ai/flux/schnell'
test('simultaneous requests and tab transitions reuse the same field definitions', async () => {
  let count = 0
  const client = falSchema(async () => {
    count++
    const schema = { type: 'object', properties: { prompt: { type: 'string' } }, required: ['prompt'] }
    return Response.json({
      models: [
        {
          endpoint_id: id,
          metadata: { category: 'text-to-image' },
          openapi: {
            paths: {
              ['/' + id]: {
                post: {
                  requestBody: {
                    content: { 'application/json': { schema, example: { prompt: 'foreign example' } } },
                  },
                },
              },
            },
          },
        },
      ],
    })
  })
  const [one, two] = await Promise.all([client.load(id), client.load(id)])
  assert.equal(one, two)
  assert.equal(await client.load(id), one)
  assert.equal(count, 1)
  assert.equal(one.examples.length, 11)
  assert.ok(one.examples.every((value) => value.prompt !== 'foreign example'))
})
test('preserve useful fields during a temporary failure without reviving unavailable models', async () => {
  for (const status of [404, 401, 403, 410, 429, 503]) {
    const client = falSchema(async () => new Response('', { status }))
    if (status === 429 || status === 503) {
      const [one, two, three] = await Promise.all(
        [id, 'fal-ai/flux-pro/kontext', 'fal-ai/wan/v2.2-5b/image-to-video'].map((key) => client.load(key)),
      )
      for (const model of [one, two, three]) {
        assert.equal(model.bundled, true)
        assert.ok(model.input.required.includes('prompt'))
        assert.ok(model.output.properties)
        assert.doesNotMatch(JSON.stringify(model.input), /https?:|example/)
      }
      assert.ok(three.input.required.includes('image_url'))
      await assert.rejects(client.load('other/model'), /HTTP/)
    } else await assert.rejects(client.load(id), /HTTP/)
  }
})
