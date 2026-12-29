// Keep a single quick-save slot per tool alongside named projects. Both use the
// editor’s undo stack, so a reopened draft can still undo and redo its changes.
import Dexie from 'dexie'
import UndoManager from 'undo-manager'
import { editHistory } from '../media/edit-history.js'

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

export function mediaKey(host, panel) {
  const slug = host.closest('[data-generator],[data-tool]')?.dataset
  return panel + '/' + (slug?.generator || slug?.tool || location.hash)
}

// Share the quick-save slot and history implementation with the film editor.
// Keep copies of the selected File objects, not paths or live FileLists.
export function mediaSession({ host, prompt, signal, panel, read, restore, busy, notice }) {
  const form = host.querySelector('form')
  const fields = [...form.querySelectorAll('[name]')]
  const toolbar = document.createElement('div')
  toolbar.className = 'ft-revisions'
  toolbar.innerHTML = '<button type="button" data-undo>Undo</button><button type="button" data-redo>Redo</button>'
  form.append(toolbar)
  let history, session, writing = false
  const snapshot = () => ({
    prompt: prompt.value,
    ...Object.fromEntries(fields.map(f => [f.name, f.type === 'file' ? f.files[0] : f.value])),
    ...read(),
  })
  function apply(state) {
    if (prompt.value !== state.prompt) {
      prompt.value = state.prompt
      prompt.dispatchEvent(new Event('input', { bubbles: true }))
    }
    for (const field of fields) {
      if (field.type !== 'file') field.value = state[field.name]
      else {
        const transfer = new DataTransfer()
        const file = state[field.name]
        if (file instanceof File) transfer.items.add(file)
        else if (file?.[0]) transfer.items.add(file[0])
        field.files = transfer.files
      }
    }
    restore(state)
  }
  function start(saved) {
    session?.abort()
    session = new AbortController()
    history = editHistory({ initial: snapshot(), saved, apply, toolbar, scope: form, signal: session.signal })
  }
  start()
  signal.addEventListener('abort', () => session.abort(), { once: true })
  function available() {
    if (!busy() && !writing) return true
    notice('Finish or cancel the current action first.')
    return false
  }
  const slot = editSession({
    key: mediaKey(host, panel), host: form, notice, editing: () => true,
    read: () => history.snapshot(),
    restore: saved => start(saved.commands ? saved : { value: saved, commands: [], index: -1 }),
    async action(task) {
      if (!available()) return
      capture()
      writing = true
      form.inert = true
      const previous = prompt.readOnly
      prompt.readOnly = true
      try {
        await task(signal)
      } finally {
        writing = false
        form.inert = false
        prompt.readOnly = previous
      }
    },
  })
  function capture() {
    if (writing || signal.aborted) return
    const before = history.snapshot().value
    const current = snapshot()
    if (Object.keys(current).every(key => current[key] === before[key])) return
    slot.changed()
    history.commit(current)
  }
  toolbar.addEventListener('click', e => {
    if (!available()) e.stopPropagation()
    else slot.changed()
  }, true)
  form.addEventListener('change', capture)
  prompt.addEventListener('change', () => {
    if (host.querySelector('details')?.open) capture()
  }, { signal })
  return { capture }
}

// Generators can asynchronously turn a remote result into a local file before
// storing the draft. Keep that work separate from synchronous media snapshots.
export function generatorEditSession({ key, host, form, read, restore, serialize, notice, busy = () => false, changed }) {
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
