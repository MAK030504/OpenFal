import { html, nothing } from 'lit-html'
import { db, when } from './store.js'

// Grant data lives only on the paired computer. Keep the last expiry on the
// source record so an offline deletion cannot leave a working link behind.
export function collectionLinks({ runner, signal, handle, note }, redraw) {
  let links = [], busy = false, minutes = 15, timer, generation = 0
  signal.addEventListener('abort', () => clearTimeout(timer))
  async function refresh() {
    const ticket = ++generation
    if (signal.aborted) return
    if (!runner.status) {
      links = []
      redraw()
      return
    }
    const response = await runner.assetLinks({ action: 'collections' })
    if (signal.aborted || ticket !== generation) return
    links = response.collections || []
    clearTimeout(timer)
    if (links.length)
      timer = setTimeout(() => refresh().catch(() => note('Reconnect to see active links.')),
        Math.max(0, Math.min(...links.map((link) => link.expires)) - Date.now()) + 20)
    redraw()
  }
  async function apply(action, id, chosen = []) {
    if (busy) return
    if (!runner.status) return runner.open()
    busy = true
    redraw()
    try {
      if (action === 'collection') {
        if (!chosen.length || chosen.length > 32 || chosen.reduce((sum, a) => sum + a.data.length, 0) > 15 * 1024 * 1024)
          throw Error('Choose up to 32 pictures totaling 11 MB or less.')
        const items = chosen.map(({ id, data }) => ({ id, image: data }))
        const result = await runner.assetLinks({ id, action, items, minutes })
        try {
          await db.transaction('rw', db.assets, async () => {
            for (const item of items) {
              const stored = await db.assets.get(item.id)
              if (stored?.data !== item.image) throw Error('A source picture changed. Select it again.')
              await db.assets.update(item.id, { sharedUntil: Math.max(stored.sharedUntil || 0, result.expires) })
            }
          })
        } catch (e) {
          await runner.assetLinks({ action: 'revoke', id })
          throw e
        }
      } else await runner.assetLinks({ action, id })
      await refresh()
    } finally {
      busy = false
      redraw()
    }
  }
  function controls(selecting, chosen, all) {
    return html`
      ${selecting ? html`<div class="oc-actions">
        <p>Anyone on this computer with the link can view the selected pictures until it expires. Removing a picture withdraws the whole link.</p>
        <select aria-label="Collection link duration" @change=${(e) => { minutes = Number(e.target.value) }}>
          ${[5, 15, 60].map((n) => html`<option value=${n} ?selected=${n === minutes}>${n} minutes</option>`)}
        </select>
        <button ?disabled=${busy || !chosen.length} @click=${handle(() => apply('collection', crypto.randomUUID(), chosen))}>
          ${runner.status ? 'Share selection' : 'Connect to share'}
        </button>
      </div>` : nothing}
      ${links.map(({ id, members, url, expires }) => html`
        <div class="oc-actions">
          <a href=${url} target="_blank" rel="noreferrer">Open collection · ${members.length} pictures</a>
          <span>Expires ${when(expires)}</span>
          <button @click=${handle(async () => { await navigator.clipboard.writeText(url); note('Collection link copied.') })}>Copy collection link</button>
          <button ?disabled=${busy} @click=${handle(() => apply('revoke', id))}>Revoke collection</button>
          <details><summary>Shared pictures</summary>
            ${members.map((key) => html`<p>${all.find((a) => a.id === key)?.name || 'Unavailable on this device'}</p>`)}
          </details>
        </div>`)}
    `
  }
  return { controls, refresh }
}
