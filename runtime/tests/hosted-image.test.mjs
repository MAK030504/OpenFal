import { imageCatalogResponse } from './image-catalog.fixture.mjs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hostedImage } from '../adapters/hosted-image.mjs'

// Intercept fetch below the three official clients. No listening sockets or provider access.
const env = { FAL_KEY: 'fixture', REPLICATE_API_TOKEN: 'fixture', IMAGINEART_API_KEY: 'fixture' }
const image = 'data:image/png;base64,AQID'
const prompt = 'Blue'
const submitted = { action: 'submit', confirmed: true, prompt }
const status = { action: 'status', requestId: 'a1' }
const cancel = { ...status, action: 'cancel' }
const ok = data => Response.json({ status: 'success', data })
const empty = () => new Response(null, { status: 204 })
const output = () => new Response(Uint8Array.of(1, 2, 3), { headers: { 'content-type': 'image/png' } })
function transport(t, handler) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const { method = 'GET', headers, body } = init
    const endpoint = new URL(url)
    calls.push({
      method, url: endpoint.href, auth: new Headers(headers).get('authorization'),
      data: typeof body === 'string' ? JSON.parse(body) : body,
    })
    return imageCatalogResponse(url) || handler(endpoint, method)
  })
  return calls
}
const operation = (provider, edit) => data => hostedImage({ provider, edit, ...data }, env)

for (const edit of [false, true]) {
  const submission = edit ? { ...submitted, image } : submitted
  const mode = edit ? 'image edit' : 'text'
  test('fal ' + mode + ' · pricing, queue status, cancellation, result and billable units', async t => {
    const model = edit ? 'fal-ai/flux-pro/kontext' : 'fal-ai/flux/schnell'
    const queue = 'https://queue.fal.run/'
    const root = queue + model.split('/').slice(0, 2).join('/') + '/requests/a1'
    const upload = 'https://upload.fal.media/input'
    const file = 'https://cdn.fal.media/input'
    const result = 'https://cdn.fal.media/out.png'
    let pending = true
    const calls = transport(t, ({ href, searchParams }) => {
      if (href.startsWith('https://api.fal.ai/v1/models/pricing?'))
        return Response.json({ prices: [{ endpoint_id: searchParams.get('endpoint_id'), unit_price: 0.04, currency: 'USD', unit: 'image' }] })
      if (href.startsWith('https://rest.fal.ai/storage/upload/initiate?'))
        return Response.json({ upload_url: upload, file_url: file })
      if (href === upload) return empty()
      if (href === queue + model) return Response.json({ request_id: 'a1', status: 'IN_QUEUE' })
      if (href === root + '/cancel') return Response.json({ status: 'OK' })
      if (href === root + '/status?logs=0')
        return Response.json({ request_id: 'a1', status: pending ? 'IN_QUEUE' : 'COMPLETED', queue_position: 2 })
      if (href === root) return Response.json({ images: [{ url: result }] }, { headers: { 'x-fal-billable-units': '1' } })
      if (href === result) return output()
    })
    const run = operation('fal', edit)
    assert.deepEqual(await run({ action: 'price' }), { model, rate: 'USD 0.04 per image' })
    assert.deepEqual(await run(submission), { request_id: 'a1', model })
    assert.deepEqual(calls.at(-1).data, edit ? { prompt, image_url: file } : { prompt, image_size: 'square_hd', num_images: 1 })
    assert.deepEqual(await run(status), { state: 'queued', position: 2 })
    pending = false
    assert.deepEqual(await run(status), { state: 'completed', image, units: 1 })
    assert.deepEqual(await run(cancel), { state: 'cancelled' })
    for (const call of calls) assert.equal(call.auth, [upload, result].includes(call.url) ? null : 'Key fixture')
    assert.equal(calls.at(-1).method, 'PUT')
  })

  test('Replicate ' + mode + ' · official predictions and file upload', async t => {
    const model = 'black-forest-labs/' + (edit ? 'flux-kontext-pro' : 'flux-schnell')
    const endpoint = 'https://api.replicate.com/v1/'
    const file = endpoint + 'files/abc'
    const result = 'https://replicate.delivery/out.png'
    let processing = false
    const calls = transport(t, ({ href }) => {
      if (href === endpoint + 'files') return Response.json({ urls: { get: file } })
      if (href === endpoint + 'models/' + model + '/predictions') return Response.json({ id: 'a1', status: 'starting' })
      if (href === endpoint + 'predictions/a1')
        return Response.json(processing ? { id: 'a1', status: 'processing', model } :
          { id: 'a1', status: 'succeeded', output: edit ? result : [result], model })
      if (href === endpoint + 'predictions/a1/cancel') return Response.json({ id: 'a1', status: 'canceled' })
      if (href === result) return output()
    })
    const run = operation('replicate', edit)
    const price = await run({ action: 'price' })
    assert.equal(price.model, model)
    assert.equal(price.listed, true)
    assert.deepEqual(await run(submission), { request_id: 'a1', model })
    if (edit) assert.equal(calls.find(c => c.url === endpoint + 'files').data.get('content').size, 3)
    assert.deepEqual(calls.at(-1).data, { input: edit ? { prompt, input_image: file } : { prompt, num_outputs: 1 } })
    assert.deepEqual(await run(status), { state: 'completed', image })
    processing = true
    assert.deepEqual(await run(cancel), { state: 'cancelled' })
    for (const call of calls) assert.equal(call.auth, call.url === result ? null : 'Bearer fixture')
    assert.equal(calls.at(-1).method, 'POST')
  })

  test('ImagineArt ' + mode + ' · credit quote, file processing and generation recovery', async t => {
    const model = edit ? 'imagineart-2.0-edit' : 'imagineart-1.5'
    const upload = 'https://upload.imagine.art/in'
    const file = 'https://asset.imagine.art/processed/photo'
    const result = 'https://asset.imagine.art/out.png'
    const endpoint = 'https://api.imagine.art/v1/'
    const calls = transport(t, ({ href }) => {
      if (href === endpoint + 'cost') return ok({ 'image/generate': { [model]: { base: 10 } } })
      if (href === endpoint + 'assets/files/uploads') return ok({ id: 'photo', upload_url: upload })
      if (href === upload) return empty()
      if (href === endpoint + 'assets/files/photo/status') return ok({ id: 'photo', status: 'finished' })
      if (href === endpoint + 'image/generate') return ok({ id: 'a1', status: 'pending' })
      if (href === endpoint + 'generations/a1/status')
        return ok({ id: 'a1', model, status: 'completed', images: [{ url: result }], credits: 10 })
      if (href === result) return output()
    })
    const run = operation('imagineart', edit)
    assert.deepEqual(await run({ action: 'price' }), { model, rate: '10 credits per image (base rate)' })
    assert.deepEqual(await run(submission), { request_id: 'a1', model })
    if (edit) assert.deepEqual(calls.find(c => c.url === endpoint + 'assets/files/uploads').data, { content_type: 'image/png', content_length: 3 })
    assert.deepEqual(calls.at(-1).data, { model, input: edit ? { prompt, image_urls: [file] } : { prompt } })
    assert.deepEqual(await run(status), { state: 'completed', image, credits: 10 })
    await assert.rejects(run(cancel), /Only local checks/)
    for (const call of calls) assert.equal(call.auth, [upload, result].includes(call.url) ? null : 'Bearer fixture')
  })
}

test('missing consent, invalid IDs, keys and malformed references stop before transport', async t => {
  const calls = transport(t, () => empty())
  for (const provider of ['fal', 'replicate', 'imagineart']) {
    const run = operation(provider, false)
    await assert.rejects(hostedImage({ provider, edit: false, ...submitted }, {}), /Set /)
    await assert.rejects(run({ ...submitted, confirmed: false }), /confirmation/)
    await assert.rejects(run({ ...submitted, image }), /image for editing/)
    await assert.rejects(run({ ...submitted, edit: true, image: 'data:image/png;base64,?' }), /attachment/)
    await assert.rejects(run({ ...status, requestId: '../other' }), /request ID/)
    await assert.rejects(run({ ...submitted, endpoint: 'https://example.org' }), /confirmation/)
  }
  assert.equal(calls.length, 0)
})

test('SDK errors and ambiguous receipts hide provider content and do not retry paid requests', async t => {
  let code
  const calls = transport(t, () => Response.json({ message: 'sensitive fixture' }, { status: code }))
  for (const provider of ['fal', 'replicate', 'imagineart']) {
    for (code of [401, 503, 200]) {
      const before = calls.length
      await assert.rejects(operation(provider, false)(submitted), error => {
        assert.match(error.message, code === 401 ? /HTTP 401/ : /billing/)
        assert.doesNotMatch(error.message, /fixture/)
        assert.notEqual(error.notSubmitted, true)
        return true
      })
      assert.equal(calls.slice(before).filter(c => c.method === 'POST').length, 1)
    }
  }
})

test('invalid rate or output never triggers an upload, generation or untrusted download', async t => {
  const calls = transport(t, () =>
    Response.json({ id: 'a1', status: 'succeeded', output: 'https://example.org/image.jpg' }))
  await assert.rejects(operation('fal', false)({ action: 'price' }), /Rate unavailable/)
  await assert.rejects(operation('imagineart', true)({ action: 'price' }), /Rate unavailable/)
  await assert.rejects(operation('replicate', true)(status), /same request ID/)
  assert.deepEqual(calls.map(c => c.method), ['GET', 'GET', 'GET', 'GET', 'GET'])
})
