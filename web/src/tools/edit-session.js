// Keep a single quick-save slot per tool alongside named projects. Both use the
// editor’s undo stack, so a reopened draft can still undo and redo its changes.
import Dexie from 'dexie'

const edits = new Dexie('openfal-tool-edits-v1')
edits.version(1).stores({ drafts: 'key' })

export function editSession({ key, host, action, read, restore, notice, editing }) {
  const bar = document.createElement('div')
  bar.className = 'ft-revisions'
  bar.innerHTML = `<button type="button" title="Keep one quick save for this tool. Use Projects for named copies.">Save edit</button>
    <button type="button" hidden>Reopen edit</button>
    <button type="button" hidden>Delete saved edit</button>`
  host.append(bar)
  const [save, reopen, remove] = bar.children
  let dirty = false, revision = 0
  function refresh() {
    save.hidden = !editing()
    bar.hidden = save.hidden && reopen.hidden
  }
  function available(value) {
    reopen.hidden = remove.hidden = !value
    refresh()
  }
  const persist = (task) => () => action(async (signal) => {
    revision++
    try {
      await task(signal)
    } catch (error) {
      if (!signal.aborted) notice(error.name === 'QuotaExceededError'
        ? 'Browser storage is full. Download your result and free some space.'
        : 'Could not use saved edits. Check browser storage permissions.')
    }
  })
  save.onclick = persist(async (signal) => {
    if (!reopen.hidden && !confirm('Replace this tool’s saved edit on this device?')) return
    await edits.drafts.put({ key, snapshot: read() })
    if (signal.aborted) return
    available(true)
    dirty = false
    notice('Saved in this browser. Use Reopen edit to continue.')
  })
  reopen.onclick = persist(async (signal) => {
    if (dirty && !confirm('Reopen the saved edit and replace your current changes?')) return
    const saved = await edits.drafts.get(key)
    if (signal.aborted) return
    if (!saved) {
      available(false)
      return notice('This saved edit was removed.')
    }
    restore(saved.snapshot)
    dirty = false
    notice('Saved edit reopened.')
  })
  remove.onclick = persist(async (signal) => {
    if (!confirm('Delete this tool’s saved edit from your browser? Your current work will stay open.')) return
    await edits.drafts.delete(key)
    if (signal.aborted) return
    available(false)
    notice('Saved edit deleted.')
  })
  edits.drafts.where('key').equals(key).count().then((count) => {
    if (!revision) available(count > 0)
  }).catch(() => {
    save.disabled = true
    save.title = 'Allow storage in this browser to save edits'
  })
  refresh()
  return { refresh, changed: () => { dirty = true } }
}
