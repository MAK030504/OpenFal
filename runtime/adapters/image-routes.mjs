// Fixed text and edit adapters. SDK notices in this folder and ../control/LICENSE-zod.txt.
import { z } from 'zod'

export const models = {
  fal: ['fal-ai/flux/schnell', 'fal-ai/flux-pro/kontext'],
  replicate: ['black-forest-labs/flux-schnell', 'black-forest-labs/flux-kontext-pro'],
  imagineart: ['imagineart-1.5', 'imagineart-2.0-edit'],
}
const references = { fal: 'image_url', replicate: 'input_image', imagineart: 'image_urls' }
const field = z.object({
  name: z.string(), kind: z.string(), required: z.boolean().optional(),
  min_length: z.number().nullish(), max_length: z.number().nullish(),
})
const imagineModel = z.object({ type: z.literal('image'), inputs: z.array(field) })

export async function imagineClient(key) {
  const { Imagine } = await import('@imagineartofficial/sdk')
  return new Imagine({ apiKey: key, maxRetries: 0, baseURL: 'https://api.imagine.art/v1' })
}

export async function replicateClient(key) {
  const { default: Replicate } = await import('replicate')
  // The SDK retries rejected fetches and 429s, including POSTs. Keep a single
  // attempt for each SDK call, including the separate file upload.
  const sent = new Map()
  return new Replicate({
    auth: key, fileEncodingStrategy: 'upload',
    async fetch(url, init) {
      if (url.origin !== 'https://api.replicate.com') throw Error()
      if (!sent.has(url.href))
        sent.set(url.href, fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(60000) }))
      return sent.get(url.href)
    },
  })
}

function inputLimits(schema, fields) {
  if (!schema?.properties || !fields.every(name => Object.hasOwn(schema.properties, name))) return null
  if (schema.required?.some(name => !fields.includes(name))) return null
  const { prompt, num_images, num_outputs } = schema.properties
  if (prompt?.type && prompt.type !== 'string') return null
  for (const name of ['num_images', 'num_outputs']) {
    if (!fields.includes(name)) continue
    const count = name === 'num_images' ? num_images : num_outputs
    if (count.minimum > 1 || count.maximum < 1) return null
  }
  return prompt
}

async function lookup(provider, key, model, fields) {
  if (provider === 'fal') {
    const url = new URL('https://api.fal.ai/v1/models')
    url.searchParams.set('endpoint_id', model)
    url.searchParams.set('expand', 'openapi-3.0')
    const response = await fetch(url, {
      headers: { Authorization: 'Key ' + key }, signal: AbortSignal.timeout(15000), redirect: 'error',
    })
    if (!response.ok) throw Object.assign(Error(), { status: response.status })
    const item = (await response.json()).models.find(item => item.endpoint_id === model)
    if (item?.metadata?.status !== 'active' || item.metadata.kind !== 'inference') return null
    const { paths, components, info } = item.openapi
    const post = paths['/' + model]?.post ?? paths['/' + info?.['x-fal-metadata']?.endpointId]?.post
    const input = post?.requestBody?.content?.['application/json']?.schema
    // Accept a local component reference only. Never fetch URLs from a schema.
    const ref = /^#\/components\/schemas\/([a-z0-9_.-]+)$/i.exec(input?.$ref)
    return inputLimits(ref ? components.schemas[ref[1]] : input, fields)
  }
  if (provider === 'replicate') {
    const client = await replicateClient(key)
    const entry = await client.models.get(...model.split('/'))
    if (entry.owner + '/' + entry.name !== model) return null
    const schema = entry.latest_version?.openapi_schema?.components?.schemas?.Input
    return inputLimits(schema, fields)
  }
  const client = await imagineClient(key)
  // This list belongs to the current key. Do not reuse another connection's result.
  const signal = AbortSignal.timeout(20000)
  const seen = new Set()
  let cursor
  do {
    seen.add(cursor)
    const { data, pagination } = await client.models.list({ cursor }, { signal })
    cursor = pagination?.has_more && pagination.next_cursor
    const entry = data.find(item => item.id === model)
    if (!entry) continue
    const { inputs } = imagineModel.parse(entry)
    if (!fields.every(name => inputs.some(input => input.name === name))) return null
    if (inputs.some(input => input.required && !fields.includes(input.name))) return null
    const prompt = inputs.find(input => input.name === 'prompt')
    if (prompt.kind !== 'string') return null
    const reference = inputs.find(input => input.name === 'image_urls')
    if (reference && fields.includes('image_urls') && (reference.min_length > 1 || (reference.max_length ?? 1) < 1))
      return null
    return { minLength: prompt.min_length, maxLength: prompt.max_length }
  } while (cursor && !seen.has(cursor))
}

// Check only on explicit inspection or a new request. A catalog change should
// never prevent checking an accepted ID, or contact a cloud from a local job.
export async function checkRoute(provider, edit, key, length, direct = false) {
  if (!Object.hasOwn(models, provider) || !key || typeof edit !== 'boolean')
    throw Error('Choose a connected image service.')
  const model = models[provider][Number(edit)]
  const fields = edit ? ['prompt', references[provider]] : ['prompt']
  if (!edit && !direct) {
    if (provider === 'fal') fields.push('image_size', 'num_images')
    if (provider === 'replicate') fields.push('num_outputs')
  }
  let limits
  try {
    limits = await lookup(provider, key, model, fields)
  } catch (error) {
    const code = Number(error.response?.status || error.status)
    const status = Number.isInteger(code) && code >= 400 && code < 600 ? 'HTTP ' + code + '. ' : ''
    throw Error(status + 'Could not check ' + model + '. Review the connection and key. No generation was sent.')
  }
  if (!limits)
    throw Error(model + ' or its inputs are unavailable for this key. Choose another model. No generation was sent.')
  const min = Math.max(limits.minLength || 1, 1)
  const max = Math.min(limits.maxLength ?? 2000, 2000)
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min)
    throw Error('Prompt limits have changed. Try another model.')
  if (length !== undefined && (length < min || length > max))
    throw Error('Use a prompt of ' + min + '–' + max + ' characters for ' + model + '.')
  return { provider, model, fields, min, max, cancel: provider !== 'imagineart' }
}
