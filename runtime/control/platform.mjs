import { releaseInput } from './release-check.mjs'
import { EventEmitter } from 'node:events'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'

const slug = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/)
const seed = z.number().int().min(0).max(2147483647)
const config = z
  .object({
    engine: z.enum(['landscape', 'comfyui']),
    model: z.string().max(512).default(''),
    prefix: z.string().max(500).default(''),
    seed: seed.default(42),
    size: z.enum(['square', 'wide', 'tall']).default('wide'),
  })
  .strict()
const params = z.object({ prompt: z.string().trim().min(1).max(1500), seed: seed.optional() }).strict()
export const inputSchema = z.toJSONSchema(params)
export function platform({ file = ':memory:', execute, installed, verifySample, notify, available = () => true }) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(file)
  const updates = new EventEmitter()
  const keys = new Map()
  const all = (q, ...a) => db.prepare(q).all(...a)
  const one = (q, ...a) => db.prepare(q).get(...a)
  const run = (q, ...a) => db.prepare(q).run(...a)
  db.exec(`
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS releases (name TEXT,rev INTEGER,created INTEGER,config TEXT,PRIMARY KEY(name,rev));
    CREATE TABLE IF NOT EXISTS release_samples (name TEXT,rev INTEGER,prompt TEXT,image TEXT,width INTEGER,height INTEGER,elapsed INTEGER,PRIMARY KEY(name,rev));
    CREATE TABLE IF NOT EXISTS apps (name TEXT PRIMARY KEY,rev INTEGER,paused INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY,name TEXT,rev INTEGER,submitted INTEGER,started INTEGER,finished INTEGER,status TEXT,body TEXT,image TEXT,error TEXT);
    CREATE TABLE IF NOT EXISTS events (idx INTEGER PRIMARY KEY,id TEXT,at INTEGER,kind TEXT,delivery TEXT);
    UPDATE jobs SET status='interrupted',error='Runner stopped during execution. Review before retrying.' WHERE status='running';
  `)
  let trial, active = false,
    closed = false,
    wake
  const detail = (name, rev) => one('SELECT * FROM releases WHERE name=? AND rev=?', name, rev)
  const event = (id, kind) => {
    const at = Date.now()
    const { lastInsertRowid: idx } = run(
      'INSERT INTO events(id,kind,at,delivery) VALUES (?,?,?,?)',
      id,
      kind,
      at,
      notify ? 'sending' : 'local',
    )
    if (id.length === 36) updates.emit('job:' + id)
    if (notify) deliver({ id, kind, at, idx })
  }
  async function deliver(entry) {
    let result = 'delivered'
    try {
      await notify(entry)
    } catch {
      result = 'failed'
    }
    if (!closed) run('UPDATE events SET delivery=? WHERE idx=?', result, entry.idx)
  }
  function schedule(delay = 0) {
    if (closed || active) return
    clearTimeout(wake)
    wake = setTimeout(() => void pump(), delay)
    wake.unref()
  }
  async function pump() {
    if (closed || active) return
    const job = one(
      "SELECT jobs.* FROM jobs JOIN apps USING(name) WHERE status='queued' AND paused=0 ORDER BY submitted,jobs.rowid LIMIT 1",
    )
    if (!job) return
    if (!available()) return schedule(500)
    active = true
    run("UPDATE jobs SET status='running', started=? WHERE id=?", Date.now(), job.id)
    event(job.id, 'running')
    try {
      const c = JSON.parse(detail(job.name, job.rev).config)
      const input = JSON.parse(job.body)
      const image = await execute(c.engine, releaseInput(c, input))
      if (closed) return
      run("UPDATE jobs SET status='completed',image=?,finished=? WHERE id=?", image, Date.now(), job.id)
      event(job.id, 'completed')
    } catch (e) {
      if (closed) return
      run("UPDATE jobs SET status='failed',error=?,finished=? WHERE id=?", e.message, Date.now(), job.id)
      event(job.id, 'failed')
    } finally {
      active = false
      schedule()
    }
  }
  async function check(c) {
    if (c.engine === 'comfyui' && (!c.model || !(await installed()).includes(c.model)))
      throw Error('Select a checkpoint currently installed in ComfyUI.')
  }
  async function preview(c, sample = 'A red boat on a quiet lake at sunrise', ticket = randomUUID()) {
    if (!verifySample) return
    const { prompt } = params.parse({ prompt: sample })
    const input = releaseInput(c, { prompt })
    if (active || !available()) throw Error('Wait for the current job to finish before testing this model.')
    trial = { id: z.uuid().parse(ticket), controller: new AbortController() }
    active = true
    const at = Date.now()
    try {
      const image = await execute(c.engine, input, trial.controller.signal)
      const size = await verifySample(image, input)
      if (trial.controller.signal.aborted || closed) throw Error('Check cancelled. No changes were made.')
      return { ...size, image, prompt, elapsed: Date.now() - at }
    } finally {
      trial = undefined
      active = false
      schedule()
    }
  }
  const actions = {
    async testModel({ model, prompt, ticket }) {
      if (!verifySample) throw Error('This runner cannot check installed models.')
      const c = config.parse({ engine: 'comfyui', model, size: 'square' })
      await check(c)
      return preview(c, prompt, ticket)
    },
    cancelCheck({ ticket }) {
      if (!trial || trial.id !== z.uuid().parse(ticket)) throw Error('This check has already ended.')
      trial.controller.abort(Error('Check cancelled. No changes were made.'))
      return { cancelled: true }
    },
    releaseSample({ name, rev }) {
      const row = one('SELECT * FROM release_samples WHERE name=? AND rev=?', slug.parse(name), z.number().int().positive().parse(rev))
      if (!row) throw Error('No sample was saved for this revision.')
      return row
    },
    summary() {
      return {
        apps: all('SELECT * FROM apps ORDER BY name'),
        releases: all('SELECT r.*,s.prompt AS sample,s.elapsed,s.width,s.height FROM releases r LEFT JOIN release_samples s USING(name,rev) ORDER BY created DESC').map((r) => ({
          ...r,
          config: JSON.parse(r.config),
        })),
        jobs: all(
          'SELECT id,name,rev,submitted,started,finished,status,error FROM jobs ORDER BY submitted DESC,rowid DESC LIMIT 200',
        ),
        events: all('SELECT * FROM events ORDER BY idx DESC LIMIT 100'),
        webhook: !!notify,
        keys: Array.from(keys.values(), (k) => ({ ...k })),
        inputSchema,
      }
    },
    async deploy({ name, config: raw, sample, ticket }) {
      slug.parse(name)
      const c = config.parse(raw)
      await check(c)
      const proof = await preview(c, sample, ticket)
      const rev = one('SELECT COALESCE(MAX(rev),0)+1 AS n FROM releases WHERE name=?', name).n
      db.exec('BEGIN IMMEDIATE')
      try {
        run('INSERT INTO releases VALUES(?,?,?,?)', name, rev, Date.now(), JSON.stringify(c))
        if (proof)
          run('INSERT INTO release_samples VALUES(?,?,?,?,?,?,?)', name, rev, proof.prompt, proof.image, proof.width, proof.height, proof.elapsed)
        run(
          'INSERT INTO apps(name,rev) VALUES(?,?) ON CONFLICT(name) DO UPDATE SET rev=excluded.rev',
          name,
          rev,
        )
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      event(name, 'deployed v' + rev)
      return { name, rev }
    },
    async activate({ name, rev, ticket }) {
      const target = detail(slug.parse(name), z.number().int().parse(rev))
      if (!target) throw Error('Unknown revision.')
      const c = JSON.parse(target.config)
      await check(c)
      await preview(c, one('SELECT prompt FROM release_samples WHERE name=? AND rev=?', name, rev)?.prompt, ticket)
      run('UPDATE apps SET rev=? WHERE name=?', rev, name)
      event(name, 'activated v' + rev)
      return { name, rev }
    },
    pause({ name, value }) {
      if (
        !run('UPDATE apps SET paused=? WHERE name=?', Number(z.boolean().parse(value)), slug.parse(name))
          .changes
      )
        throw Error('Unknown endpoint.')
      event(name, value ? 'paused' : 'resumed')
      schedule()
      return { paused: value }
    },
    submit({ name, input, rev }) {
      const app = one('SELECT * FROM apps WHERE name=?', slug.parse(name))
      if (!app || app.paused) throw Error('Endpoint missing or paused.')
      if (rev !== undefined && !detail(name, z.number().int().positive().parse(rev))) throw Error('Unknown revision.')
      if (one("SELECT COUNT(*) AS n FROM jobs WHERE status='queued'").n >= 32) throw Error('Queue full.')
      const id = randomUUID()
      run(
        "INSERT INTO jobs(id,name,rev,submitted,status,body) VALUES (?,?,?,?,'queued',?)",
        id,
        name,
        rev ?? app.rev,
        Date.now(),
        JSON.stringify(params.parse(input)),
      )
      event(id, 'queued')
      schedule()
      return { id, rev: rev ?? app.rev }
    },
    result({ id }) {
      const job = one('SELECT * FROM jobs WHERE id=?', z.uuid().parse(id))
      if (!job) throw Error('Unknown request.')
      return { ...job, body: JSON.parse(job.body) }
    },
    cancel({ id }) {
      if (
        !run(
          "UPDATE jobs SET status='cancelled',finished=? WHERE id=? AND status='queued'",
          Date.now(),
          z.uuid().parse(id),
        ).changes
      )
        throw Error('Only waiting jobs can be cancelled.')
      event(id, 'cancelled')
      return { id }
    },
    remove({ id }) {
      if (
        !run("DELETE FROM jobs WHERE id=? AND status NOT IN ('queued','running')", z.uuid().parse(id)).changes
      )
        throw Error('Finish or cancel the request first.')
      return { id }
    },
    issue({ name, label }) {
      if (!one('SELECT name FROM apps WHERE name=?', slug.parse(name))) throw Error('Unknown endpoint.')
      const secret = randomBytes(32).toString('base64url')
      keys.set(secret, {
        id: randomUUID(),
        name,
        label: z.string().trim().min(1).max(64).parse(label),
        created: Date.now(),
      })
      return { secret }
    },
    revoke({ id }) {
      for (const [secret, k] of keys)
        if (k.id === id) {
          keys.delete(secret)
          return { id }
        }
      throw Error('Key expired.')
    },
    replay({ idx }) {
      const e = one('SELECT id,kind,at,idx FROM events WHERE idx=?', z.number().int().parse(idx))
      if (!notify || !e) throw Error('No event or receiver configured.')
      return deliver(e).then(() => ({ idx }))
    },
  }
  schedule()
  return {
    watch(id, fn) {
      updates.on('job:' + id, fn)
      return () => updates.off('job:' + id, fn)
    },
    position(id){
      return all("SELECT id FROM jobs WHERE status='queued' ORDER BY submitted,rowid").findIndex(row=>row.id===id)
    },
    hasKey: (secret) => keys.has(secret),
    call(input, secret) {
      if (secret !== undefined) {
        const k = keys.get(secret)
        if (!k || !input || input.action !== 'submit' || input.rev !== undefined || k.name !== input.name)
          throw Error('Key is restricted to submitting to its endpoint.')
        k.lastUsed = Date.now()
      }
      if (!input || typeof input.action !== 'string' || !Object.hasOwn(actions, input.action)) throw Error('Unknown control action.')
      return actions[input.action](input)
    },
    get active() {
      return active
    },
    close() {
      closed = true
      trial?.controller.abort()
      clearTimeout(wake)
      db.close()
    },
  }
}
