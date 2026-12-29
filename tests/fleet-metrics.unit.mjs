import test from 'node:test'
import assert from 'node:assert/strict'
import { fleetRows, metrics } from '../web/src/console/fleet-metrics.js'

test('fleet metrics exclude pending latency, account for failed runtime and omit payloads', () => {
  const snapshot = {
    releases: [{ name: 'city', rev: 2, config: { engine: 'landscape' } }],
    jobs: [
      { status: 'completed', submitted: 0, started: 100, finished: 1100, worker: 'east' },
      { status: 'completed', submitted: 2000, started: 2050, finished: 2500 },
      { status: 'failed', submitted: 2000, started: 2000, finished: 2050, error: 'private' },
      { status: 'interrupted', submitted: 2010, started: 2020 },
      { status: 'running', submitted: 2060, started: 2070 },
      { status: 'cancelled', submitted: 2070, finished: 2120 },
      { status: 'queued', submitted: 2080 },
    ].map((r, id) => ({ name: 'city', rev: 2, body: 'private', image: 'private', ...r, id })),
  }
  const rows = fleetRows(snapshot, 3.6)
  assert.equal(rows[0].provider, 'east')
  assert.equal(rows[1].provider, 'Local · landscape')
  assert.equal(rows.at(-1).provider, 'Unassigned')
  assert.equal(fleetRows(snapshot, null)[0].estimate, null)
  assert.doesNotMatch(JSON.stringify(rows), /private/)
  assert.deepEqual(metrics(rows), {
    completed: 2, errors: 2, errorRate: 0.5, queued: 1, running: 1, meanMs: 800, p50Ms: 800,
    p90Ms: 1040, waitP90Ms: 80, executionMs: 1500, estimatedUSD: 0.0015,
  })
  assert.equal(metrics([]).errorRate, null)
  assert.equal(metrics([]).p90Ms, null)
})
