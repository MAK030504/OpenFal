import { html, nothing, render } from 'lit-html'
import { download } from './store.js'
import { groups, selection, label, fieldType, parseFields, initialBody } from './platform-fields.js'
import './platform.css'

const names = {
  models: 'Models', assets: 'Assets', workflows: 'Workflows', storage: 'Storage',
  serverless: 'Apps and logs', compute: 'Compute', keys: 'Access keys', account: 'Account',
  organization: 'Organization', meta: 'Network information',
}
const actions = {
  getMeta: 'Show webhook addresses', getModels: 'Search models', serverlessLogsStream: 'Watch logs',
  serverlessFlushAppQueue: 'Clear the queue', deleteComputeInstance: 'Terminate instance',
  createApiKey: 'Create access key', deleteApiKey: 'Delete key (deprecated)', revokeApiKey: 'Revoke key',
}
const title = op => actions[op.id] || label(op.id)
const json = data => JSON.stringify(data, null, 2)

function field({ name, schema, required }, op) {
  const type = fieldType(schema)
  const options = schema.enum || (type === 'boolean' && ['true', 'false'])
  const suggestion = schema.format || (schema.anyOf?.[0]?.format === 'date-time' ? 'YYYY-MM-DD' : '')
  const preset = name === 'Idempotency-Key' ? crypto.randomUUID() :
    op.id === 'getModels' && name === 'limit' ? '10' : ''
  const numeric = ['integer', 'number'].includes(type)
  return html`<label>${label(name)}${required ? ' *' : ''}
    ${options ? html`<select name=${name} ?required=${required}>
      <option value="">${required ? 'Choose' : 'Default'}</option>
      ${options.map(o => html`<option>${o}</option>`)}
    </select>` : type === 'array' ?
      html`<textarea rows="2" name=${name} ?required=${required} placeholder="One value per line"></textarea>` :
      html`<input name=${name} value=${preset} placeholder=${suggestion} ?required=${required}
        type=${numeric ? 'number' : 'text'} step=${type === 'integer' ? '1' : 'any'}
        min=${schema.minimum ?? nothing} max=${schema.maximum ?? nothing} />`}
  </label>`
}

function fileBody(file) {
  if (!file?.size || file.size > 11 * 1024 ** 2) throw Error('Choose a nonempty file up to 11 MiB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(Error('Select the file again.'))
    reader.onload = () => resolve({ name: file.name, base64: reader.result.split(',')[1] })
    reader.readAsDataURL(file)
  })
}

export function platform({ id, runner, paint, root, handle, signal, note }) {
  const op = selection(id)
  const group = op.path.split('/')[1]
  const fields = op.params.filter(p => p.place !== 'header')
  const headers = op.params.filter(p => p.place === 'header')
  const requiresKey = op.auth && !runner.status?.providers?.includes('fal')
  const change = op.method !== 'GET' && !['serverlessLogsStream', 'serverlessLogsHistory', 'estimatePricing', 'signStorageFileUrl'].includes(op.id)
  const hasFile = op.input === 'multipart/form-data'
  const go = event => { location.hash = 'platform/' + event.target.value }
  let pending

  function show(content) {
    if (!signal.aborted) render(content, root.querySelector('.pa-response'))
  }
  function clear() {
    show(html`<p>Results appear here. Only downloads you choose are saved.</p>`)
  }
  async function display(response, form) {
    const status = html`<span class="oc-pill" data-state="completed">HTTP ${response.status}</span>`
    if (!response.ok) {
      const details = await response.json().catch(() => ({}))
      throw Error(details.error || 'Request failed. Check your connection and try again.')
    }
    if (response.status === 204 || !response.body) return show(html`${status}<p>Request completed.</p>`)
    if (op.type === 'text/event-stream') {
      let logs = ''
      const view = () => html`${status}<pre>${logs || 'Waiting for log entries…'}</pre>`
      show(view())
      try {
        for await (const part of response.body.pipeThrough(new TextDecoderStream())) {
          logs = (logs + part).slice(-100000)
          show(view())
        }
      } finally {
        show(html`${view()}<p>Stream ended. Showing up to the last 100,000 characters.</p>
          ${logs && html`<button @click=${() => download(new Blob([logs]), 'logs.txt')}>Save logs</button>`}`)
      }
      return
    }
    const blob = await response.blob()
    if (signal.aborted) return
    const binary = op.type === 'application/octet-stream'
    const ext = binary ? 'bin' : op.type === 'text/csv' ? 'csv' : op.type === 'application/json' ? 'json' : 'txt'
    const text = binary ? '' : await blob.text()
    const result = text && ext === 'json' ? JSON.parse(text) : undefined
    if (op.id === 'createApiKey') {
      // Only a newly issued credential may be copied. Never render it in history or a downloadable log.
      if (!result?.key) throw Error('No new key returned. Check the key list before retrying.')
      return show(html`${status}<p>Copy your new key now. Leaving this screen clears it.</p>
        <button @click=${handle(async () => {
          await navigator.clipboard.writeText(result.key)
          note('Key copied. Store it privately.')
        })}>Copy new key</button> <button @click=${clear}>Clear key</button>`)
    }
    const filename = binary ? form.elements.namedItem('file').value.split('/').pop() : op.id + '.' + ext
    const cursor = form.elements.namedItem('cursor')
    show(html`<div class="oc-actions">${status}
      <button @click=${() => download(blob, filename)}>Save ${binary ? 'file' : ext.toUpperCase()}</button>
      ${result?.next_cursor && cursor ? html`<button @click=${() => {
        cursor.value = result.next_cursor
        form.requestSubmit()
      }}>Next page</button>` : nothing}
      <button @click=${clear}>Clear</button></div>
      ${binary ? html`<p>${blob.size.toLocaleString()} bytes ready.</p>` :
        html`<pre>${result ? json(result) : text}</pre>`}`)
  }

  async function submit(event) {
    if (pending) return
    const form = event.currentTarget
    const values = new FormData(form)
    const params = parseFields(op.params, values)
    const request = { operation: op.id, params }
    if (hasFile) request.body = await fileBody(values.get('upload'))
    else if (op.body) {
      try { request.body = JSON.parse(values.get('payload')) }
      catch { throw Error('Check the JSON for missing quotes, commas or brackets.') }
    }
    if (pending || signal.aborted) return
    if (change && !confirm(title(op) + ' on your hosted account?\n' + json(params) +
      '\nThis changes live data and may be irreversible.')) return
    if (op.method !== 'GET') request.confirm = true
    pending = new AbortController()
    const stop = root.querySelector('.pa-stop')
    stop.hidden = false
    form.querySelector('fieldset').disabled = true
    show(html`<p>Waiting for the service…</p>`)
    try {
      const response = await runner.platform(request, AbortSignal.any([signal, pending.signal]))
      await display(response, form)
      const key = form.elements.namedItem('Idempotency-Key')
      if (key) key.value = crypto.randomUUID()
    } catch (error) {
      const detail = pending.signal.aborted ? 'Stopped waiting.' :
        error instanceof TypeError ? 'Connection interrupted.' : error.message
      if (op.type !== 'text/event-stream' || !root.querySelector('.pa-response pre')) clear()
      note(detail + (change ? ' Check the account before sending again.' : ''))
    } finally {
      pending = null
      stop.hidden = true
      form.querySelector('fieldset').disabled = false
    }
  }

  paint(html`<div class="oc-title"><h1>Hosted API</h1><span class="oc-pill">api.fal.ai</span></div>
    <p>Search hosted models or manage your account through your computer. Try searching for “upscale”.</p>
    <div class="oc-actions pa-select">
      <label>Area<select @change=${go}>${Object.entries(names).map(([value, text]) =>
        html`<option value=${value} ?selected=${value === group}>${text}</option>`)}</select></label>
      <label>Action<select @change=${go}>${groups.get(group).map(item =>
        html`<option value=${item.id} ?selected=${op === item}>${title(item)}</option>`)}</select></label>
    </div>
    <div class="pa-layout">
      <form class="oc-form" autocomplete="off" @submit=${handle(submit)}>
        <fieldset>
          <h2>${title(op)}</h2>
          ${requiresKey ? html`<p>Requires your own fal key. Close the local app, open <b>Start with provider</b>,
            choose fal and enter the key in the private prompt. Reconnect here.</p>` :
            html`<p>${op.auth ? 'Uses your connected account.' : 'Public data. No provider key needed.'}
            ${change ? 'You’ll review the change before it is sent.' : ''}</p>`}
          ${fields.length ? html`<div class="pa-fields">${fields.map(p => field(p, op))}</div>` : nothing}
          ${hasFile ? html`<label>File up to 11 MiB<input type="file" name="upload" required /></label>`
            : op.body ? html`<label>Request body (JSON)<textarea name="payload" spellcheck="false"
              rows="9" required .value=${json(initialBody(op))}></textarea></label>` : nothing}
          <details>
            <summary>Advanced</summary>
            <pre>${op.method} ${op.path}</pre>
            <p>${op.scopes.length ? 'Permissions required · ' + op.scopes.join(', ') :
              op.auth ? 'A valid account key is required.' : 'This request sends no provider credentials.'}</p>
            ${headers.map(p => field(p, op))}
            ${headers.length ? html`<small>Keep this identifier for a retry of the same request only.</small>` : nothing}
            ${op.body && !hasFile ? html`<details><summary>Allowed fields</summary><pre>${json(op.body)}</pre></details>` : nothing}
            ${op.auth ? html`<p>For a manual runner, configure FAL_KEY before startup. Never paste it into this form.</p>` : nothing}
          </details>
          ${!runner.status || requiresKey ? html`<button type="button" class="oc-main"
            @click=${() => runner.open(true)}>Connect runner</button>` :
            html`<button class="oc-main" type="submit">${change ? 'Review change' : title(op)}</button>`}
        </fieldset>
      </form>
      <section class="oc-panel"><div class="oc-title"><h2>Response</h2><button class="pa-stop"
        hidden @click=${() => pending?.abort()}>Stop waiting</button></div>
        <div class="pa-response"></div>
      </section>
    </div>`)
  clear()
}
