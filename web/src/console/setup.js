import { html, nothing } from 'lit-html'
import { automatic, displayName } from '../model-choice.js'
import { tile } from './activity.js'
import { releaseTools } from './release-tools.js'
import { cloudMachines } from './cloud-machines.js'
import { computeMetrics } from './compute-metrics.js'
import { assistantSetup } from './assistant-setup.js'
import './setup.css'

const amount = (value) => Number.isFinite(value) ? value + ' GB' : 'Unknown'

function calculator(handle) {
  return html`<section class="oc-panel" aria-label="Rental calculator" data-plan>
    <h2>GPU rental calculator</h2>
    <p>Enter the rate you were offered and include idle time. This estimate excludes storage, fees and taxes.</p>
    <form class="oc-actions" @input=${(e) => { e.currentTarget.querySelector('output').value = '' }}
      @submit=${handle((e) => {
        const { rate, minutes, count } = e.target.elements
        const total = rate.valueAsNumber * minutes.valueAsNumber * count.valueAsNumber / 60
        if (!Number.isFinite(total)) throw Error('Check the hourly rate and rental time.')
        e.target.querySelector('output').value = '$' + total.toFixed(3) + ' estimated'
      })}>
      <label>USD per hour per machine
        <input name="rate" placeholder="USD per hour" required type="number" min="0" step="any" />
      </label>
      <label>Minutes
        <input name="minutes" placeholder="Minutes" type="number" min="1" required />
      </label>
      <label>Machines
        <input name="count" type="number" min="1" value="1" required />
      </label>
      <button>Estimate</button><output aria-live="polite"></output>
    </form>
  </section>`
}

export function setup(ctx, { bar, snippet }) {
  if (ctx.view === 'mcp') return assistantSetup(ctx, bar, snippet)
  const { paint, runner, handle, note, root, signal } = ctx
  const status = runner.status
  const recommended = automatic(status)
  const diagnostics = handle(async (e) => {
    const button = e.currentTarget
    button.disabled = true
    note('Checking the queue and making a temporary preview without a model…')
    try {
      const test = await runner.checkComfy()
      note('ComfyUI returned a ' + test.width + ' × ' + test.height + ' PNG in ' +
        (test.elapsed / 1000).toFixed(2) + ' seconds.')
    } finally {
      button.disabled = false
    }
  })
  const jump = (label, selector) => html`<button @click=${() => {
    const heading = root.querySelector(selector + ' h2')
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
    heading.scrollIntoView({ block: 'start' })
  }}>${label}</button>`
  paint(html`<div class="oc-setup">
    ${bar}
    <p>Check what this computer can run, compare rental costs or prepare a Google Colab notebook.</p>
    <nav class="oc-actions" aria-label="Compute options">
      ${jump('This computer', '[data-device]')}
      ${jump('Rental estimate', '[data-plan]')}
      ${jump('Cloud GPUs', '[data-cloud-machines]')}
      ${jump('Hosted compute', '[aria-label="Hosted compute"]')}
      ${jump('Colab notebook', '[data-notebook]')}
    </nav>
    <section class="oc-panel" data-device>
      <h2>This computer</h2>
      ${status ? html`
        <div class="oc-stats">
          ${tile('Device', status.gpu || 'Unknown')}
          ${tile('Memory', amount(status.memoryGB), status.unified ? 'Shared memory'
            : Number.isFinite(status.vramGB) ? amount(status.vramGB) + ' video memory' : '')}
          ${tile('Free space', amount(status.diskGB))}
          ${tile('ComfyUI', status.comfy ? 'Online' : 'Offline')}
        </div>
        ${recommended ? html`<h3>${displayName(recommended.name)}</h3>` : nothing}
        <p>${status.reason || 'Choose a local image model to try it here.'}</p>
        <div class="oc-actions">
          <button class="oc-main" @click=${runner.open}>
            ${recommended && !recommended.installed && status.comfy && status.diskGB != null
              ? 'Review ' + recommended.gb + ' GB download' : 'Review local setup'}
          </button>
          ${recommended?.url?.startsWith('https://huggingface.co/')
            ? html`<a href=${recommended.url} target="_blank" rel="noreferrer">Model license · ${recommended.license} ↗</a>`
            : nothing}
          <button @click=${handle(async () => {
            note('Checking this computer…')
            await runner.refresh()
            // A successful status response remounts this screen.
            if (!signal.aborted) note('Could not refresh this computer. Open runner settings and reconnect.')
          })}>Refresh hardware</button>
          ${status.comfy ? html`<button @click=${diagnostics}>Test ComfyUI</button>` : nothing}
        </div>
        ${status.installing ? html`<p>Downloading the selected model…</p>
          <progress aria-label="Model download" max="100" value=${status.progress}></progress>` : nothing}
        ${status.error ? html`<p role="alert">${status.error}</p>` : nothing}
      ` : html`
        <p>Connect the local app to see your available memory and models. For a quick example, create a landscape in this browser.</p>
        <div class="oc-actions">
          <button class="oc-main" @click=${runner.open}>Check this computer</button>
          <a href="#playground/browser">Try a landscape →</a>
        </div>
        <details><summary>Advanced · start the local runner</summary>
          <p>Run these commands in your OpenFal folder, then enter the pairing token in Connect runner.</p>
          ${snippet('npm ci --prefix runtime\nnode runtime/server.mjs')}
        </details>
      `}
    </section>
    ${releaseTools(ctx).installed}
    ${calculator(handle)}
    <section class="oc-panel" aria-label="Cloud GPUs" data-cloud-machines></section>
    ${computeMetrics(ctx)}
    <section class="oc-panel" data-notebook>
      <h2>Google Colab</h2>
      <p>Use a private Google session to run a notebook. You need a Google account. GPU availability and charges vary.</p>
      <div class="oc-actions">
        <a class="oc-main" href="#colab">Choose model and prepare a notebook →</a>
        <a href="./Studio-Colab.ipynb" download>Download notebook</a>
        <a href="https://colab.research.google.com/" target="_blank" rel="noreferrer">Open Colab ↗</a>
      </div>
    </section>
  </div>`)
  return cloudMachines(ctx)
}
