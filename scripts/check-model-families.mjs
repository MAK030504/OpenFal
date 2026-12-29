// Run at final verification. Reads the public catalog only. No submissions or credentials.
import { createRequire } from 'node:module'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import snapshot from '../web/public/model-index.json' with { type: 'json' }
import { falCatalog, falSchema } from '../web/src/models/fal.js'
import { controlSchema, mediaType } from '../web/src/models/field-controls.js'
import { fieldSpec } from '../web/src/models/schema.js'

// Reuse the runner's sliding-window limiter (MIT, runtime/control/LICENSE-p-queue.txt).
const { default: PQueue } = createRequire(new URL('../runtime/package.json', import.meta.url))('p-queue')

// Keep the baseline even when a snapshot refresh drops an entire family.
const categories = [
  '3d-to-3d', 'audio-to-audio', 'audio-to-text', 'audio-to-video', 'image-to-3d', 'image-to-image',
  'image-to-json', 'image-to-text', 'image-to-video', 'json', 'llm', 'speech-to-speech', 'speech-to-text',
  'text-to-3d', 'text-to-audio', 'text-to-image', 'text-to-json', 'text-to-speech', 'text-to-text',
  'text-to-video', 'training', 'unknown', 'video-to-audio', 'video-to-image', 'video-to-text',
  'video-to-video', 'vision', 'workflow', 'worlds',
]
const kinds = ['inference', 'training', 'unspecified']

class RateLimit extends Error {}

function publicSchemas(fetcher, interval, wait) {
  const queue = new PQueue({ concurrency: 1, interval, intervalCap: 1, strict: interval > 0 })
  return falSchema(async (url) => {
    const { origin, pathname, searchParams } = new URL(url)
    const id = searchParams.get('endpoint_id')
    if (origin !== 'https://api.fal.ai' || pathname !== '/v1/models' || !id ||
        searchParams.size !== 2 || searchParams.get('expand') !== 'openapi-3.0')
      throw Error('Expected a public model schema URL')
    const get = () => queue.add(() => fetcher(url, {
      method: 'GET', credentials: 'omit', redirect: 'error', signal: AbortSignal.timeout(30000),
    }))
    let response = await get()
    if (response.status === 429) {
      const retry = response.headers.get('Retry-After')
      const delay = /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - Date.now()
      await response.body?.cancel()
      if (delay > 300000) throw new RateLimit('Catalog rate limit. Retry later.')
      await wait(Number.isFinite(delay) ? Math.max(interval, delay) : 60000)
      response = await get()
    }
    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 429) throw new RateLimit('Catalog rate limit persisted. Retry later.')
      throw Error('Public catalog HTTP ' + response.status)
    }
    const data = await response.json()
    if (data.models?.find((m) => m.endpoint_id === id)?.metadata?.status !== 'active')
      throw Error('Missing or inactive endpoint')
    return { ok: true, json: async () => data }
  })
}

function inspect(model, item) {
  if (model.bundled) throw Error('Only bundled fields available')
  if ((model.category || 'unknown') !== item.category || (model.kind || 'unspecified') !== item.kind)
    throw Error('Live category or classification differs from the index')
  const fields = Object.entries(model.input.properties || {})
  if (!fields.length) throw Error('Missing input fields')
  let media = 0
  for (const [key, raw] of fields) {
    const spec = fieldSpec(raw)
    controlSchema(spec, key)
    if (mediaType(key, spec)) media++
  }
  const result = model.output && fieldSpec(model.output)
  if (!result?.type) throw Error('Missing result schema')
  return { id: item.id, category: item.category, kind: item.kind, inputs: fields.length, media, output: result.type }
}

export async function checkFamilies({
  rows = snapshot, fetcher = fetch, interval = 6500, wait = sleep, log = console.log,
} = {}) {
  const index = await falCatalog(async () => ({ ok: true, json: async () => rows })).index()
  const schemas = publicSchemas(fetcher, interval, wait)
  const samples = [], groups = [], attempted = new Set()
  for (const [field, baseline] of [['category', categories], ['kind', kinds]]) {
    const expected = new Set([...baseline, ...index.map((item) => item[field])])
    for (const family of expected) {
      if (samples.some((item) => item[field] === family)) continue
      const candidates = index.filter((item) => item[field] === family && !attempted.has(item.id))
      const errors = []
      for (const item of candidates.slice(0, 3)) {
        attempted.add(item.id)
        try {
          const sample = inspect(await schemas.load(item.id), item)
          samples.push(sample)
          log(JSON.stringify(sample))
          break
        } catch (error) {
          if (error instanceof RateLimit) throw error
          errors.push(item.id + ' (' + error.message + ')')
        }
      }
      groups.push({ field, family, errors })
    }
  }
  const missing = groups.filter(({ field, family }) => !samples.some((item) => item[field] === family))
  if (missing.length) throw Error('Missing model coverage\n' + missing.map(({ field, family, errors }) =>
    field + ' ' + family + ': ' + (errors.join(', ') || 'no untested indexed endpoint')).join('\n'))
  return samples
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const samples = await checkFamilies()
    console.log('Verified', new Set(samples.map((s) => s.category)).size, 'categories and',
      new Set(samples.map((s) => s.kind)).size, 'classifications via', samples.length, 'active schemas')
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
