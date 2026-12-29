import test from 'node:test'
import assert from 'node:assert/strict'
import { addEvent, requestPage, queueError, validRequest } from '../web/src/history/lifecycle.js'
test('events are case-insensitive, bounded and never include an arbitrary provider message', () => {
  const row = { at: 2, state: 'IN_QUEUE' }
  addEvent(row, 'in_queue', 3)
  addEvent(row, 'IN_PROGRESS', 4)
  addEvent(row, 'private diagnostic', 5)
  addEvent(row, 'COMPLETED', 6)
  addEvent(row, 'COMPLETED', 8)
  assert.deepEqual(row.events, [
    { at: 2, state: 'in_queue' },
    { at: 4, state: 'in_progress' },
    { at: 6, state: 'completed' },
  ])
  assert.equal(row.ended, 6)
  for (let i = 0; i < 50; i++) addEvent(row, i % 2 ? 'running' : 'queued', 10 + i)
  assert.equal(row.events.length, 30)
  assert.equal(row.ended, undefined)
  assert.equal(queueError(Error('HTTP 410')).state, 'unavailable')
  assert.equal(queueError(Error('Request cancelled.')).state, 'cancelled')
  assert.equal(queueError(Error('Network offline')).state, undefined)
})
test('filter before pagination and distinguish active rows by both identifiers', () => {
  const rows = Array.from({ length: 35 }, (_, i) => ({
    provider: i % 2 ? 'fal' : 'local',
    endpoint: i % 2 ? 'demo/a' : 'local/run',
    external: 'r-' + i,
    state: i % 2 ? 'completed' : 'queued',
  }))
  const active = new Map([
    ['demo/a r-1', true],
    ['local/run r-3', true],
  ])
  const set = requestPage(rows, active, { state: 'completed', page: 40 })
  assert.equal(set.count, 16)
  assert.equal(set.current, 1)
  assert.equal(set.items.length, 4)
  assert.equal(requestPage(rows, active, { term: 'LOCAL', state: 'pending' }).count, 18)
  assert.equal(requestPage(rows, active, { term: 'r-3' }).count, 6)
  for (const bad of ['https://example.net/path', 'local/../fail', '/model', 'x/.'])
    assert.equal(validRequest(bad, 'id'), false)
  assert.equal(validRequest('demo/model', 'some/other'), false)
})
