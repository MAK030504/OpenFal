import { html, nothing } from 'lit-html'
import { when } from './store.js'

export async function keys({ runner, paint, note, handle, signal }, bar) {
  let data, issued, busy = false
  const providers = runner.status?.providers?.filter(id => id !== 'comfyui') || []
  const start = 'npm ci --prefix runtime\nnode runtime/server.mjs'
  const links = html`<div class="oc-actions">
    <a href="#teams">Team members and access →</a>
    <a href="#platform/keys">Hosted keys →</a>
    <a href="#compute">Hardware and setup →</a>
  </div>`
  const setup = html`<section class="oc-panel">
    <h2>Provider keys</h2>
    <p>To use a hosted model, set its provider key on the runner. Connect here to check which providers are ready.</p>
    ${runner.status ? html`<p>Configured providers · ${providers.join(', ') || 'None'}</p>` : nothing}
    <div class="oc-actions">
      <button class=${runner.status ? '' : 'oc-main'} @click=${() => runner.open(true)}>
        ${runner.status ? 'Check runner setup' : 'Connect this computer'}
      </button>
      <a href="https://github.com/imagine-art/OpenFal#provider-keys" target="_blank" rel="noopener noreferrer">How to set up provider keys ↗</a>
    </div>
    ${runner.status ? nothing : html`<details>
      <summary>Advanced · Start the runner from the repository</summary>
      <pre>${start}</pre>
      <button @click=${handle(() => copy(start, 'Commands'))}>Copy commands</button>
    </details>`}
  </section>`
  const intro = html`${bar}<p>Give an app permission to send jobs to one local deployment, such as a landscape generator.</p>`
  if (!runner.status) return paint(html`${intro}${setup}${links}`)
  signal.addEventListener('abort', () => { issued = undefined }, { once: true })

  async function copy(text, label) {
    try {
      await navigator.clipboard.writeText(text)
      note(label + ' copied.')
    } catch {
      note('Copying is blocked. ' + (issued && !issued.visible ? 'Reveal the key, then select it and copy it manually.' : 'Select the text and copy it manually.'))
    }
  }
  async function refresh() {
    try {
      data = await runner.control({ action: 'summary' })
    } catch (error) {
      data = undefined
      note('Could not load keys. Check your runner, then refresh the list. ' + error.message)
    }
  }
  function action(task) {
    return handle(async event => {
      if (busy) return
      busy = true
      try {
        const pending = task(event)
        show()
        await pending
      } finally {
        busy = false
        show()
      }
    })
  }
  async function issue(event) {
    if (issued) return
    const form = event.currentTarget
    const fields = new FormData(form)
    const label = fields.get('label').trim()
    if (!label) throw Error('Give the key a label so you can identify it later.')
    const name = fields.get('name')
    const { secret } = await runner.control({ action: 'issue', label, name })
    if (signal.aborted) return
    issued = { secret, label, name, visible: false }
    form.reset()
    show()
    await refresh()
  }
  async function revoke(key) {
    if (!confirm('Revoke “' + key.label + '” for ' + key.name + '? Apps using this key will lose access immediately.')) return
    await runner.control({ action: 'revoke', id: key.id })
    if (signal.aborted) return
    issued = undefined
    note('Key revoked.')
    await refresh()
  }
  function newKey() {
    if (!issued) return nothing
    return html`<section class="oc-panel">
      <h2>Save your new key</h2>
      <p>${issued.label} · ${issued.name}</p>
      <p>Copy this key now. Leaving this page or discarding the value removes it from view forever. The key stays active until revoked or the runner stops.</p>
      ${issued.visible ? html`<code>${issued.secret}</code>` : nothing}
      <div class="oc-actions">
        <button class="oc-main" @click=${handle(() => copy(issued.secret, 'Key'))}>Copy key</button>
        ${issued.visible ? nothing : html`<button @click=${() => { issued.visible = true; show() }}>Reveal key</button>`}
        <button @click=${() => { issued = undefined; note(''); show() }}>Discard value</button>
      </div>
    </section>`
  }
  function create() {
    const unavailable = busy || !data.apps.length || !!issued
    return html`<section class="oc-panel">
      <h2>Local keys</h2>
      <p>Each key can only submit jobs to the selected deployment. It expires when this runner stops.</p>
      ${data.apps.length ? nothing : html`<p><a href="#deployments">Create a deployment</a> before issuing a key.</p>`}
      <form class="oc-form" @submit=${action(issue)}>
        <label>Deployment
          <select name="name" required ?disabled=${unavailable}>
            ${data.apps.map(app => html`<option value=${app.name}>${app.name}${app.paused ? ' (paused)' : ''}</option>`)}
          </select>
        </label>
        <label>Key label
          <input name="label" placeholder="Key label" maxlength="64" required ?disabled=${unavailable} />
        </label>
        <button class="oc-main" ?disabled=${unavailable}>Create key</button>
      </form>
    </section>`
  }
  function show() {
    if (signal.aborted) return
    paint(html`${intro}${data ? create() : nothing}${newKey()}
      <div class="oc-title"><h2>Active keys</h2>
        <button ?disabled=${busy} @click=${action(refresh)}>Refresh keys</button>
      </div>
      ${!data ? html`<p>${busy ? 'Loading keys…' : 'The key list is unavailable.'}</p>`
        : !data.keys.length ? html`<p>No active keys on this runner.</p>`
        : data.keys.map(key => html`<div class="oc-entry">
            <b>${key.label}</b><span>${key.name} · Submit only</span>
            <span>Created ${when(key.created)}</span>
            <span>Last used ${key.lastUsed ? when(key.lastUsed) : 'Never'}</span>
            <button ?disabled=${busy || !!issued} @click=${action(() => revoke(key))}>Revoke</button>
          </div>`)}
      ${setup}${links}`)
  }
  await action(refresh)()
}
