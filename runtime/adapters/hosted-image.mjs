import { z } from 'zod'
import { readImage } from '../transport.mjs'
import { prepareFiles } from '../control/attachments.mjs'
import { createQueue } from './fal-queue.mjs'

import { models, checkRoute, replicateClient } from './image-routes.mjs'
import { imagineClient, uploadImagineFile } from './imagineart-api.mjs'

const secret = { fal: 'FAL_KEY', replicate: 'REPLICATE_API_TOKEN', imagineart: 'IMAGINEART_API_KEY' }
const requestId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const base = z.object({ provider: z.enum(Object.keys(models)), edit: z.boolean() })
const check = base.extend({ requestId })
const schema = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('catalog') }).strict(),
  base.extend({ action: z.literal('price'), promptLength: z.number().int().positive().max(2000).optional() }).strict(),
  base.extend({
    action: z.literal('submit'), model: z.string().optional(), confirmed: z.literal(true), prompt: z.string().trim().min(1).max(2000),
    image: z.string().regex(/^data:image\/(png|jpeg|webp);base64,/).optional(),
  }).strict(),
  check.extend({ action: z.literal('status') }).strict(),
  check.extend({ action: z.literal('cancel') }).strict(),
])
const ambiguous = 'Check provider history and billing before sending again. No automatic resubmission.'
const errors = {
  400: 'Check the model settings.', 401: 'Check the key on the paired runner.',
  402: 'Check the provider credit balance.', 403: 'Check the model and account permissions.',
  404: 'Check the ID, provider and operation. The result may have expired.',
  422: 'Review the prompt and reference image.', 429: 'Wait for provider capacity.',
}
const pending = { state: 'running' }
const failed = { state: 'failed' }
const cancelled = { state: 'cancelled' }

async function fal(key, action, model, prompt, file, id) {
  if (action === 'price') {
    const url = new URL('https://api.fal.ai/v1/models/pricing')
    url.searchParams.set('endpoint_id', model)
    const response = await fetch(url, {
      headers: { Authorization: 'Key ' + key }, signal: AbortSignal.timeout(15000), redirect: 'error',
    })
    if (!response.ok) throw Object.assign(Error(), { status: response.status })
    const price = (await response.json()).prices.find(item => item.endpoint_id === model)
    if (!Number.isFinite(price?.unit_price) || price.unit_price < 0 || !price.unit || !price.currency) throw Error()
    return { rate: price.currency + ' ' + price.unit_price + ' per ' + price.unit }
  }
  const queue = await createQueue(key)
  if (action === 'submit') {
    const input = file ? { prompt, image_url: file } : { prompt, image_size: 'square_hd', num_images: 1 }
    const result = await queue.submit(model, { input })
    return { id: result.request_id }
  }
  const options = { requestId: id }
  if (action === 'cancel') {
    const receipt = await queue.cancel(model, options)
    return receipt.httpStatus === 200 ? cancelled : { state: 'cancel requested' }
  }
  const status = await queue.status(model, options)
  if (status.status === 'IN_QUEUE') return { state: 'queued', position: status.queue_position }
  if (status.status === 'IN_PROGRESS') return pending
  if (status.status !== 'COMPLETED') throw Error()
  const result = await queue.result(model, options)
  return { url: result.data.images[0].url, units: result.billableUnits }
}

async function replicate(key, action, model, prompt, file, id) {
  if (action === 'price') {
    // Published per-output prices, 2026-12-29, https://replicate.com/black-forest-labs/{flux-schnell,flux-kontext-pro}
    return { rate: model === models.replicate[0] ? 'USD 0.003 per image' : 'USD 0.04 per image', listed: true }
  }
  const client = await replicateClient(key)
  if (action === 'submit') {
    const input = file ? { prompt, input_image: file } : { prompt, num_outputs: 1 }
    const job = await client.predictions.create({ model, input })
    return { id: job.id }
  }
  let job = await client.predictions.get(id)
  if (action === 'cancel' && ['processing', 'starting'].includes(job.status)) {
    if (job.id !== id || job.model !== model) throw Error()
    job = await client.predictions.cancel(id)
  }
  if (job.id !== id || (job.model && job.model !== model)) throw Error()
  if (job.status === 'canceled') return cancelled
  if (job.status === 'failed') return failed
  if (job.status === 'succeeded') return { url: Array.isArray(job.output) ? job.output[0] : job.output }
  if (action === 'cancel') return { state: 'cancel requested' }
  if (job.status === 'starting' || job.status === 'processing') return pending
  throw Error()
}

async function imagineart(key, action, model, prompt, file, id) {
  const client = await imagineClient(key)
  if (action === 'price') {
    const entry = (await client.models.cost())['image/generate'][model]
    if (entry.formula || !Number.isFinite(entry.base) || entry.base < 0) throw Error()
    return { rate: entry.base + ' credits per image (base rate)' }
  }
  if (action === 'submit') {
    const input = { prompt }
    if (file) {
      const upload = await uploadImagineFile(client, file, file.type)
      input.image_urls = [upload.url]
    }
    const job = await client.image.generate({ model, input }, { wait: false })
    return { id: job.id }
  }
  const job = await client.generations.get(id)
  if (job.id !== id || (job.model && job.model !== model)) throw Error()
  if (job.status === 'failed') return failed
  if (job.status === 'pending' || job.status === 'processing') return pending
  if (job.status !== 'completed') throw Error()
  return { url: job.images[0].url, credits: job.credits }
}

const clients = { fal, replicate, imagineart }
export async function hostedImage(input, env) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw Error('Review the provider, prompt, request ID and charge confirmation.')
  const { action, provider, edit, prompt, image, requestId: id } = parsed.data
  if (action === 'submit' && edit !== !!image) throw Error('Select an image for editing or choose text only.')
  if (action === 'cancel' && provider === 'imagineart') throw Error('Only local checks can be stopped.')
  const key = env[secret[provider]]
  if (!key) throw Error('Set ' + secret[provider] + ' on the paired computer and reconnect.')
  const model = models[provider][Number(edit)]
  if (parsed.data.model !== undefined && parsed.data.model !== model)
    throw Error('This model has changed. Check the account and rate again before submitting.')
  const file = image && prepareFiles({ image_url: image }).image_url
  if (file?.size > 8 * 1024 * 1024) throw Error('Use a reference up to 8 MiB.')
  if (action === 'catalog' || action === 'price' || action === 'submit') {
    // A rejection here predates every upload and provider POST. Any transport
    // failure after this point must remain unconfirmed until reconciled.
    const route = await checkRoute(provider, edit, key, prompt?.length ?? parsed.data.promptLength)
      .catch(error => { throw Object.assign(error, { notSubmitted: true }) })
    if (action === 'catalog') return route
  }
  try {
    const result = await clients[provider](key, action, model, prompt, file, id)
    if (action === 'price') return { ...result, model }
    if (action === 'submit') return { request_id: requestId.parse(result.id), model }
    if (result.state) return result
    return {
      state: 'completed', image: await readImage(result.url),
      ...(Number.isFinite(result.units) && { units: result.units }),
      ...(Number.isFinite(result.credits) && { credits: result.credits }),
    }
  } catch (error) {
    const code = Number(error.response?.status || error.status)
    if (action === 'status' && code === 499) return cancelled
    if (action === 'status' && code === 422) return failed
    if (errors[code]) throw Error('HTTP ' + code + ' · ' + errors[code])
    if (action === 'submit') throw Error(ambiguous)
    if (action === 'price') throw Error('Rate unavailable. No image request was sent.')
    throw Error('Check the same request ID again. The provider may still be working.')
  }
}
