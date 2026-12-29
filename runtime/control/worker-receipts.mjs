// Only the original worker knows whether a dropped response finished. Keep a
// short recovery copy plus a durable tombstone so the same ID never runs twice.
import { z } from 'zod'
const uuid = z.uuid()
const maxAge = 24 * 60 * 60 * 1000

export function workerReceipts(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS worker_receipts(id TEXT PRIMARY KEY,state TEXT,at INTEGER,image TEXT);
    UPDATE worker_receipts SET state='interrupted' WHERE state='running';
    CREATE TABLE IF NOT EXISTS recovery_checks(id TEXT PRIMARY KEY,state TEXT,checked INTEGER);
  `)
  const begin = db.prepare("INSERT OR IGNORE INTO worker_receipts VALUES (?,'running',?,NULL)")
  const finish = db.prepare('UPDATE worker_receipts SET state=?,at=?,image=? WHERE id=?')
  const lookup = db.prepare('SELECT id,state,image FROM worker_receipts WHERE id=?')
  const prune = db.prepare(`UPDATE worker_receipts SET image=NULL,state='expired' WHERE image IS NOT NULL AND
    (at < ? OR id NOT IN (SELECT id FROM worker_receipts WHERE image IS NOT NULL ORDER BY at DESC,rowid DESC LIMIT 32))`)
  prune.run(Date.now() - maxAge)
  const timer = setInterval(() => {
    if (db.isOpen) prune.run(Date.now() - maxAge)
    else clearInterval(timer)
  }, 60_000).unref()
  function receipt(id) {
    uuid.parse(id)
    prune.run(Date.now() - maxAge)
    return lookup.get(id) || { id, state: 'unknown' }
  }
  return {
    receipt,
    close: () => clearInterval(timer),
    async render(id, work) {
      if (id === undefined) return work() // Compatibility with coordinators predating dispatch IDs.
      uuid.parse(id)
      if (!begin.run(id, Date.now()).changes) {
        const row = receipt(id)
        if (row.state === 'completed') return row.image
        throw Error('This worker already saw the request. Check its receipt before continuing.')
      }
      let image
      try {
        image = await work()
      } catch (error) {
        if (db.isOpen) finish.run('failed', Date.now(), null, id)
        throw error
      }
      if (db.isOpen) {
        finish.run('completed', Date.now(), image, id)
        prune.run(Date.now() - maxAge)
      }
      return image
    },
  }
}

export function recoveryChecks(db, pool, event) {
  const pending = db.prepare(`SELECT j.id,j.worker FROM jobs j LEFT JOIN recovery_checks c ON j.id=c.id
    WHERE j.worker=? AND j.status IN ('interrupted','failed') AND (c.state IS NULL OR c.state='running' OR c.state='offline')
    ORDER BY COALESCE(c.checked,0), j.submitted DESC LIMIT 1`)
  const update = db.prepare(`INSERT INTO recovery_checks VALUES(?,?,?)
    ON CONFLICT(id) DO UPDATE SET state=excluded.state,checked=excluded.checked`)
  const recover = db.prepare(`UPDATE jobs SET status='completed',error=NULL,image=?,finished=?
    WHERE id=? AND worker=? AND status IN ('interrupted','failed')`)
  const seen = new Set()
  async function reconcile({ id, worker }) {
    if (seen.has(id)) return
    seen.add(id)
    try {
      const reply = await pool.receipt(worker, id)
      if (!db.isOpen) return
      if (reply.id !== id) throw Error('Worker returned a different request.')
      const state = z.enum(['completed', 'failed', 'running', 'interrupted', 'expired', 'unknown']).parse(reply.state)
      if (state === 'completed') {
        if (typeof reply.image !== 'string' || reply.image.length > 48 * 1024 * 1024 ||
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(reply.image))
          throw Error('The recovered result was not an image.')
        if (recover.run(reply.image, Date.now(), id, worker).changes) event(id, 'completed')
      }
      update.run(id, state, Date.now())
    } catch {
      if (db.isOpen) update.run(id, 'offline', Date.now())
    } finally {
      seen.delete(id)
    }
  }
  return {
    heartbeat(worker) {
      if (!db.isOpen) return
      const row = pending.get(worker)
      if (row) void reconcile(row)
    },
    async check(id) {
      const job = db.prepare("SELECT id,worker FROM jobs WHERE id=? AND status IN ('interrupted','failed')").get(uuid.parse(id))
      if (!job?.worker) throw Error('Refresh the queue to see the latest state.')
      await reconcile(job)
      return { id }
    },
  }
}
