import { editHistory } from '../media/history.js'

// Drawflow emits multiple synchronous changes when replacing a wire or deleting
// a step. Record the resulting typed graph as a single reversible edit.
export function workflowEdits(root, editor, snapshot, restore) {
  const toolbar = root.querySelector('.wf-toolbar')
  const running = () => toolbar.querySelector('[data-run]').disabled
  const changes = editHistory(root, snapshot, restore, 50)
  const capture = () => {
    if (running()) return
    try {
      changes.capture()
    } catch {
      // A partially typed number or an empty name cannot be restored as a graph.
      // Commit the change when the field is valid again.
    }
  }
  let queued = false
  function remember() {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      capture()
    })
  }
  for (const event of ['nodeMoved', 'nodeCreated', 'nodeRemoved', 'connectionCreated', 'connectionRemoved'])
    editor.on(event, remember)
  let typing
  root.addEventListener('input', (e) => {
    if (e.target.matches('textarea, input:not([type=file])') && !e.target.closest('dialog')) {
      clearTimeout(typing)
      typing = setTimeout(capture, 280)
    }
  })
  root.addEventListener('change', (e) => {
    if (e.target.closest('.drawflow-node') || e.target.matches('.wf-toolbar input[aria-label]')) remember()
  })
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-arrange], [data-undo-layout]')) remember()
  })
  // Keep native text undo, but prevent structural edits while a job owns the board.
  root.addEventListener('keydown', (e) => {
    if (e.target.closest('.wf-hosted')) return
    if ((running() || e.target.closest('dialog')) && (e.metaKey || e.ctrlKey) && /^[yz]$/i.test(e.key))
      e.stopImmediatePropagation()
  }, true)
  return { reset: changes.reset, capture, remember }
}
