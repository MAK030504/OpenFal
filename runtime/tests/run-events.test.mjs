import { test } from 'node:test'
import assert from 'node:assert/strict'
import { timeline, eventGroups, shellCommand, workerTimes } from '../control/run-events.mjs'
import { logDrain } from '../control/log-drain.mjs'
import { platform } from '../control/platform.mjs'

test('correlate job and worker changes, include the last time bucket and omit request contents', () => {
  const events = [
    { id: 'job1', at: 55000, kind: 'failed' },
    { id: 'worker/east', at: 5000, kind: 'offline' },
    { id: 'job1', at: 4000, kind: 'running' },
    { id: 'job1', at: 1000, kind: 'queued' },
  ]
  const rows = timeline({ events, jobs: [{ id: 'job1', worker: 'east', name: 'demo', rev: 2, error: 'sensitive' }] })
  assert.equal(rows[0].revision, 2)
  assert.ok(rows.every(row => row.worker === 'east'))
  assert.equal(JSON.stringify(rows).includes('sensitive'), false)
  const groups = eventGroups(rows)
  assert.ok(groups.length <= 12)
  for (const group of groups)
    assert.equal(group.total, rows.filter(row => group.from <= row.at && row.at < group.to).length)
  assert.equal(groups.reduce((n,g) => n + g.errors, 0), 2)
  assert.equal(groups.reduce((n,g) => n + g.total, 0), 4)
  assert.equal(shellCommand('run-88'), 'fal runners shell run-88')
  for (const invalid of ['--help', 'shell; exit', 'shell$(date)', '../secret', ''])
    assert.throws(() => shellCommand(invalid))
})

test('operator drain sends only the local state and ID in OTLP JSON and only after opt-in', async t => {
  assert.equal(logDrain(), undefined)
  assert.ok(logDrain({ env: { OPENFAL_LOG_DRAIN: 'http://elsewhere.invalid/logs' } }).status.issue)
  const sent = []
  const service = platform({ hookOptions: {
    env: { OPENFAL_LOG_DRAIN: 'http://127.0.0.1:4318/v1/logs?secret=private' },
    async transport(url, init) {
      sent.push({ path: url.pathname, init })
      return Response.json(sent.length === 1 ? {} : { partialSuccess: { rejectedLogRecords: '1' } })
    },
  } })
  t.after(() => service.close())
  service.call({ action: 'drainWorker', name: 'local', value: true })
  service.call({ action: 'drainWorker', name: 'local', value: false })
  await new Promise(setImmediate)
  assert.equal(sent.length, 2)
  const { path, init } = sent[0]
  assert.equal(path, '/v1/logs')
  assert.equal(init.redirect, 'error')
  assert.equal(init.body.includes('private'), false)
  const record = JSON.parse(init.body).resourceLogs[0].scopeLogs[0].logRecords[0]
  assert.equal(record.body.stringValue, 'draining')
  assert.equal(record.attributes[0].value.stringValue, 'worker/local')
  assert.match(record.timeUnixNano, /^\d{19}$/)
  assert.deepEqual(service.call({ action: 'summary' }).logDrain, { host: '127.0.0.1:4318', sent: 1, rejected: 1 })
})

test('worker activity measures a busy interval once, including active work only on its worker', () => {
  const jobs = [
    { worker: 'east', started: 1000, finished: 4000 },
    { worker: 'east', started: 3000, finished: 5000 },
    { worker: 'east', started: 7000, status: 'running' },
    { worker: 'east', started: 5000, status: 'interrupted' },
    { worker: null, started: 2000, finished: 4000 },
  ]
  assert.deepEqual(workerTimes('east', jobs, 9000), { count: 3, start: 1000, busy: 6000, percent: 75 })
  assert.equal(workerTimes('local', jobs, 9000).busy, 2000)
  assert.equal(workerTimes('unknown', jobs, 9000), undefined)
})
