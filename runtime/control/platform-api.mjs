import createClient from 'openapi-fetch'
import Ajv from 'ajv/dist/2020.js'
import formats from 'ajv-formats'
import { pipeline } from 'node:stream/promises'
import operations from './platform-api.json' with { type: 'json' }

const api = 'https://api.fal.ai/v1'
const validators = new Map()
const ajv = formats(new Ajv({ allowUnionTypes: true, ownProperties: true }))
const upload = {
  type: 'object', additionalProperties: false, required: ['name', 'base64'],
  properties: {
    name: { type: 'string', minLength: 1, maxLength: 255, pattern: '^[^/\\\\\\r\\n]+$' },
    base64: { type: 'string', minLength: 1, maxLength: 15379116, pattern: '^[A-Za-z0-9+/]+={0,2}$' },
  },
}

function validate(op, input) {
  if (!validators.has(op.id)) {
    const params = {
      type: 'object', additionalProperties: false,
      required: op.params.filter(p => p.required).map(p => p.name),
      properties: Object.fromEntries(op.params.map(p => [p.name, p.schema])),
    }
    const properties = { operation: { const: op.id }, params, confirm: { type: 'boolean' } }
    if (op.body) properties.body = op.input === 'multipart/form-data' ? upload : op.body
    const required = ['operation', 'params']
    if (op.required || op.id === 'estimatePricing') required.push('body')
    validators.set(op.id, ajv.compile({ type: 'object', required, properties, additionalProperties: false }))
  }
  const check = validators.get(op.id)
  if (!check(input)) throw Error(ajv.errorsText(check.errors, { dataVar: 'Request' }))
}

const hints = {
  401: 'Check the runner’s FAL_KEY and restart it.',
  403: 'Check the permissions shown for this operation.',
  404: 'Check the resource ID and account.',
  409: 'Refresh the resource before making another change.',
  429: 'Wait before trying again.',
}
export function platformClient({ key, transport = fetch } = {}) {
  const client = createClient({ baseUrl: api, redirect: 'error', fetch: transport })
  return async (input, signal) => {
    const op = operations.find(o => o.id === input?.operation)
    if (!op) throw Error('Choose a listed platform operation.')
    if (op.auth && !key) throw Error('Set FAL_KEY on the runner and restart it.')
    validate(op, input)
    if (op.method !== 'GET' && input.confirm !== true) throw Error('Confirm the hosted request first.')
    const params = { path: {}, query: {}, header: {} }
    for (const { name, place } of op.params) {
      const value = input.params[name]
      if (value == null) continue
      if (name === 'url' && op.path.startsWith('/storage/files/') && /[?#]/.test(value))
        throw Error('Use the original file URL from the upload, without extra parameters or a fragment.')
      if (place === 'path') {
        const segments = op.path.startsWith('/serverless/files/') ? value.split('/') : [value]
        if (segments.some(s => !s.trim() || s === '.' || s === '..' || /[%/\\\\?#]/.test(s)))
          throw Error('Use a relative resource name without traversal or URL escapes.')
      }
      if (place === 'header' && !/^[\x21-\x7e]{1,255}$/.test(value)) throw Error('Invalid idempotency key.')
      params[place][name] = value
    }
    let body = input.body
    if (op.input === 'multipart/form-data') {
      const bytes = Buffer.from(body.base64, 'base64')
      if (!bytes.length || bytes.length > 11 * 1024 ** 2 || bytes.toString('base64') !== body.base64)
        throw Error('Choose a nonempty file up to 11 MiB.')
      const form = new FormData()
      form.set('file_upload', new Blob([bytes]), body.name)
      body = form
    }
    const timeout = AbortSignal.timeout(op.type === 'text/event-stream' ? 600000 : 90000)
    let response
    try {
      const result = await client.request(op.method, op.path, {
        params, body, parseAs: 'stream', signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
        headers: op.auth ? { Authorization: 'Key ' + key } : {},
      })
      response = result.response
    } catch {
      throw Error('Connection interrupted. Check the hosted resource before retrying. Nothing was resent.')
    }
    if (op.id === 'createApiKey' && response.status === 403)
      return Response.json({ error: 'Use the provider dashboard to create a key. An API key cannot issue another key.' }, { status: 403 })
    if (!response.ok) {
      const wait = response.headers.get('retry-after')
      const hint = hints[response.status] || (response.status >= 500
        ? 'Check the hosted resource before retrying.' : 'Check the request fields and IDs.')
      return Response.json({ error: 'HTTP ' + response.status + '. ' + hint +
        (wait && /^\d+$/.test(wait) ? ' Retry after ' + wait + ' seconds.' : '') }, { status: response.status })
    }
    return new Response(response.body, {
      status: response.status, headers: { 'Content-Type': op.type || 'application/json' },
    })
  }
}

// Keep logs and downloads streaming. Never forward cookies, redirects or arbitrary upstream headers.
export async function servePlatform(client, input, res) {
  const controller = new AbortController()
  res.once('close', () => controller.abort())
  const result = await client(input, controller.signal)
  res.writeHead(result.status, {
    'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
    'Content-Type': result.headers.get('content-type'),
  })
  if (!result.body) return res.end()
  try {
    await pipeline(result.body, res)
  } catch {
    res.destroy()
  }
}
