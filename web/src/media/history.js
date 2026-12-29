import UndoManager from 'undo-manager'

// Keep media bytes outside the command stack. Each edit restores just its controls.
export function editHistory(host, read, restore, limit = 60, { signal, equal } = {}) {
  const manager = new UndoManager()
  manager.setLimit(limit)
  const undo = host.querySelector('[data-undo]') || host.querySelector('[data-undo-caption]')
  const redo = host.querySelector('[data-redo]') || host.querySelector('[data-redo-caption]')
  const refresh = () => {
    undo.disabled = !manager.hasUndo()
    redo.disabled = !manager.hasRedo()
  }
  manager.setCallback(refresh)
  let previous = read()
  const apply = (value) => {
    previous = value
    restore(value)
  }
  const capture = () => {
    const before = previous, after = read()
    if (equal ? equal(before, after) : JSON.stringify(before) === JSON.stringify(after)) return
    manager.add({ redo: () => apply(after), undo: () => apply(before) })
    previous = after
  }
  const reset = () => {
    previous = read()
    manager.clear()
    refresh()
  }
  undo.onclick = () => manager.undo()
  redo.onclick = () => manager.redo()
  host.addEventListener('keydown', (event) => {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.defaultPrevented) return
    if (event.target.matches('textarea,input:not([type=range]):not([type=checkbox])')) return
    const key = event.key.toLowerCase()
    if (!['z', 'y'].includes(key)) return
    event.preventDefault()
    if (key === 'y' || event.shiftKey) manager.redo()
    else manager.undo()
  }, { signal })
  refresh()
  return { capture, reset }
}
