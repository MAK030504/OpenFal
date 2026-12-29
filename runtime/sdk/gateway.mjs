import { randomBytes, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { snapshot, imageResult } from '../control/streams.mjs'

const issue = z.object({
  action: z.literal('issue'),
  endpoint: z.string().max(250).regex(/^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i),
  limit: z.number().int().min(1).max(100),
  cancel: z.boolean(),
  confirmed: z.boolean().optional(),
}).strict()
const validId = /^[a-z0-9_-]{1,128}$/i
const path = /^\/sdk\/jobs(?:\/([a-z0-9_-]{1,128})(?:\/(status|cancel))?)?$/i
const deny = 'This SDK token cannot access that request.'

// SDK grants are independent of pairing, team and submit-only keys. The runner
// binds both the endpoint and provider at issuance. Never proxy caller URLs.
export function sdkGateway({ control, inference, configured }) {
  const grants = new Map()
  function manage(body, port) {
    if (body.action === 'list') {
      return {
        port, grants: Array.from(grants.values()),
        apps: control.call({ action: 'summary' }).apps.filter(a => !a.paused).map(a => 'local/' + a.name),
      }
    }
    if (body.action === 'revoke') {
      for (const [key, grant] of grants) {
        if (body.id === grant.id) {
          grants.delete(key)
          return { id: grant.id }
        }
      }
      throw Error('Unknown SDK token.')
    }
    const { endpoint, limit, cancel, confirmed } = issue.parse(body)
    const local = endpoint.startsWith('local/')
    if (local && !manage({ action: 'list' }, port).apps.includes(endpoint))
      throw Error('Deploy or resume the endpoint first.')
    if (!local && (!configured().includes('fal') || !confirmed))
      throw Error('Set FAL_KEY on the runner and approve hosted usage before issuing a token.')
    if (grants.size >= 100) throw Error('Revoke an unused token before creating another.')
    const secret = randomBytes(32).toString('base64url')
    const grant = { id: randomUUID(), endpoint, local, limit, cancel, used: 0, requests: [] }
    grants.set(secret, grant)
    return { secret, id: grant.id }
  }

  async function handle({ secret, method, url, read, port, reply, res }) {
    const grant = grants.get(secret)
    const reject = (status, message) => reply(status, { error: message, message })
    if (!grant) return reject(401, 'Set OPENFAL_SDK_TOKEN to a current SDK token.')
    const match = path.exec(url.split('?')[0])
    if (!match) return reject(404, deny)
    const [, id, op] = match
    const { endpoint, local } = grant
    const name = endpoint.slice(6)
    const links = request_id => {
      const response_url = 'http://127.0.0.1:' + port + '/sdk/jobs/' + request_id
      return { request_id, response_url, status_url: response_url + '/status', cancel_url: response_url + '/cancel' }
    }
    if (!id && method === 'GET') return reply(200, grant)
    if (id && !grant.requests.includes(id)) return reject(403, deny)
    if (method !== (!id ? 'POST' : op === 'cancel' ? 'PUT' : 'GET')) return reject(405, 'Invalid method.')
    if (op === 'cancel' && !grant.cancel) return reject(403, 'Cancellation was not granted.')
    try {
      if (!id) {
        const body = await read()
        if (!grants.has(secret) || body?.endpoint !== endpoint) return reject(403, 'Check the granted endpoint.')
        if (!local && body.confirmed !== true) return reject(403, 'Confirm hosted charges before submitting.')
        if (!body.input || typeof body.input !== 'object' || Array.isArray(body.input))
          return reject(400, 'Provide JSON input.')
        if (grant.used >= grant.limit) return reject(403, 'SDK submission limit reached.')
        // Reserve before the provider call. An ambiguous response may have cost money.
        if (!local) grant.used++
        const result = local
          ? control.call({ action: 'submit', name, input: body.input })
          : await inference({ action: 'submit', endpoint, input: body.input, confirmed: true })
        if (local) grant.used++
        const requestId = local ? result.id : result.request_id
        if (typeof requestId !== 'string' || !validId.test(requestId))
          return reject(409, 'Missing request ID. Check provider history before retrying.')
        grant.requests.push(requestId)
        res.setHeader('x-fal-request-id', requestId)
        return reply(200, { ...links(requestId), status: result.status || 'IN_QUEUE' })
      }
      res.setHeader('x-fal-request-id', id)
      if (op === 'cancel') {
        if (local) control.call({ action: 'cancel', id })
        else await inference({ action: 'cancel', endpoint, requestId: id })
        return reply(202, { request_id: id, status: 'CANCELLATION_REQUESTED' })
      }
      const job = local ? control.call({ action: 'result', id }) : null
      if (job?.status === 'cancelled') return reject(410, 'Request cancelled.')
      if (['failed', 'interrupted'].includes(job?.status)) return reject(422, job.error)
      if (op === 'status') {
        const state = local ? snapshot(job, control, true) : await inference({ action: 'status', endpoint, requestId: id })
        const { status, logs = [], metrics, queue_position = 0 } = state
        return reply(status === 'COMPLETED' ? 200 : 202, { ...links(id), status, logs, metrics, queue_position })
      }
      if (local && job.status !== 'completed') return reject(409, 'Wait for completion.')
      const output = local ? imageResult(job) : (await inference({ action: 'result', endpoint, requestId: id })).data
      return reply(200, output)
    } catch (err) {
      // Do not forward provider diagnostics or retryable errors for submissions.
      if (!local) return reject(id ? 400 : 409, id
        ? 'Check the provider job and permissions using this request ID.'
        : 'Check provider history and billing before retrying. One submission was reserved.')
      return reject(400, err.message)
    }
  }
  return { manage, handle }
}
