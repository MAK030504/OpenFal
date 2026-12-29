import UndoManager from 'undo-manager'

// Store only edit parameters in each command. The source blob is immutable
// and stored once. Rebuild both sides of the history when reopening a project.
export function editHistory({ initial, saved, apply, toolbar, signal, scope = document }) {
  const commands = new UndoManager()
  commands.setLimit(80)
  const undo = toolbar.querySelector('[data-undo]')
  const redo = toolbar.querySelector('[data-redo]')
  let current = initial
  let restoring = true
  function set(value) {
    current = value
    if (!restoring) apply(value)
  }
  function add(before, after) {
    commands.add({ before, after, undo: () => set(before), redo: () => set(after) })
  }
  if (saved) {
    for (const { before, after } of saved.commands) add(before, after)
    while (commands.hasUndo() && commands.getIndex() > saved.index) commands.undo()
    current = saved.value
  }
  restoring = false
  function sync() {
    undo.disabled = !commands.hasUndo()
    redo.disabled = !commands.hasRedo()
  }
  commands.setCallback(sync)
  sync()
  undo.onclick = () => commands.undo()
  redo.onclick = () => commands.redo()
  scope.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || !(event.ctrlKey || event.metaKey) || event.altKey ||
        !toolbar.getClientRects().length || toolbar.closest('[inert], [hidden]') ||
        event.target.closest?.('input,textarea,select,[contenteditable]')) return
    const key = event.key.toLowerCase()
    const button = key === 'y' || (key === 'z' && event.shiftKey) ? redo : key === 'z' ? undo : null
    if (button && !button.disabled) {
      event.preventDefault()
      button.click()
    }
  }, { signal })
  if (saved) apply(current)
  return {
    commit(value) {
      if (Object.keys(value).every((key) => value[key] === current[key])) return
      add(current, value)
      current = value
    },
    snapshot() {
      return {
        value: current,
        index: commands.getIndex(),
        commands: commands.getCommands().map(({ before, after }) => ({ before, after })),
      }
    },
  }
}
