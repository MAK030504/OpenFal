import UndoManager from 'undo-manager'

// Store editor inputs, never executable HTML, runner credentials or rendered media.
// Input bursts make a single edit. A command after Undo starts a new branch.
export function editorHistory(root, { read, apply, changed, equal = (a, b) => JSON.stringify(a) === JSON.stringify(b) }) {
  const history = new UndoManager()
  history.setLimit(60)
  const undo = root.querySelector('[data-undo]')
  const redo = root.querySelector('[data-redo]')
  let current, previous, locked = false

  function update() {
    undo.disabled = locked || !history.hasUndo()
    redo.disabled = locked || !history.hasRedo()
  }
  function reset() {
    previous = undefined
    current = read()
    history.clear()
    update()
  }
  function restore(state) {
    previous = undefined
    apply(state)
    current = read()
  }
  function record(field) {
    if (locked) return
    let next
    try {
      next = read()
    } catch {
      // While typing a name or number the field may be temporarily invalid.
      // Save and Run still validate the entire snapshot.
      changed?.()
      return
    }
    if (equal(current, next)) return
    const at = performance.now()
    if (field && previous?.field === field && at - previous.at < 600) {
      previous.after = next
      previous.at = at
    } else {
      const command = {
        at, field, before: current, after: next,
        undo: () => restore(command.before),
        redo: () => restore(command.after),
      }
      history.add(command)
      previous = command
    }
    current = next
    changed?.(next)
  }
  history.setCallback(update)
  undo.onclick = () => history.undo()
  redo.onclick = () => history.redo()
  document.addEventListener('keydown', (event) => {
    if (root.hidden || !root.getClientRects().length || document.querySelector('dialog[open]') ||
        event.altKey || event.isComposing || !(event.metaKey || event.ctrlKey) ||
        event.target.matches('input[type=search]')) return
    const key = event.key.toLowerCase()
    const action = key === 's' ? root.querySelector('[data-save]')
      : key === 'y' || (key === 'z' && event.shiftKey) ? redo
      : key === 'z' ? undo
      : null
    if (!action) return
    event.preventDefault()
    if (!locked) action.click()
  }, true)
  return { record, reset, lock(active) { locked = active; update() } }
}
