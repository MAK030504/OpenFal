import { html, render } from 'lit-html'
import { saveAsset } from './store.js'

export function releaseTools({ runner, handle, note, signal }) {
  const panel = document.createElement('div')
  let pending
  function show({ image, prompt, width, height, elapsed, rev, name }, model) {
    if (signal.aborted) return
    const source = rev ? name + ' v' + rev : model
    render(html`<div class="oc-panel">
      <h3>${source} · ${width} × ${height} · ${(elapsed / 1000).toFixed(2)} s</h3>
      <p>${prompt}</p>
      <img style="display:block;max-width:100%;max-height:360px" alt=${prompt} src=${image} />
      <div class="oc-actions">
        <button class="oc-main" @click=${handle(async () => {
          const id = await saveAsset(image, prompt, source)
          if (!signal.aborted) location.hash = 'assets/' + id
        })}>Save sample to assets</button>
        <a download=${'sample.' + image.split('/')[1].split(';')[0]} href=${image}>Download sample</a>
        <button @click=${() => render(null, panel)}>Close sample</button>
      </div>
    </div>`, panel)
    panel.scrollIntoView({ block: 'nearest' })
  }
  const reopen = (name, rev) => handle(async () => {
    if (pending) throw Error('Wait for the current check to finish.')
    show(await runner.control({ action: 'releaseSample', name, rev }))
  })
  async function check(body, targets) {
    if (pending) throw Error('A sample is already running. Wait for it to finish.')
    const ticket = (pending = crypto.randomUUID())
    render(html`<div class="oc-panel" role="status">
      <p>Creating and checking the sample on ${targets?.join(', ') || 'this computer'}…</p>
      <button @click=${handle(async (event) => {
        const button = event.currentTarget
        await runner.control({ action: 'cancelCheck', ticket })
        button.disabled = true
        note('Stopping this sample. Check the local queue before starting another render.')
      })}>Cancel check</button>
    </div>`, panel)
    panel.scrollIntoView({ block: 'nearest' })
    try {
      const saved = await runner.control({ ...body, ticket })
      if (body.action === 'testModel') show(saved, body.model)
      else render(null, panel)
      return saved
    } catch (error) {
      render(null, panel)
      throw error
    } finally {
      pending = undefined
    }
  }
  const models = runner.status?.models || []
  const installed = html`<div class="oc-panel">
    <h2>Try an installed model</h2>
    ${models.length ? html`<p>Make a square picture with the selected model and keep or download the result.</p>
      <form class="oc-form" @submit=${handle((event) =>
        check({ action: 'testModel', ...Object.fromEntries(new FormData(event.target)) }))}>
        <label>Installed model<select name="model" required>
          ${models.map((model) => html`<option>${model}</option>`)}
        </select></label>
        <label>Sample prompt<input name="prompt" required maxlength="1500" value="A red boat on a quiet lake at sunrise" /></label>
        <button class="oc-main">Run model check</button>
      </form>` : html`<p>Connect a local image model to make a test picture.</p>
      <button class="oc-main" @click=${runner.open}>Choose model</button>`}
    ${panel}
  </div>`
  return { panel, check, reopen, installed }
}
