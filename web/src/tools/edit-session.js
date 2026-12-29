// Use the shared MIT command manager and keep media out of the settings diff.
// Dexie stores the current edit on request. Reopening never submits a job.
import Dexie from 'dexie'
import UndoManager from 'undo-manager'

const edits = new Dexie('openfal-tool-edits-v1')
edits.version(1).stores({ drafts: 'key' })

export function editSession({ key, host, form, read, restore, serialize, notice, busy = () => false, changed }) {
  const history = new UndoManager()
  history.setLimit(16)
  const bar = document.createElement('div')
  bar.className = 'ft-revisions'
  bar.innerHTML = `<button type="button" disabled>Undo</button>
    <button type="button" disabled>Redo</button>
    <button type="button" title="Store the current inputs and result in this browser">Save edit</button>
    <button type="button" hidden>Reopen edit</button>
    <button type="button" hidden>Delete saved edit</button>`
  host.append(bar)
  const [undo, redo, save, reopen, remove] = bar.children
  let latest = read(), writing = false, dirty = false, unavailable = false
  const refresh = () => {
    undo.disabled = !history.hasUndo()
    redo.disabled = !history.hasRedo()
    reopen.disabled = remove.disabled = writing
    save.disabled = writing || unavailable
    changed?.(bar, !reopen.hidden, history.hasUndo() || history.hasRedo())
  }
  history.setCallback(refresh)
  const set = (snapshot) => {
    latest = snapshot
    dirty = true
    restore(snapshot)
    refresh()
  }
  function capture() {
    const before = latest, after = read()
    if (Object.keys(after).every((field) => before[field] === after[field])) return
    history.add({ redo: () => set(after), undo: () => set(before) })
    latest = after
    dirty = true
    refresh()
  }
  const available = () => {
    if (!writing && !busy()) return true
    notice('Finish or cancel the current action first.')
    return false
  }
  const apply = (action) => {
    if (!available()) return
    capture()
    history[action]()
  }
  undo.onclick = () => apply('undo')
  redo.onclick = () => apply('redo')
  form.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.defaultPrevented ||
        e.target.matches('textarea,input:not([type=range]):not([type=checkbox])')) return
    const key = e.key.toLowerCase()
    if (key !== 'z' && key !== 'y') return
    e.preventDefault()
    apply(e.shiftKey || key === 'y' ? 'redo' : 'undo')
  })
  const persist = (task) => async () => {
    if (!available()) return
    capture()
    writing = true
    refresh()
    try {
      await task()
    } catch (error) {
      notice(error.name === 'QuotaExceededError'
        ? 'Browser storage is full. Download your result and free some space.'
        : 'Could not use saved edits. Check browser storage permissions.')
    } finally {
      writing = false
      refresh()
    }
  }
  save.onclick = persist(async () => {
    if (!reopen.hidden && !confirm('Replace this tool’s saved edit on this device?')) return
    const saved = latest
    let snapshot = saved
    if (serialize) {
      try {
        snapshot = await serialize(saved)
      } catch (error) {
        return notice(error.message)
      }
    }
    await edits.drafts.put({ key, snapshot })
    reopen.hidden = remove.hidden = false
    dirty = saved !== latest
    notice('Saved in this browser. Use Reopen edit to continue.')
  })
  reopen.onclick = persist(async () => {
    const before = latest
    if (dirty && !confirm('Reopen the saved edit and replace your current changes?')) return
    const saved = await edits.drafts.get(key)
    if (latest !== before || busy()) return
    if (!saved) {
      reopen.hidden = remove.hidden = true
      return notice('This saved edit was removed.')
    }
    history.clear()
    set(saved.snapshot)
    dirty = false
    notice('Saved edit reopened.')
  })
  remove.onclick = persist(async () => {
    if (!confirm('Delete this tool’s saved edit from your browser? Your current work will stay open.')) return
    await edits.drafts.delete(key)
    reopen.hidden = remove.hidden = true
    notice('Saved edit deleted.')
  })
  edits.drafts.where('key').equals(key).count().then((count) => {
    if (count) reopen.hidden = remove.hidden = false
    refresh()
  }).catch(() => {
    unavailable = save.disabled = true
    save.title = 'Allow storage in this browser to save edits'
  })
  refresh()
  return { capture, refresh }
}

// A media form stores File objects, never blob URLs. One draft per panel and route.
export function mediaSession({ host, prompt, panel, read, restore, ...options }) {
  const form = host.querySelector('form')
  const slug = host.closest('[data-generator],[data-tool]')?.dataset
  const fields = [...form.querySelectorAll('[name]')]
  const edits = editSession({
    ...options,
    key: panel + '/' + (slug?.generator || slug?.tool || location.hash),
    host: form, form,
    read: () => ({
      prompt: prompt.value,
      ...Object.fromEntries(fields.map((f) => [f.name, f.type === 'file' ? f.files : f.value])),
      ...read(),
    }),
    restore: (state) => {
      prompt.value = state.prompt
      for (const field of fields) {
        if (field.type === 'file') field.files = state[field.name]
        else field.value = state[field.name]
      }
      restore(state)
    },
  })
  form.addEventListener('change', edits.capture)
  prompt.addEventListener('change', () => {
    if (host.querySelector('details')?.open) edits.capture()
  })
  return edits
}
