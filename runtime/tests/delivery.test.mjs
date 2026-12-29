import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { deliverWithRetries, receiptPolicy } from '../control/hooks/delivery.mjs'

test('transient delivery backs off twice, ignores permanent failures and stops on close', async () => {
  const run = async (codes, enabled = true, close = false) => {
    const waits = [], controller = new AbortController()
    const send = () => {
      const status = codes.shift()
      return { status, outcome: status === 204 ? 'delivered' : 'failed' }
    }
    const result = await deliverWithRetries(send, enabled, controller.signal, delay => {
      waits.push(delay)
      if (close) controller.abort()
    })
    return [result.status, waits]
  }
  assert.deepEqual(await run([503, null, 204]), [204, [1000, 3000]])
  assert.deepEqual(await run([408, 429, 500, 204]), [500, [1000, 3000]])
  assert.deepEqual(await run([503, 204], false), [503, []])
  assert.deepEqual(await run([403, 204]), [403, []])
  assert.deepEqual(await run([503, 204]), [204, [1000]])
  await assert.rejects(run([503, 204], true, true), { name: 'AbortError' })
})

test('expiry keeps receipts for deduplication, isolates accounts and scopes retry consent to destination', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  db.exec(`CREATE TABLE events(idx INTEGER);
    INSERT INTO events VALUES (1),(2),(3);
    CREATE TABLE hook_inbox(idx INTEGER PRIMARY KEY, account TEXT, payload TEXT);
    INSERT INTO hook_inbox VALUES (1,'alice','private'),(2,'bob','other')`)
  const alice = receiptPolicy(db, 'alice', 'first')
  const bob = receiptPolicy(db, 'bob', 'first')
  alice.save(1, true, ['hosted-completed'])
  assert.equal(bob.selection(), undefined)
  assert.deepEqual(alice.selection(), ['hosted-completed'])
  assert.equal(alice.preferences().retries, true)
  assert.equal(receiptPolicy(db, 'alice', 'second').preferences().retries, false)
  assert.equal(bob.preferences().retries, false)
  assert.deepEqual(alice.recent().map(e => e.idx), [3, 1])
  assert.deepEqual(bob.recent().map(e => e.idx), [3, 2])
  assert.deepEqual(receiptPolicy(db).recent().map(e => e.idx), [3])
  assert.throws(() => bob.check(1), /unavailable/)
  assert.doesNotThrow(() => alice.check(1))
  alice.retain({ idx: 1, at: 100 }, alice.preferences().days)
  alice.purge(86400099)
  const saved = db.prepare('SELECT payload FROM hook_inbox ORDER BY idx')
  assert.equal(saved.get().payload, 'private')
  alice.purge(86400100)
  assert.deepEqual(saved.all().map(e => e.payload), [null, 'other'])
  assert.throws(() => bob.check(1), /unavailable/)
})
