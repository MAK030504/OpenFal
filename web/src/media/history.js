import JSUndoManager from './vendor/undo.js'

// Keep media bytes outside the command stack. Each edit restores just its controls.
export function editHistory(host, read, restore, limit = 60) {
  const manager = new JSUndoManager({ limit })
  const undo = host.querySelector('[data-undo]')
  const redo = host.querySelector('[data-redo]')
  const refresh = () => {
    undo.disabled = !manager.canUndo()
    redo.disabled = !manager.canRedo()
  }
  let previous = read()
  const apply = (value) => {
    previous = value
    restore(value)
    refresh()
  }
  const capture = () => {
    const before = previous, after = read()
    if (JSON.stringify(before) === JSON.stringify(after)) return
    manager.record(() => apply(after), () => apply(before))
    previous = after
    refresh()
  }
  const reset = () => {
    previous = read()
    manager.reset()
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
  })
  refresh()
  return { capture, reset }
}
