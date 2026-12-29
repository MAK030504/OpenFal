import test from 'node:test'
import assert from 'node:assert/strict'
import { hostedImage } from '../adapters/hosted-image.mjs'
import { createProviders, keys } from '../providers.mjs'
import { modules } from '../modules.mjs'
import { imageCatalogResponse } from './image-catalog.fixture.mjs'

const edit = { provider: 'imagineart', edit: true }
const image = 'data:image/png;base64,AQID'
const submit = { ...edit, action: 'submit', prompt: 'New sky', confirmed: true, image }
const owner = { IMAGINEART_API_KEY: 'owner' }
const model = 'imagineart-2.0-edit'
const prompt = { name: 'prompt', kind: 'string', required: true, min_length: 3, max_length: 12 }
const reference = { name: 'image_urls', required: true, kind: 'array' }
const page = (data, next_cursor) => Response.json({
  data, status: 'success', pagination: { limit: 10, has_more: !!next_cursor, next_cursor },
})

test('read only the connected ImagineArt catalog across pages, keeping one key separate from another', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { origin, pathname, searchParams } = new URL(url)
    assert.equal(origin + pathname, 'https://api.imagine.art/v1/models')
    assert.equal(init.method, 'GET')
    assert.ok(!init.body)
    const key = new Headers(init.headers).get('authorization')
    calls.push(key)
    if (!searchParams.has('cursor')) return page([], 'second')
    assert.equal(searchParams.get('cursor'), 'second')
    return page(key === 'Bearer owner' ? [{ type: 'image', id: model, inputs: [prompt, reference] }] : [])
  })
  const catalog = { ...edit, action: 'catalog' }
  assert.deepEqual(await hostedImage(catalog, owner), {
    provider: edit.provider, model, min: 3, max: 12, fields: ['prompt', 'image_urls'], cancel: false,
  })
  await assert.rejects(hostedImage(catalog, { IMAGINEART_API_KEY: 'other' }), /unavailable/)
  assert.deepEqual(calls, ['Bearer owner', 'Bearer owner', 'Bearer other', 'Bearer other'])
  await assert.rejects(hostedImage({ ...submit, prompt: 'X' }, owner), /3–12/)
  await assert.rejects(hostedImage({ ...edit, action: 'price', promptLength: 13 }, owner), /3–12/)
})

test('missing fields, unsupported IDs and extra required inputs stop before upload, with recovery still possible', async t => {
  let inputs
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    sent.push(init.method)
    if (new URL(url).pathname === '/v1/generations/job1/status')
      return Response.json({ status: 'success', data: { id: 'job1', status: 'processing' } })
    return page([{ type: 'image', id: model, inputs }])
  })
  await assert.rejects(hostedImage({ ...submit, model: 'draft' }, owner), /changed/)
  assert.equal(sent.length, 0)
  for (inputs of [[prompt], [prompt, reference, { name: 'extra', required: true, kind: 'string' }],
    [prompt, { ...reference, min_length: 2 }], [{ ...prompt, kind: 'number' }, reference]])
    await assert.rejects(hostedImage(submit, owner), error => {
      assert.match(error.message, /unavailable/)
      assert.equal(error.notSubmitted, true)
      return true
    })
  assert.deepEqual(await hostedImage({ ...edit, action: 'status', requestId: 'job1' }, owner), { state: 'running' })
  assert.deepEqual(sent, Array(5).fill('GET'))
})

test('a mismatched or disabled route cannot submit through the hosted or legacy paths', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push(init.method || 'GET')
    const { hostname } = new URL(url)
    if (hostname === 'api.fal.ai') return Response.json({ models: [{
      endpoint_id: 'fal-ai/flux/schnell', metadata: { status: 'inactive', kind: 'inference' },
    }] })
    if (hostname === 'api.replicate.com') return Response.json({ owner: 'other', name: 'flux-schnell' })
    return page([])
  })
  for (const [provider, key] of Object.entries(keys)) {
    const env = { [key]: 'connected' }
    const direct = createProviders(modules, env)
    const body = { provider, prompt: 'Clouds' }
    await assert.rejects(hostedImage({ ...body, confirmed: true, action: 'submit', edit: false }, env), /unavailable/)
    await assert.rejects(direct.generate(body), /unavailable/)
    await assert.rejects(direct.generate({ ...body, model: 'other' }), /only/)
    await assert.rejects(direct.generate({ ...body, endpoint: 'https://example.org' }), /only/)
  }
  assert.deepEqual(calls, Array(6).fill('GET'))
})

test('existing text adapters still submit once and return the selected provider output', async t => {
  let submissions = 0
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const catalog = imageCatalogResponse(url)
    if (catalog) return catalog
    const { hostname } = new URL(url)
    if (hostname === 'cdn.imagine.art') return new Response(Buffer.from('AQID', 'base64'), { headers: { 'content-type': 'image/png' } })
    if (init.method === 'POST') submissions++
    const result = { url: 'https://cdn.imagine.art/output.png' }
    if (hostname === 'fal.run') return Response.json({ images: [result] })
    const job = { id: 'job', status: 'completed', images: [result] }
    return Response.json(hostname === 'api.replicate.com' ? { ...job, output: [result.url] } : { data: job })
  })
  for (const [provider, key] of Object.entries(keys))
    assert.equal(await createProviders(modules, { [key]: 'connected' }).generate({ provider, prompt: 'Sun' }, 0), image)
  assert.equal(submissions, 3)
})

test('inspect the exact six model and input contracts without posting a file or a prompt', async t => {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const route = new URL(url)
    assert.equal(init.method || 'GET', 'GET')
    assert.ok(!init.body)
    if (route.hostname === 'api.fal.ai') assert.equal(route.searchParams.get('expand'), 'openapi-3.0')
    seen.push(route.hostname)
    return imageCatalogResponse(url)
  })
  for (const [provider, text, reference] of [
    ['fal', ['image_size', 'num_images'], 'image_url'],
    ['replicate', ['num_outputs'], 'input_image'],
    ['imagineart', [], 'image_urls'],
  ]) {
    for (const edit of [false, true]) {
      const result = await hostedImage({ provider, edit, action: 'catalog' }, { [keys[provider]]: 'fixture' })
      assert.deepEqual(result.fields, edit ? ['prompt', reference] : ['prompt', ...text])
      assert.equal(result.cancel, provider !== 'imagineart')
    }
  }
  assert.deepEqual(seen, ['api.fal.ai', 'api.replicate.com', 'api.imagine.art'].flatMap(host => [host, host]))
})

test('reject removed input fields and external schema pointers before file upload', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push(init.method || 'GET')
    const data = await imageCatalogResponse(url).json()
    if (data.models) {
      const { paths } = data.models[0].openapi
      Object.values(paths)[0].post.requestBody.content['application/json'].schema.$ref = 'https://example.org/schemas/Input'
    } else delete data.latest_version.openapi_schema.components.schemas.Input.properties.input_image
    return Response.json(data)
  })
  for (const provider of ['fal', 'replicate'])
    await assert.rejects(hostedImage({ ...submit, provider }, { [keys[provider]]: 'fixture' }), /unavailable/)
  assert.deepEqual(calls, ['GET', 'GET'])
})
