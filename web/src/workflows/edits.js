import UndoManager from 'undo-manager'

// Store editor inputs, never executable HTML, runner credentials or rendered media.
// Input bursts make a single edit. A command after Undo starts a new branch.
export function editorHistory(root, { read, apply, changed, equal = (a, b) => JSON.stringify(a) === JSON.stringify(b) }) {
  const history = new UndoManager()
  history.setLimit(60)
  const undo = root.querySelector('[data-undo]')
  const redo = root.querySelector('[data-redo]')
  let current, previous, locked = false, rebuilding = false

  function update() {
    undo.disabled = locked || !history.hasUndo()
    redo.disabled = locked || !history.hasRedo()
  }
  function command(before, after, field, at) {
    const entry = {
      at, field, before, after,
      undo: () => restore(entry.before),
      redo: () => restore(entry.after),
    }
    history.add(entry)
    return entry
  }
  // Save the plain inputs and the active position, never the command closures.
  function journal() {
    const commands = history.getCommands()
    if (!commands.length) return
    return {
      states: [commands[0].before, ...commands.map((item) => item.after)],
      index: history.getIndex() + 1,
    }
  }
  function reset(saved) {
    previous = undefined
    current = read()
    history.clear()
    if (saved?.states?.length <= 61 && Number.isInteger(saved.index) &&
        saved.index >= 0 && saved.index < saved.states.length &&
        equal(current, saved.states[saved.index])) {
      rebuilding = true
      for (let i = 1; i < saved.states.length; i++)
        command(saved.states[i - 1], saved.states[i])
      while (history.getIndex() >= saved.index) history.undo()
      rebuilding = false
    }
    update()
  }
  function restore(state) {
    if (rebuilding) return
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
      previous = command(current, next, field, at)
    }
    current = next
    changed?.(next)
  }
  history.setCallback(update)
  undo.onclick = () => history.undo()
  redo.onclick = () => history.redo()
  const document = root.ownerDocument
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
  return { record, reset, journal, lock(active) { locked = active; update() } }
}
