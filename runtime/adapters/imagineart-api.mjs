// Server only. @imagineartofficial/sdk 0.1.0, Apache-2.0, see LICENSE-imagine-js.txt.
import { setTimeout as wait } from 'node:timers/promises'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'
import { quote } from '../imagineart-rates.mjs'
import { readImage } from '../transport.mjs'

export async function imagineClient(key) {
  if (!key) throw new Problem(401, 'Open Start with provider and enter your ImagineArt key there.')
  const { Imagine } = await import('@imagineartofficial/sdk')
  // Each price confirmation covers one submission. Never replay a paid POST.
  return new Imagine({ apiKey: key, maxRetries: 0, baseURL: 'https://api.imagine.art/v1' })
}

const id = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const modelId = z.string().regex(/^[a-zA-Z0-9_.-]{1,180}$/)
const amount = z.number().finite().nonnegative()
const cursor = z.string().min(1).max(4096).optional()
const actions = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('submit'), model: modelId, type: z.enum(['image', 'video']),
    input: z.record(z.string(), z.unknown()), elements: z.array(id).max(20).optional(),
    confirmed: z.literal(true), credits: amount, usd: amount,
    measures: z.record(z.string(), amount).default({}),
  }),
  z.strictObject({ action: z.literal('status'), id }),
  z.strictObject({ action: z.literal('history'), cursor }),
  z.strictObject({ action: z.literal('elements'), cursor }),
])
const output = z.strictObject({ id, kind: z.enum(['images', 'videos']), index: z.number().int().nonnegative() })

class Problem extends Error {
  constructor(status, message, details = {}) {
    super(message)
    this.status = status
    this.details = details
  }
}

function disabled(model) {
  const next = modelId.safeParse(model?.replaced_by)
  return new Problem(410, 'This model is disabled. ' + (next.success ? 'Choose ' + next.data + '.' : 'Choose another model.'),
    next.success ? { replaced_by: next.data } : {})
}

// Return only actionable instructions. SDK errors can contain private request data.
function imagineProblem(error, { sent, action, model } = {}) {
  if (error instanceof Problem) return error
  const { status, code, retryAfterMs } = error
  if (status === 410) return disabled(model)
  if (status === 429) {
    const seconds = Math.max(1, Math.ceil((retryAfterMs ?? 5000) / 1000))
    return new Problem(429, 'ImagineArt is busy. Wait ' + seconds + ' seconds before trying again.', { retryAfter: seconds })
  }
  const messages = {
    400: 'Check this model’s settings, references and any element names.',
    401: 'Your ImagineArt key is invalid, disabled or expired. Restart with a valid key.',
    402: Number(code) === 1210
      ? 'Your organization’s spending limit has been reached. Ask an administrator to raise it.'
      : 'Your balance is too low. Add ImagineArt credits before trying again.',
    403: action === 'elements' ? 'Use a live key from your organization to access elements.'
      : 'Ask an administrator to allow this model, computer or network for your key.',
    404: 'Check the ID and use a key from the same organization.',
    422: 'Change your prompt, references or combination of settings. This request was refused without a charge.',
  }
  if (Object.hasOwn(messages, status)) return new Problem(status, messages[status])
  if (sent) return new Problem(502, 'The submission could not be confirmed. Check ImagineArt history and billing before sending again.')
  if (action === 'upload') return new Problem(502, 'The upload was interrupted. Check your file and connection, then try again.')
  if (action === 'status' || action === 'result')
    return new Problem(502, 'Could not retrieve the result. Check this same request ID again. The job may still finish.')
  return new Problem(502, 'Could not reach ImagineArt. Check your connection and try again.')
}

export async function findImagineModel(client, model, signal) {
  // Per-key catalogue, never reused across sessions or for status recovery.
  const seen = new Set()
  let cursor
  do {
    seen.add(cursor)
    const page = await client.models.list({ cursor, limit: 100 }, { signal })
    const row = page.data.find(entry => entry.id === model)
    if (row) return row
    cursor = page.pagination?.next_cursor
    if (cursor && seen.has(cursor)) throw new Problem(502, 'The model list could not be refreshed. Try again.')
  } while (cursor)
}

function https(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value) || !URL.canParse(value)) return false
  const url = new URL(value)
  return !url.username && !url.password
}
const between = (value, min, max) => value >= (min ?? -Infinity) && value <= (max ?? Infinity)

function validField(field, value) {
  const url = item => https(item) && item.length <= (field.max_length ?? 2048)
  switch (field.kind) {
    case 'int': return Number.isSafeInteger(value) && between(value, field.min, field.max)
    case 'bool': return typeof value === 'boolean'
    case 'enum': return typeof value === 'string' && field.values?.includes(value)
    case 'string': return typeof value === 'string' && value.trim() && between([...value].length, field.min_length, field.max_length)
    case 'url': return url(value)
    case 'url_list': return Array.isArray(value) && between(value.length, field.min_items, field.max_items) && value.every(url)
    case 'draft': return id.safeParse(value).success
    default: return false
  }
}

async function checkPrice(client, model, request, signal) {
  const { input, elements = [], measures } = request
  if (!model || model.deprecated_at && Date.parse(model.deprecated_at) <= Date.now()) throw disabled(model)
  if (model.type !== request.type || Object.keys(input).some(name => !model.inputs.some(field => field.name === name)))
    throw new Problem(400, 'The model or its settings changed. Refresh the model list.')
  if (elements.length && (!model.supports_elements || new Set(elements).size !== elements.length))
    throw new Problem(400, 'Choose distinct elements on a model that supports references.')
  for (const field of model.inputs) {
    const value = input[field.name]
    const slots = ['image_urls', 'reference_image_urls'].includes(field.name) ? elements.length : 0
    if (value === undefined && (!field.required || slots)) continue
    if (!validField(field, value) || (slots && slots + value.length > (field.max_items ?? Infinity)))
      throw new Problem(400, 'Review the value for ' + field.name.replaceAll('_', ' ') + '.')
    if (field.measure && !(measures[field.name] > 0))
      throw new Problem(400, 'Confirm the duration of your reference to check the price.')
    if (field.kind === 'draft') {
      const draft = await client.generations.get(value, { signal })
      if (draft.id !== value || draft.status !== 'completed' ||
        (draft.model && field.from?.models && !field.from.models.includes(draft.model)) ||
        (draft.input && Object.entries(field.from?.input ?? {}).some(([k, v]) => draft.input[k] !== v)) ||
        (draft.input?.duration != null && Number(draft.input.duration) !== measures[field.name]))
        throw new Problem(400, 'Check the finished draft’s ID, model, resolution and length.')
    }
  }
  const [costs, rate] = await Promise.all([client.models.cost({ signal }), client.request('GET', '/cost/rate', { signal })])
  let price
  try {
    price = quote({ costs, usdPerCredit: rate.usd_per_credit, models: [model] }, model, input, measures)
  } catch {
    throw new Problem(409, 'Could not confirm the price. Refresh the rates and check your settings.')
  }
  if (request.credits !== price.credits || request.usd !== price.usd)
    throw new Problem(409, 'The price changed. Refresh the rates and confirm the new total.')
}

const statuses = ['pending', 'processing', 'completed', 'failed']
function receipt(job, expected) {
  if (!id.safeParse(job?.id).success || (expected && job.id !== expected) || !statuses.includes(job.status))
    throw Error('Invalid receipt')
  const media = list => (list || []).map(({ url }) => {
    if (!https(url)) throw new Problem(502, 'Check this generation again for a working file link.')
    return { url }
  })
  return {
    id: job.id, model: job.model, type: job.type, status: job.status, credits: job.credits,
    images: media(job.images), videos: media(job.videos),
    ...(job.input && { input: { duration: job.input.duration, resolution: job.input.resolution } }),
    ...(job.status === 'failed' && { message: 'Generation failed. ImagineArt refunds failed generations. Try different settings.' }),
  }
}

async function submit(client, request, signal) {
  const model = await findImagineModel(client, request.model, signal)
  await checkPrice(client, model, request, signal)
  const params = { model: model.id, input: request.input }
  if (request.elements?.length) params.elements = request.elements
  signal.throwIfAborted()
  try {
    return receipt(await client[request.type].generate(params, { wait: false, signal }))
  } catch (error) {
    const problem = imagineProblem(error, { sent: true, model })
    if (!error.status || error.status < 400 || error.status >= 500) problem.uncertain = true
    throw problem
  }
}

// Published text-to-image steps use the same price guard as the interactive form.
export async function workflowImage(key, { node, input, approval, signal, progress }) {
  const request = actions.safeParse({
    action: 'submit', type: 'image', model: node.model, input: { prompt: input },
    confirmed: !!approval && approval.model === node.model, credits: approval?.credits, usd: approval?.usd,
  })
  if (!request.success) throw new Problem(400, 'Choose a model and confirm its ImagineArt price for this step.')
  let accepted
  try {
    const client = await imagineClient(key)
    accepted = await submit(client, request.data, signal)
    progress('ImagineArt request ' + accepted.id)
    const deadline = Date.now() + 600000
    while (Date.now() < deadline) {
      try {
        const job = await client.generations.wait(accepted.id, { signal, timeoutMs: deadline - Date.now() })
        return await readImage(receipt(job, accepted.id).images[0].url)
      } catch (error) {
        if (error.result?.status === 'failed') throw new Problem(422, 'Generation failed. ImagineArt refunds failed generations.')
        if (error.status !== 429) throw error
        const delay = Math.max(3000, error.retryAfterMs ?? 5000)
        if (Date.now() + delay >= deadline) break
        await wait(delay, undefined, { signal })
      }
    }
    throw new Problem(504, 'Checks stopped after ten minutes.')
  } catch (error) {
    const problem = imagineProblem(error, { action: accepted ? 'status' : 'submit' })
    if (accepted && problem.status !== 422)
      throw Error(problem.message + ' Check ImagineArt request ' + accepted.id + ' before trying again.')
    throw problem
  }
}

// The SDK's default wait stops when a file leaves "pending". The API also
// returns "processing" or HTTP 500 while preparing it, so wait for "finished".
export async function uploadImagineFile(client, bytes, contentType, signal) {
  const upload = await client.files.upload(bytes, { contentType, wait: false, signal })
  const until = AbortSignal.timeout(60000)
  const checking = signal ? AbortSignal.any([until, signal]) : until
  try {
    while (!checking.aborted) {
      await wait(2000, undefined, { signal: checking })
      const file = await client.files.status(upload.id, { signal: checking }).catch(error => {
        if (error.status !== 500) throw error
      })
      if (!file) continue
      if (file.id !== upload.id || file.status === 'error')
        throw new Problem(422, 'ImagineArt could not process this file. Check the format or choose another file.')
      if (file.status === 'finished') return { id: file.id, url: file.url, metadata: file.metadata }
    }
  } catch (error) {
    if (!until.aborted) throw error
  }
  throw new Problem(504, 'The upload is still processing after a minute. Check your uploads before trying again.')
}

async function upload(client, req, signal) {
  const type = req.headers['content-type']?.split(';')[0].trim()
  const length = Number(req.headers['content-length'])
  if (!/^(audio|image|video)\/[a-z0-9.+-]+$/i.test(type) || !Number.isSafeInteger(length) || length <= 0 || length > 100 * 1024 * 1024)
    throw new Problem(400, 'Choose an image, video or audio file up to 100 MB.')
  const bytes = Buffer.allocUnsafe(length)
  let offset = 0
  for await (const chunk of req) {
    bytes.set(chunk, offset)
    offset += chunk.length
  }
  if (offset !== length) throw new Problem(400, 'The file was cut short. Upload it again.')
  return uploadImagineFile(client, bytes, type, signal)
}

async function result(client, request, res, signal) {
  const { id, kind, index } = request
  const job = receipt(await client.generations.get(id, { signal }), id)
  if (job.status !== 'completed' || !job[kind][index]) throw new Problem(409, job.message || 'Check this generation for available files.')
  // Never accept a URL from the browser, forward an API key, or follow a redirect.
  const url = new URL(job[kind][index].url)
  if (url.port || !/(^|\.)(imagine\.art|imagineart\.ai)$/.test(url.hostname))
    throw new Problem(403, 'Use the provider link to download this result from your own storage.')
  const download = AbortSignal.any([signal, AbortSignal.timeout(180000)])
  const file = await fetch(url, { redirect: 'error', signal: download })
  const type = file.headers.get('content-type')?.split(';')[0].toLowerCase()
  const allowed = kind === 'images' ? /^image\/(png|jpeg|webp|avif|gif)$/ : /^video\/(mp4|webm|quicktime)$/
  if (!file.ok || !file.body || !allowed.test(type)) {
    await file.body?.cancel()
    throw new Problem(502, 'Use the provider link or check this generation for a fresh file.')
  }
  res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
  await pipeline(file.body, res, { signal: download })
}

export async function serveImagineArt({ key, req, res, signal, read, reply }) {
  let action
  try {
    const client = await imagineClient(key)
    if (req.url === '/imagineart/upload') {
      action = 'upload'
      return reply(200, await upload(client, req, signal))
    }
    const parsed = (req.url === '/imagineart/result' ? output : actions).safeParse(await read())
    if (!parsed.success) throw new Problem(400, 'Check the model, request ID, settings and price confirmation.')
    const request = parsed.data
    action = request.action ?? 'result'
    if (action === 'result') return await result(client, request, res, signal)
    if (action === 'status') return reply(200, receipt(await client.generations.get(request.id, { signal }), request.id))
    if (action === 'history') {
      const { data, pagination } = await client.generations.list({ cursor: request.cursor }, { signal })
      return reply(200, { data: data.map(({ id, status, model, type, credits, created_at }) =>
        ({ id, status, model, type, credits, created_at })), pagination })
    }
    if (action === 'elements') {
      const { data, pagination } = await client.requestPage('/elements', { cursor: request.cursor }, { signal })
      return reply(200, { data: data.map(({ id, type, name, handle, description, image_urls, voice_url }) =>
        ({ id, type, name, handle, description, image_urls, voice_url })), pagination })
    }

    return reply(202, await submit(client, request, signal))
  } catch (error) {
    if (res.headersSent || signal.aborted) return res.destroy()
    const problem = imagineProblem(error, { action })
    if (problem.details.retryAfter) res.setHeader('Retry-After', problem.details.retryAfter)
    return reply(problem.status, {
      error: problem.message, ...problem.details,
      ...(!problem.uncertain && action !== 'status' && action !== 'result' && { notSubmitted: true }),
    })
  }
}
