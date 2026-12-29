import Dexie from 'dexie'

// User-initiated saves only. Store actual blobs locally, never signed URLs or provider tokens.
const projects = new Dexie('openfal-media-projects')
projects.version(1).stores({ entries: '++id,kind', sources: 'id' })

export function projectShelf(host, kind, { snapshot, restore, action, status, onSaved }) {
  const shelf = document.createElement('div')
  shelf.className = 'mf-projects mf-bars'
  shelf.innerHTML = '<input aria-label="Project name" placeholder="Project name" maxlength="80"><button data-store>Save project</button><select aria-label="Saved projects"></select><button data-open>Reopen</button><button data-delete>Delete</button>'
  host.append(shelf)
  const [name, save, picker, open, remove] = shelf.children
  const refresh = async (selected) => {
    const rows = await projects.entries.where('kind').equals(kind).reverse().toArray()
    picker.replaceChildren(new Option('Saved on this device', ''))
    for (const row of rows) picker.add(new Option(row.name + ' · ' + new Date(row.time).toLocaleString(), row.id))
    picker.value = selected || ''
    picker.onchange()
  }
  picker.onchange = () => {
    open.disabled = remove.disabled = !picker.value
  }
  open.disabled = remove.disabled = true
  save.onclick = () => action(async (signal) => {
    const title = name.value.trim() || kind + ' project'
    const content = await snapshot()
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
    const id = Number(picker.value)
    const item = await projects.sources.get(id)
    const row = await projects.entries.get(id)
    signal.throwIfAborted()
    if (!item || row?.kind !== kind) throw Error('This save is missing. Choose another version.')
    await restore(item.content, signal)
    if (!signal.aborted) name.value = row.name
  })
  remove.onclick = () => {
    if (!confirm('Remove this saved version from this device?')) return
    action(async () => {
      const id = Number(picker.value)
      await projects.transaction('rw', projects.entries, projects.sources, async () => {
        await projects.sources.delete(id)
        await projects.entries.delete(id)
      })
      await refresh()
      status('Removed the saved version. The open project is unchanged.')
    })
  }
  refresh().catch(() => status('Could not open local saves. Allow site storage to save a project.'))
}
