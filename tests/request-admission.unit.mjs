import test from 'node:test'
import assert from 'node:assert/strict'
import { admit, recoveryState, safeLog, submissionKey, unresolved } from '../web/src/history/submissions.js'
import { addEvent } from '../web/src/history/lifecycle.js'

test('a lost receipt blocks an equivalent paid upload until reviewed, across key order changes', async () => {
  const key = (a) => submissionKey('fal', 'studio/draw', a)
  const submission = await key({ colors: ['r', 'b'], dimensions: { w: 1, h: 2 } })
  assert.equal(submission, await key({ dimensions: { h: 2, w: 1 }, colors: ['r', 'b'] }))
  assert.notEqual(submission, await key({ dimensions: { h: 2, w: 1 }, colors: ['b', 'r'] }))
  const row = { at: Date.now(), state: 'running', submission }
  admit(row, [])
  assert.equal(row.attempt, 1)
  assert.throws(() => admit({ submission }, [row]), /identical/)
  assert.throws(() => recoveryState(row, ''), /waiting/)
  addEvent(row, 'unconfirmed')
  assert.throws(() => admit({ submission }, [row]), /identical/)
  assert.equal(recoveryState(row, null), 'accepted')
  assert.equal(recoveryState(row, 'abc'), 'queued')
  addEvent(row, recoveryState(row, ''))
  assert.equal(unresolved(row), false)
  assert.throws(() => recoveryState(row, 'abc'), /changed/)
  const again = { submission }
  admit(again, [row])
  assert.equal(again.attempt, 2)
})

test('safe exports drop payloads, the digest, signed URLs and untrusted diagnostics', () => {
  const row = { submission: 'private', input: { prompt: 'private' }, error: 'private',
    output: { url: 'https://example.org/?private' }, attempt: 3,
    events: [{ state: 'queued', at: 1, details: 'private' }] }
  assert.doesNotMatch(JSON.stringify(safeLog(row)), /private/)
  assert.equal(safeLog(row).attempt, 3)
})
