import { test } from 'node:test'
import assert from 'node:assert/strict'
import { editorHistory } from '../web/src/workflows/edits.js'
import { draftEdits, restoreEdits } from '../web/src/sandbox/history.js'

test('save and restore input changes on both sides of the undo cursor without running any command', () => {
  const undo = {}, redo = {}
  let state = { title: 'One' }, restored = 0
  const history = editorHistory({
    ownerDocument: new EventTarget(),
    querySelector: (id) => id === '[data-undo]' ? undo : redo,
  }, {
    read: () => ({ ...state }),
    apply: (value) => {
      state = { ...value }
      restored++
    },
  })
  history.reset()
  assert.equal(undo.disabled, true)
  state.title = 'Two'
  history.record()
  state.title = 'Three'
  history.record()
  undo.onclick()
  assert.equal(state.title, 'Two')
  const journal = structuredClone(history.journal())
  history.reset(journal)
  assert.equal(restored, 1)
  assert.equal(undo.disabled, false)
  assert.equal(redo.disabled, false)
  redo.onclick()
  assert.equal(state.title, 'Three')
  undo.onclick()
  undo.onclick()
  assert.equal(state.title, 'One')
  state.title = 'New'
  history.record()
  assert.equal(redo.disabled, true)
})

test('saved comparison history uses current inputs once and drops deleted photos', () => {
  const images = ['source A', 'source B']
  const states = [
    { images: ['removed photo'], ratio: '1:1' },
    { images: [], ratio: '1:1' },
    { images, ratio: '1:1' },
    { images: [images[1]], ratio: '9:16' },
  ]
  const journal = draftEdits(images, { states, index: 2 })
  assert.equal(journal.index, 1)
  assert.doesNotMatch(JSON.stringify(journal), /source|removed photo/)
  assert.deepEqual(restoreEdits({ images, journal }).states, states.slice(1))
})
