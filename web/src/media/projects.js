import Dexie from 'dexie'
import UndoManager from 'undo-manager'
import './projects.css'

// Keep the source file and all edits in one transaction. Read just the names
// for the picker so a large library never loads all of its media into memory.
const library = new Dexie('openfal-media-v1')
library.version(1).stores({ projects: '[tool+name],tool' })

export function projectPicker({ root, tool, action, status, snapshot, restore }) {
  const panel = document.createElement('div')
  panel.className = 'mf-project'
  panel.innerHTML = `<label>Project name<input type="text" maxlength="80" placeholder="Name your project"></label>
    <button type="button" data-save>Save project</button>
    <label>Saved on this device<select aria-label="Saved projects"></select></label>
    <button type="button" data-open disabled>Open project</button>
    <button type="button" data-delete disabled>Delete saved copy</button>
    <small aria-live="polite"></small>`
  root.append(panel)
  const name = panel.querySelector('input')
  const saved = panel.querySelector('select')
  const open = panel.querySelector('[data-open]')
  const remove = panel.querySelector('[data-delete]')
  const note = panel.querySelector('small')
  saved.onchange = () => {
    open.disabled = remove.disabled = !saved.value
  }
  let version = 0
  async function refresh(selected) {
    const ticket = ++version
    try {
      const keys = await library.projects.where('tool').equals(tool).primaryKeys()
      if (ticket !== version) return
      saved.replaceChildren(new Option(keys.length ? 'Choose a project' : 'No saved projects', ''))
      for (const [, key] of keys) saved.add(new Option(key, key))
      saved.value = selected || ''
      saved.onchange()
      note.textContent = ''
    } catch {
      note.textContent = 'Saved projects are unavailable. Allow browser storage and reopen this page.'
    }
  }
  let current
  panel.querySelector('[data-save]').onclick = () =>
    action(async (signal) => {
      const key = name.value.trim()
      if (!key) throw Error('Give this project a name before saving.')
      const data = snapshot()
      if (!data) throw Error('Open a file first, then save the project.')
      status('Saving…')
      try {
        const existing = await library.projects.get([tool, key])
        if (signal.aborted) return
        if (existing && key !== current && !confirm('Replace the saved project “' + key + '”?'))
          return status('Kept the previous project.')
        await library.projects.put({ tool, name: key, data })
      } catch {
        throw Error('Could not save. Allow browser storage or free up space and try again.')
      }
      if (signal.aborted) return
      name.value = current = key
      await refresh(key)
      if (!signal.aborted) status('Saved “' + key + '” on this device.')
    })
  open.onclick = () =>
    action(async (signal) => {
      const key = saved.value
      const project = await library.projects.get([tool, key]).catch(() => {
        throw Error('Could not open the saved project. Allow browser storage and try again.')
      })
      if (signal.aborted) return
      if (!project) {
        await refresh()
        throw Error('That saved copy is gone. Choose another project.')
      }
      await restore(project.data, signal)
      if (signal.aborted) return
      name.value = current = key
      status('Opened “' + key + '”.')
    })
  remove.onclick = () => {
    const key = saved.value
    if (!confirm('Delete the saved copy of “' + key + '” from this device?')) return
    action(async (signal) => {
      await library.projects.delete([tool, key]).catch(() => {
        throw Error('Could not delete the project. Allow browser storage and try again.')
      })
      if (signal.aborted) return
      if (current === key) current = null
      await refresh()
      if (!signal.aborted) status('Deleted the saved copy. Your open work is unchanged.')
    })
  }
  refresh()
  return () => {
    current = null
    name.value = ''
  }
}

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
