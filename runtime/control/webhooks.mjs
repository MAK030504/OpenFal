import { createHash } from 'node:crypto'
import { deliverWithRetries, receiptPolicy } from './hooks/delivery.mjs'
import PQueue from 'p-queue'
import { Webhook } from 'standardwebhooks'
import { z } from 'zod'
import { readWebhookHeaders, verifyFalWebhook } from './hooks/fal-webhook.mjs'

const types = [
  'queued', 'running', 'completed', 'failed', 'cancelled',
  'deployed', 'activated', 'paused', 'resumed',
  'offline', 'reconnected', 'draining',
  'hosted-completed', 'hosted-failed',
]
const requestId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const receipt = z.object({
  request_id: requestId,
  gateway_request_id: requestId,
  status: z.enum(['OK', 'ERROR']),
})
const eventNumber = z.number().int().positive()

function destination(value, local = false) {
  const url = URL.parse(value)
  if (!url || url.username || url.password || url.hash ||
    (url.protocol !== 'https:' && !(local && url.protocol === 'http:' && url.hostname === '127.0.0.1')))
    throw Error('Check your webhook address. Use HTTPS without embedded credentials or a fragment.')
  return url
}

// Only configuration on the runner may opt in to sending hosted results to a callback.
export function falCallback(env) {
  if (!env.OPENFAL_CALLBACK) return {}
  if (!env.OPENFAL_HOOK_USER) throw Error('Set OPENFAL_HOOK_USER before using OPENFAL_CALLBACK.')
  return { webhookUrl: destination(env.OPENFAL_CALLBACK).href }
}

function sender(env, transport) {
  if (!env.OPENFAL_HOOK) return {}
  try {
    const url = destination(env.OPENFAL_HOOK, true)
    const secret = env.OPENFAL_HOOK_SECRET
    if (secret && !/^(?:whsec_)?[A-Za-z0-9+/]{32,}={0,2}$/.test(secret))
      throw Error('Check your signing secret.')
    const signer = secret && new Webhook(secret)
    return {
      signed: !!signer,
      host: url.host,
      receiver: createHash('sha256').update(url.href).digest('hex'),
      async notify(entry) {
        const body = JSON.stringify(entry)
        const id = 'openfal-' + entry.idx + '-' + entry.at
        const headers = { 'content-type': 'application/json', 'webhook-id': id, 'idempotency-key': id }
        if (signer) {
          const now = new Date()
          headers['webhook-timestamp'] = String(Math.floor(now.getTime() / 1000))
          headers['webhook-signature'] = signer.sign(id, now, body)
        }
        const response = await transport(url, {
          method: 'POST', headers, body, signal: AbortSignal.timeout(8000), redirect: 'manual',
        })
        await response.body?.cancel()
        return response.status
      },
    }
  } catch {
    return { problem: 'Check the receiver address and signing secret in Advanced, then restart the runner.' }
  }
}

export function webhooks(db, { env = {}, notify, transport = fetch } = {}) {
  const out = sender(env, transport)
  notify ??= out.notify
  const queue = new PQueue({ concurrency: 2 })
  let closed = false
  db.exec(`
    CREATE TABLE IF NOT EXISTS hook_settings (id INTEGER PRIMARY KEY, selection TEXT);
    CREATE TABLE IF NOT EXISTS hook_attempts (
      attempt INTEGER PRIMARY KEY, idx INTEGER, started INTEGER, duration INTEGER, status INTEGER, outcome TEXT
    );
    CREATE INDEX IF NOT EXISTS hook_attempts_by_event ON hook_attempts (idx,attempt);
    CREATE TABLE IF NOT EXISTS hook_inbox (
      account TEXT, request TEXT, gateway TEXT, idx INTEGER UNIQUE, payload TEXT, duplicates INTEGER DEFAULT 0,
      PRIMARY KEY (account, request)
    );
    UPDATE events SET delivery='interrupted' WHERE delivery='sending';
    UPDATE hook_attempts SET outcome='interrupted' WHERE outcome='sending';
  `)
  const get = (sql, ...values) => db.prepare(sql).get(...values)
  const run = (sql, ...values) => db.prepare(sql).run(...values)
  const saved = get('SELECT selection FROM hook_settings WHERE id=1')
  const account = env.OPENFAL_HOOK_USER
  const pending = new Set()
  const stop = new AbortController()
  const policy = receiptPolicy(db, account, out.receiver)
  // Legacy selections had no account binding. Keep local choices and require
  // explicit permission to forward hosted request IDs to each new receiver.
  let selection = policy.selection() ?? (saved ? JSON.parse(saved.selection) : types).filter(t => !t.startsWith('hosted-'))
  policy.purge()
  const timer = setInterval(() => policy.purge(), 60000).unref()

  async function deliver(entry, automatic = false) {
    const { idx } = entry
    if (pending.has(idx)) throw Error('This notification is already sending.')
    pending.add(idx)
    run("UPDATE events SET delivery='sending' WHERE idx=?", idx)
    try {
      const send = () => queue.add(async () => {
        const started = Date.now()
        const { lastInsertRowid: attempt } = run(
          "INSERT INTO hook_attempts(idx,started,outcome) VALUES(?,?,'sending')", idx, started,
        )
        let status = null, outcome
        try {
          const code = await notify(entry)
          if (Number.isInteger(code) && code >= 100 && code < 600) status = code
          outcome = status == null || (status >= 200 && status < 300) ? 'delivered' : 'failed'
        } catch (error) {
          outcome = error?.name === 'TimeoutError' ? 'timeout' : 'network error'
        }
        if (!closed) {
          run('UPDATE hook_attempts SET duration=?,status=?,outcome=? WHERE attempt=?',
            Date.now() - started, status, outcome, attempt)
        }
        return { idx, status, outcome }
      })
      const result = await deliverWithRetries(send, automatic && out.signed && policy.preferences().retries, stop.signal)
      if (!closed) run('UPDATE events SET delivery=? WHERE idx=?', result.outcome === 'delivered' ? 'delivered' : 'failed', idx)
      return result
    } finally {
      pending.delete(idx)
    }
  }

  function save(id, kind) {
    const at = Date.now()
    const delivery = !notify ? 'local' : selection.includes(kind.split(' ')[0]) ? 'sending' : 'filtered'
    const { lastInsertRowid: idx } = run(
      'INSERT INTO events(id,kind,at,delivery) VALUES (?,?,?,?)', id, kind, at, delivery,
    )
    return { id, kind, at, idx, delivery }
  }

  function dispatch({ delivery, ...entry }) {
    if (delivery === 'sending') void deliver(entry, true).catch(() => {
      if (!closed) run("UPDATE events SET delivery='failed' WHERE idx=?", entry.idx)
    })
  }

  function record(input, raw) {
    // Claim the original ID and append the event together, before any outgoing request.
    db.exec('BEGIN IMMEDIATE')
    let entry
    try {
      const { request_id: id, gateway_request_id: gateway } = input
      const duplicate = run(
        'UPDATE hook_inbox SET duplicates=duplicates+1 WHERE account=? AND request=?', account, id,
      ).changes
      if (!duplicate) {
        entry = save(id, input.status === 'OK' ? 'hosted-completed' : 'hosted-failed')
        run('INSERT INTO hook_inbox(account,request,gateway,idx,payload) VALUES(?,?,?,?,?)',
          account, id, gateway, entry.idx, raw)
        policy.retain(entry, policy.preferences().days)
      }
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
    if (entry) dispatch(entry)
  }

  async function receive(req, reply) {
    if (!account || req.method !== 'POST') return reply(404, { error: 'Receiver unavailable.' })
    try {
      if (req.headers['content-type']?.split(';')[0] !== 'application/json')
        return reply(415, { error: 'Expected JSON.' })
      const headers = readWebhookHeaders(new Headers(req.headers))
      if (headers.userId !== account || !requestId.safeParse(headers.requestId).success)
        return reply(401, { error: 'Verification failed.' })
      const chunks = []
      let bytes = 0
      for await (const chunk of req) {
        if ((bytes += chunk.length) > 2 * 1024 * 1024) return reply(413, { error: 'Result too large.' })
        chunks.push(chunk)
      }
      const rawBody = Buffer.concat(chunks)
      const result = await verifyFalWebhook({ headers, rawBody, fetchImpl: transport })
      if (!result.ok) return reply(result.reason.startsWith('jwks') ? 503 : 401, { error: 'Verification failed.' })
      const raw = rawBody.toString('utf8')
      let input
      try {
        input = receipt.parse(JSON.parse(raw))
      } catch {
        return reply(400, { error: 'Invalid receipt.' })
      }
      if (![input.request_id, input.gateway_request_id].includes(headers.requestId))
        return reply(400, { error: 'Mismatched receipt.' })
      record(input, raw)
      return reply(200, { received: true })
    } catch {
      return reply(503, { error: 'Could not store delivery. Retry later.' })
    }
  }

  const actions = {
    hooks({ before = Number.MAX_SAFE_INTEGER, query = '', delivery = '' }) {
      policy.purge()
      eventNumber.parse(before)
      z.string().max(128).parse(query)
      z.enum(['', 'delivered', 'failed', 'interrupted', 'local', 'filtered', 'sending']).parse(delivery)
      const events = db.prepare(`
        SELECT e.*, x.expires, i.gateway, i.duplicates, i.payload IS NOT NULL AS saved,
          (SELECT count(*) FROM hook_attempts a WHERE a.idx=e.idx) AS attempts
        FROM events e LEFT JOIN hook_inbox i ON e.idx=i.idx
        LEFT JOIN hook_expiry x ON e.idx=x.idx
        WHERE (i.idx IS NULL OR i.account=?) AND e.idx<? AND (?='' OR e.delivery=?) AND
          (instr(e.id,?) OR instr(e.kind,?) OR instr(i.gateway,?))
        ORDER BY e.idx DESC LIMIT 26
      `).all(account ?? null, before, delivery, delivery, query, query, query)
      let callback = false, problem = out.problem
      try { callback = !!falCallback(env).webhookUrl } catch (e) { problem = e.message }
      return {
        events: events.slice(0,25), more: events.length > 25, selection, types, problem,
        ...policy.preferences(),
        webhook: !!notify, host: out.host, signed: out.signed, receive: !!account, callback,
      }
    },
    selectHooks({ kinds, days = policy.preferences().days, retries = false }) {
      z.union([z.literal(0), z.literal(1), z.literal(7), z.literal(30)]).parse(days)
      z.boolean().parse(retries)
      if (retries && !out.signed) throw Error('Sign outgoing updates before turning on retries.')
      const chosen = [...new Set(z.array(z.enum(types)).max(types.length).parse(kinds))]
      policy.save(days, retries, chosen)
      selection = chosen
      return { selection }
    },
    hookDetail({ idx, metadataOnly = false }) {
      policy.check(eventNumber.parse(idx))
      policy.purge()
      const attempts = db.prepare('SELECT * FROM hook_attempts WHERE idx=? ORDER BY attempt DESC').all(idx)
      const inbox = !metadataOnly && get('SELECT payload FROM hook_inbox WHERE idx=?', idx)
      return { attempts, payload: inbox?.payload ? JSON.parse(inbox.payload) : null }
    },
    forgetHook({ idx }) {
      policy.check(eventNumber.parse(idx))
      run('UPDATE hook_inbox SET payload=NULL WHERE idx=?', eventNumber.parse(idx))
      return { idx }
    },
    replay({ idx }) {
      policy.check(eventNumber.parse(idx))
      const entry = get('SELECT id,kind,at,idx FROM events WHERE idx=?', eventNumber.parse(idx))
      if (!notify || !entry) throw Error('No event or receiver configured.')
      return deliver(entry)
    },
  }

  return {
    receive, actions, recent: policy.recent, enabled: !!notify,
    event: (id, kind) => dispatch(save(id, kind)),
    close() { closed = true; clearInterval(timer); stop.abort(); queue.clear() },
  }
}
