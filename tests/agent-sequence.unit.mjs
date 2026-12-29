import test from 'node:test'
import assert from 'node:assert/strict'
import { timeline } from '../web/src/console/agent-timeline.js'

test('shot positions depend on trimmed length and sound does not extend the picture', () => {
  const shot = { type: 'video', duration: 10, start: 2, end: 4 }
  const track = { ...shot, type: 'audio', end: 10, gain: 0.5, offset: 1 }
  const plan = timeline([shot, track, { ...shot, start: 3 }])
  assert.equal(plan.total, 3)
  assert.deepEqual(plan.shots.map(item => item.at), [0, 2])
  assert.deepEqual(plan.layers, [track])
  assert.equal(shot.at, undefined)
})

test('empty, reversed, out-of-range and invalid trims cannot be submitted', () => {
  for (const [start, end] of [[0,0], [5,3], [0,11], [-1,1], [NaN,2], [0,Infinity]])
    assert.throws(() => timeline([{ duration: 10, start, end }]), /end time/)
  const layer = { type: 'audio', start: 0, end: 1, duration: 1, gain: 1, offset: 0 }
  assert.throws(() => timeline([{ ...layer, gain: 1.1 }]), /volume/)
  assert.throws(() => timeline(Array(5).fill(layer)), /four sound layers/)
})
