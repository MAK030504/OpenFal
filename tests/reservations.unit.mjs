import 'fake-indexeddb/auto'
import test from 'node:test'
import Dexie from 'dexie'
import assert from 'node:assert/strict'
import { db, createRecorder, reconcileSubmission } from '../web/src/console/store.js'
import { balance, checkBudget, resetAt, validAmount } from '../web/src/console/reservations.js'

const rule = { id: 'fal/Daily', provider: 'fal', period: 'Daily', reserve: 0.1, limit: 0.3, lock: true }
test('UTC resets and monetary comparisons include the exact last reservation', () => {
  const at = Date.UTC(2026,10,30,23,59)
  const rows = [
    { at, amount: 0.2, provider: 'fal' },
    { at, amount: 1, provider: 'replicate' },
    { at: at - 86400000, amount: 1, provider: 'fal' },
  ]
  assert.equal(balance(rule, rows, at).blocked, false)
  assert.throws(() => checkBudget([rule], rows, { provider: 'fal', at, quote: { total: 0.11 } }), /lock/)
  const locked = balance(rule, rows, at, 0.11)
  assert.equal(locked.used, 0.2)
  assert.equal(locked.reset, Date.UTC(2026,11,1))
  assert.equal(resetAt('Monthly', at), locked.reset)
  assert.equal(resetAt('Weekly', at), Date.UTC(2026,11,7))
  assert.equal(resetAt('Monthly', Date.UTC(2028,1,1)), Date.UTC(2028,2,1))
  assert.equal(balance(rule, rows, locked.reset).used, 0)
  assert.equal(validAmount(0.000001), true)
  assert.equal(validAmount(0.0000011), false)
})

test('simultaneous model submissions share one reserve transaction, even across log deletion', async t => {
  t.after(() => db.delete())
  await db.policies.add(rule)
  const calls = []
  const client = { inference: async body => {
    calls.push(body)
    return { request_id: 'receipt-' + calls.length }
  } }
  const submit = prompt => createRecorder(client).inference({
    action: 'submit', endpoint: 'studio/model', input: { prompt },
  })
  const attempts = await Promise.allSettled(['one','two','three','four','five'].map(submit))
  assert.equal(attempts.filter(r => r.status === 'fulfilled').length, 3)
  assert.equal(calls.length, 3)
  const ledger = () => db.reservations.toArray()
  assert.equal(balance(rule, await ledger()).used, 0.3)
  assert.deepEqual(Object.keys((await ledger())[0]).sort(), ['amount', 'at', 'id', 'provider'])
  await db.runs.clear()
  await assert.rejects(submit('retry'), /lock/)
  assert.equal(calls.length, 3)
  const start = balance(rule, []).start
  await db.policies.update(rule.id, { released: start })
  await submit('unlocked')
  assert.equal(calls.length, 4)
  await db.policies.update(rule.id, { released: null })
  await assert.rejects(submit('re-armed'), /lock/)
  await db.policies.put({ ...rule, limit: 0.5 })
  client.inference = () => { throw Error('Lost reply') }
  await assert.rejects(submit('uncertain'), /provider/)
  const row = await db.runs.where('state').equals('unconfirmed').first()
  assert.equal(balance(rule, await ledger()).used, 0.5)
  await reconcileSubmission(row.id, '')
  assert.equal(balance(rule, await ledger()).used, 0.4)
})

test('changed rules must be reviewed again, including a lock added during confirmation', async t => {
  t.after(() => { delete globalThis.confirm; return db.delete() })
  await db.open()
  await db.policies.add({ ...rule, limit: 0.1, lock: false })
  let calls = 0, change
  const client = createRecorder({ inference() { calls++; return { request_id: 'id-' + calls } } })
  const submit = prompt => client.inference({ action: 'submit', endpoint: 'studio/model', input: { prompt } })
  globalThis.confirm = () => {
    change = db.policies.put({ ...rule, limit: 0.01 })
    return true
  }
  await assert.rejects(submit('locked'), /lock/)
  await change
  assert.equal(calls, 0)
  assert.equal(await db.reservations.count(), 0)
  await db.policies.put({ ...rule, limit: 0.1, lock: false })
  let warnings = 0
  globalThis.confirm = () => { warnings++; return true }
  await submit('first')
  await submit('second')
  assert.equal(warnings, 1)
  assert.equal(calls, 2)
})

test('upgrading an existing console preserves active amounts without copying the prompts', async t => {
  const previous = new Dexie(db.name)
  previous.version(2).stores({ runs: 'id,at,provider,state', policies: 'id' })
  await previous.runs.bulkAdd([
    { id: 'prior', at: Date.now(), provider: 'fal', estimate: 0.2, billable: true, input: { prompt: 'private' } },
    { id: 'past', at: 0, provider: 'fal', estimate: 1, billable: true },
    { id: 'local', at: Date.now(), provider: 'browser', estimate: 1, billable: false },
  ])
  previous.close()
  t.after(() => db.delete())
  await db.open()
  const rows = await db.reservations.toArray()
  assert.equal(rows.length, 1)
  assert.equal(rows[0].amount, 0.2)
  assert.doesNotMatch(JSON.stringify(rows), /private/)
})
