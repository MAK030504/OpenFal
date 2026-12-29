import { test } from 'node:test'
import assert from 'node:assert/strict'
import { series, waiting } from '../web/src/console/metrics.js'

test('Chart.js series omit unobserved costs and durations and align UTC dates', () => {
  const records = [
    { provider: 'fal', at: 86400000, state: 'completed', billable: true },
    { provider: 'fal', at: 6000, ended: 8000, state: 'completed', billable: true, estimate: .31 },
    { provider: 'fal', at: 1000, ended: 4000, state: 'completed', billable: true, estimate: .12 },
    { provider: 'local', at: 5000, state: 'failed', ended: 6000 },
  ]
  assert.deepEqual(series(records, 'requests', 'provider').datasets, [
    { label: 'fal', data: [2, 1] }, { label: 'local', data: [1, null] },
  ])
  assert.deepEqual(series(records, 'duration', 'provider'), {
    measured: 2, labels: ['1970-01-01'], datasets: [{ label: 'fal', data: [2.5] }], stacked: false,
  })
  assert.equal(series(records, 'estimate', 'provider').datasets[0].data[0], .43)
  assert.equal(series(records, 'waiting', 'provider').measured, 0)
})
test('Wait for the first observed start after entering the queue', () => {
  const events = [
    { at: 20, state: 'running' },
    { at: 300, state: 'queued' },
    { at: 900, state: 'in_queue' },
  ]
  assert.equal(waiting({events}), null)
  events.push({ at: 1300, state: 'in_progress' })
  assert.equal(waiting({events}), 1)
})

test('Prefer recorded quotes over reserves and count zero-dollar charges as confirmed', () => {
  const rows = [
    { provider: 'fal', at: 10, billable: true, quote: { total: .20 }, estimate: .40 },
    { provider: 'fal', at: 30, recovered: true, charge: { total: 0 } },
    { provider: 'fal', at: 50, billable: true, charge: { total: .13 } },
  ]
  assert.deepEqual(series(rows, 'estimate', 'provider').datasets[0].data, [.20])
  const charged = series(rows, 'charge', 'provider')
  assert.equal(charged.measured, 2)
  assert.deepEqual(charged.datasets[0].data, [.13])
})
