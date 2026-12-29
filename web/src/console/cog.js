import { html, nothing, render } from 'lit-html'
import { addControl } from '../models/field-controls.js'
import { attachField, resultActions, validateUpload } from '../models/attachments.js'
import { fieldSpec, parseField, readOperation, validateInput } from '../models/schema.js'
import { exportJSON } from './store.js'
import './cog.css'

const health = {
  STARTING: 'The model is loading. Check again after startup.',
  BUSY: 'All workers are busy. Check again when a request finishes.',
  SETUP_FAILED: 'Startup failed. Check the worker logs and model files.',
  UNHEALTHY: 'The model failed its health check. Inspect the worker logs.',
  DEFUNCT: 'The model stopped responding. Review the logs and restart its worker.',
}

// Reuse the playground controls. Only the predictor's input object is editable.
// Callback URLs, output destinations and the surrounding request stay private.
function controls({ input, examples = [], schema = fieldSpec(input.properties?.input || { type: 'object' }) }) {
  const node = document.createElement('div')
  node.className = 'cog-fields'
  const fields = Object.entries(schema.properties || {}).map(([k, raw]) => {
    const spec = fieldSpec(raw)
    const choices = spec.enum || (spec.type === 'boolean' && [true, false])
    const label = document.createElement('label')
    const required = schema.required?.includes(k)
    label.textContent = (spec.title || k.replaceAll('_', ' ')) + (required ? ' *' : '')
    const el = document.createElement(choices ? 'select' : spec.type === 'string' ? 'textarea' : 'input')
    if (choices) {
      el.add(new Option('Use default', ''))
      for (const item of choices) el.add(new Option(String(item), String(item)))
    } else if (['integer', 'number'].includes(spec.type)) {
      el.type = 'number'
      el.step = spec.type === 'integer' ? '1' : 'any'
      if (spec.minimum != null) el.min = spec.minimum
      if (spec.maximum != null) el.max = spec.maximum
    }
    const value = spec.default ?? spec.example ?? examples[0]?.input?.[k]
    if (value != null) el.value = typeof value === 'object' ? JSON.stringify(value) : String(value)
    el.placeholder = spec.description || k
    label.append(el)
    node.append(label)
    const field = { el, k, raw, spec }
    attachField(field, label) || addControl(field, label)
    return field
  })
  function read() {
    const values = Object.create(null)
    for (const { k, spec, el } of fields) {
      if (!el.value) continue
      try { values[k] = parseField(spec, el.value) }
      catch { throw Error('Check the value for ' + k + '.') }
    }
    validateUpload(node, values)
    return input ? validateInput(input, { input: { ...values } }).input : validateInput(schema, { ...values })
  }
  return { node, read }
}

// Match the included runner's two parameters. Use a bounded picture size
// and radius for the CPU example. Other predictors supply their own schema.
function blurControls() {
  const schema = {
    type: 'object', required: ['image'],
    properties: {
      image: { type: 'string', title: 'Picture', description: 'Upload a PNG or JPEG below' },
      blur: { type: 'number', title: 'Blur radius', default: 5, minimum: 0, maximum: 100 },
    },
  }
  const form = controls({ schema })
  form.node.querySelector('input[type=file]').accept = 'image/png,image/jpeg'
  form.node.querySelector('textarea').readOnly = true
  return form
}

function output(result) {
  const files = []
  const text = JSON.stringify(result.output, (_, item) => {
    if (typeof item !== 'string' || files.length >= 32) return item
    const data = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,/i.exec(item)
    if (data) {
      const mime = data[1]
      const image = /^image\/(png|jpeg|webp)$/.test(mime)
      files.push(html`<div>
        ${image ? html`<img src=${item} alt="Prediction output" />` :
          mime.startsWith('audio/') ? html`<audio controls src=${item}></audio>` :
          mime.startsWith('video/') ? html`<video controls src=${item}></video>` : mime}
        ${resultActions(item, image ? 'img' : 'file')}
      </div>`)
      return 'File ' + files.length + ' · ' + mime
    }
    if (/^https:\/\//i.test(item))
      files.push(html`<a href=${item} target="_blank" rel="noreferrer">Open hosted file ${files.length + 1} ↗</a>`)
    return item
  }, 2)
  return html`<div class="cog-output">
    ${files}
    <pre>${text.length > 6000 ? text.slice(0, 6000) + '… Download the full result below.' : text}</pre>
    ${Number.isFinite(result.metrics?.predict_time) ? html`<p>Model time · ${result.metrics.predict_time} seconds</p>` : nothing}
    <button @click=${() => exportJSON(result, 'prediction')}>Download full result</button>
  </div>`
}

export async function cogPanel({ call, handle, signal }) {
  const host = document.createElement('div')
  host.className = 'oc-panel cog-panel'
  let services = [], selected, job, form, preview, timer, busy = '', message = ''
  const send = (operation, options) => call('predictor', { operation, id: selected?.id, ...options })
  const pending = () => job && ['waiting', 'stopping'].includes(job.state)
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })

  function perform(title, work) {
    return handle(async event => {
      if (busy || signal.aborted) return
      clearTimeout(timer)
      busy = title
      message = ''
      try {
        const task = work(event)
        draw()
        await task
      } catch (error) {
        message = error.message
      } finally {
        busy = ''
        draw()
      }
    })
  }
  function update(next) {
    job = selected.job = next
    preview = job?.result ? output(job.result) : nothing
  }
  function choose(service) {
    selected = service
    form = service?.example ? blurControls() : undefined
    preview = undefined
    job = service?.job
  }
  const status = perform('Checking the prediction…', async () => update(await send('status', { ticket: job.ticket })))
  const refresh = perform('Reading configured models…', async () => {
    const list = await send('list')
    services = list.services
    choose(services.find(s => s.id === selected?.id) || services.find(s => s.job) || services[0])
    if (job) update(await send('status', { ticket: job.ticket }))
  })
  const inspect = perform('Checking the model and loading its settings…', async () => {
    const result = await send('inspect', { confirm: selected.id })
    if (result.status !== 'READY') {
      form = undefined
      message = health[result.status] || 'No model status received. Check the service address.'
    } else form = controls(readOperation(result.schema, '/predictions'))
  })
  const submit = perform('Submitting your prediction…', async () => {
    const input = form.read()
    if (selected.example && !/^data:image\/(png|jpeg);base64,/.test(input.image))
      throw Error('Upload a PNG or JPEG to try the local blur.')
    const question = selected.example ? 'Run the blur example with Docker on the paired computer? Cog may download software.' :
      'Send these inputs to ' + selected.id + '? Its operator may charge for this run.'
    if (!confirm(question + (job ? ' This replaces the last result.' : ''))) return
    update(await send('run', { input, ticket: job?.ticket, confirm: selected.id }))
  })
  const cancel = perform('Requesting cancellation…', async () => update(await send('cancel', { ticket: job.ticket })))
  const clear = perform('Removing the result…', async () => {
    if (!confirm('Remove this request and its result from the runner? Downloaded files and saved assets will stay.')) return
    await send('clear', { ticket: job.ticket })
    update(undefined)
  })
  function draw() {
    if (signal.aborted) return
    render(html`
      <h2>Custom model</h2>
      <p>Run an existing prediction service and save its output. Loading a model can start a worker and incur charges.</p>
      <div class="oc-actions">
        ${selected ? html`<label>Approved model<select ?disabled=${!!busy} @change=${perform('Opening model…', async event => {
          choose(services.find(s => s.id === event.target.value))
          if (job) update(await send('status', { ticket: job.ticket }))
        })}>${services.map(s => html`<option value=${s.id} ?selected=${s === selected}>${s.example ? 'Blur a picture · local example' : s.id}</option>`)}</select></label>` : nothing}
        <button ?disabled=${!!busy} @click=${refresh}>Refresh list</button>
        ${!selected ? html`<p>Add a model under Advanced below to begin.</p>` :
          selected.missingToken ? html`<p>Set this model’s access token on the paired computer. See Advanced below.</p>` :
            !form && !pending() ? html`<button class="oc-main" ?disabled=${!!busy} @click=${inspect}>Load model settings</button>` : nothing}
      </div>
      <p role="status">${busy || message}</p>
      ${form ? html`<form @submit=${submit}>
        ${selected.example ? html`<p>Use a PNG or JPEG up to 4 megapixels and 10 MiB.
          A radius of 5 gives a soft blur. The first run builds a CPU container using Cog and Docker.
          Software downloads and memory use depend on your Docker setup. No model weights are needed.</p>` : nothing}
        ${form.node}
        <p>Required fields have a star. Files and text go to ${selected.example ? 'your paired computer' : selected.id} only when you run.</p>
        <button class="oc-main" ?disabled=${!!busy || pending()}>Run prediction</button>
      </form>` : nothing}
      ${job ? html`<div class="oc-entry">
        <span>${pending() ? job.state === 'waiting' ? job.stage || 'Waiting for the model' : 'Stopping the prediction' : job.state}
          · ${new Date(job.started).toLocaleString()}</span>
        ${pending() ? html`<button ?disabled=${!!busy || job.state === 'stopping'} @click=${cancel}>Cancel prediction</button>` :
          html`<button ?disabled=${!!busy} @click=${clear}>Clear result</button>`}
      </div>
      ${job.message ? html`<p role="alert">${job.message}</p>` : nothing}
      ${preview}
      <p>The runner keeps the latest result for 30 minutes or until it restarts.</p>` : nothing}
    `, host)
    if (!busy && !message && pending()) timer = setTimeout(status, 1500)
  }
  await refresh()
  return host
}
