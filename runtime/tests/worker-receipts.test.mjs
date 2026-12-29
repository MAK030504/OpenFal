import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { workerReceipts, recoveryChecks } from '../control/worker-receipts.mjs'

const image = 'data:image/png;base64,c3RpbGw='
test('recover a dropped response on heartbeat without repeating the original dispatch', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const worker = workerReceipts(db)
  db.exec('CREATE TABLE jobs (id TEXT PRIMARY KEY,worker TEXT,submitted INTEGER,status TEXT,error TEXT,image TEXT,finished INTEGER)')
  const id = randomUUID()
  db.prepare("INSERT INTO jobs VALUES (?,'coast',1,'interrupted','Lost connection',NULL,NULL)").run(id)
  let calls = 0, responding = false
  const changes = []
  const recovery = recoveryChecks(db, {
    async receipt(name, requestId) {
      assert.equal(name, 'coast')
      assert.equal(requestId, id)
      if (!responding) throw Error('Offline')
      return worker.receipt(requestId)
    },
  }, (...args) => changes.push(args))
  const state = () => db.prepare('SELECT * FROM recovery_checks WHERE id=?').get(id).state
  await recovery.check(id)
  assert.equal(state(), 'offline')
  const hold = Promise.withResolvers()
  const render = () => worker.render(id, async () => { calls++; return hold.promise })
  const active = render()
  await assert.rejects(render(), /already/)
  responding = true
  recovery.heartbeat('coast')
  await new Promise(setImmediate)
  assert.equal(state(), 'running')
  hold.resolve(image)
  await active
  recovery.heartbeat('coast')
  await new Promise(setImmediate)
  assert.equal(state(), 'completed')
  assert.equal((await render()), image)
  assert.equal(calls, 1)
  const saved = db.prepare('SELECT * FROM jobs').get()
  assert.equal(saved.image, image)
  assert.equal(saved.status, 'completed')
  assert.equal(saved.error, null)
  assert.deepEqual(changes, [[id, 'completed']])
})

test('unavailable and expired worker receipts never authorize duplicate work', async t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const worker = workerReceipts(db)
  const id = randomUUID()
  assert.equal(worker.receipt(id).state, 'unknown')
  await worker.render(id, () => image)
  db.prepare('UPDATE worker_receipts SET at=0').run()
  assert.equal(worker.receipt(id).state, 'expired')
  assert.equal(worker.receipt(id).image, null)
  await assert.rejects(worker.render(id, () => assert.fail()), /already/)
})
