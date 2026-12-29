import { test } from 'node:test'
import assert from 'node:assert/strict'
import { imageHistory } from '../web/src/tools/image-history.js'

test('save at an undo point retains redo, pictures and exact preview state', () => {
  const history = imageHistory({ source: 'source', contrast: 100 })
  const input = {}
  for (let contrast = 101; contrast <= 120; contrast++)
    history.change({ source: 'source', contrast }, input)
  history.commit()
  history.change({ ...history.state, result: 'processed', wipe: 15 })
  history.state.wipe = 34
  history.change({ source: 'source', contrast: 150 })
  history.undo()
  const saved = structuredClone(history.snapshot())
  assert.deepEqual(saved.images, ['source', 'processed'])
  assert.equal(saved.states.length, 4)
  const opened = imageHistory({}, saved)
  assert.deepEqual(opened.state, history.state)
  assert.equal(opened.state.wipe, 34)
  opened.redo()
  assert.equal(opened.state.contrast, 150)
  assert.equal(opened.state.result, undefined)
  opened.undo()
  opened.undo()
  assert.equal(opened.state.contrast, 120)
  opened.undo()
  assert.equal(opened.state.contrast, 100)
  assert.equal(opened.canUndo, false)
  opened.change({ source: 'new' })
  assert.equal(opened.canRedo, false)
  assert.deepEqual(opened.snapshot().images, ['source', 'new'])
})

test('history at the length limit reopens at the same position with its full redo chain', () => {
  const history = imageHistory({ n: 0 })
  for (let n = 1; n <= 100; n++) history.change({ n })
  for (let n = 0; n < 7; n++) history.undo()
  const saved = history.snapshot()
  assert.equal(saved.states.length, 41)
  const reopened = imageHistory({}, saved)
  assert.equal(reopened.state.n, 93)
  while (reopened.canUndo) reopened.undo()
  assert.equal(reopened.state.n, 60)
  while (reopened.canRedo) reopened.redo()
  assert.equal(reopened.state.n, 100)
})
