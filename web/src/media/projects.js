import Dexie from 'dexie'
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

export { editHistory } from './edit-history.js'

// Audio and speech retain dated takes, including projects from older builds.

// User-initiated saves only. Store actual blobs locally, never signed URLs or provider tokens.
const projects = new Dexie('openfal-media-projects')
projects.version(1).stores({ entries: '++id,kind', sources: 'id' })

export function projectShelf(host, kind, { snapshot, restore, action, status, onSaved }) {
  const shelf = document.createElement('div')
  shelf.className = 'mf-projects mf-bars'
  shelf.innerHTML = '<input aria-label="Project name" placeholder="Project name" maxlength="80"><button type="button" data-store data-save>Save project</button><select aria-label="Saved projects"></select><button type="button" data-open>Reopen</button><button type="button" data-delete>Delete</button>'
  host.append(shelf)
  const [name, save, picker, open, remove] = shelf.children
  const refresh = async (selected) => {
    const rows = await projects.entries.where('kind').equals(kind).reverse().toArray()
    picker.replaceChildren(new Option('Saved on this device', ''))
    const titles = new Set()
    for (const row of rows) {
      const version = row.name + ' · ' + new Date(row.time).toLocaleString() + ' · #' + row.id
      const option = new Option(version, titles.has(row.name) ? version : row.name)
      option.dataset.id = row.id
      picker.add(option)
      titles.add(row.name)
      if (row.id === selected) option.selected = true
    }
    picker.onchange()
  }
  picker.onchange = () => {
    open.disabled = remove.disabled = !picker.value
  }
  open.disabled = remove.disabled = true
  save.onclick = () => action(async (signal) => {
    const title = name.value.trim() || kind + ' project'
    const content = await snapshot(signal)
    signal.throwIfAborted()
    const id = await projects.transaction('rw', projects.entries, projects.sources, async () => {
      const key = await projects.entries.add({ kind, name: title, time: Date.now() })
      await projects.sources.add({ id: key, content })
      return key
    })
    if (signal.aborted) return
    onSaved?.(content)
    await refresh(id)
    name.value = title
    status('Saved on this device. Select this version and choose Reopen to continue.')
  })
  open.onclick = () => action(async (signal) => {
    const id = Number(picker.selectedOptions[0].dataset.id)
    const item = await projects.sources.get(id)
    const row = await projects.entries.get(id)
    signal.throwIfAborted()
    if (!item || row?.kind !== kind) throw Error('This save is missing. Choose another version.')
    await restore(item.content, signal)
    if (signal.aborted) return
    name.value = row.name
    status('Opened “' + row.name + '”.')
  })
  remove.onclick = () => {
    if (!confirm('Remove this saved version from this device?')) return
    action(async () => {
      const id = Number(picker.selectedOptions[0].dataset.id)
      await projects.transaction('rw', projects.entries, projects.sources, async () => {
        await projects.sources.delete(id)
        await projects.entries.delete(id)
      })
      await refresh()
      status('Deleted the saved version. The open project is unchanged.')
    })
  }
  refresh().catch(() => status('Could not open local saves. Allow site storage to save a project.'))
  return () => { name.value = '' }
}
