import { html } from 'lit-html'
import { exportJSON } from './store.js'

export async function sdkPanel(ctx, bar, snippet, legacy) {
  const { runner, handle, paint, note, signal } = ctx
  let grant, data, hosted = false, pending = false
  const actions = body => runner.sdkGrants(body)
  const refresh = async () => {
    data = await actions({ action: 'list' })
    if (!data.grants.some(item => item.id === grant?.id)) grant = undefined
    show()
  }
  const issue = handle(async e => {
    if (pending) return
    const fields = new FormData(e.currentTarget)
    const endpoint = fields.get('endpoint').trim()
    const limit = Number(fields.get('limit'))
    if (hosted && !confirm('Authorize up to ' + limit + ' paid submissions to ' + endpoint +
      '? This limit counts requests. It does not cap their cost.')) return
    pending = true
    grant = undefined
    show()
    try {
      const result = await actions({ action: 'issue', endpoint, limit, cancel: fields.has('cancel'), confirmed: hosted })
      grant = { ...result, hosted }
      await refresh()
    } finally {
      pending = false
      show()
    }
  })
  function setup() {
    const port = String(data.port)
    const confirm = grant?.hosted
    const prompt = 'Mountain lake'
    return html`
      <div class="oc-panel">
        <h2>Connect a client</h2>
        <p>Set OPENFAL_SDK_TOKEN privately in your client’s environment. Use the runner port shown here.
          Every token expires when this runner exits. Never put your provider key in a client.</p>
        ${grant ? html`<div class="oc-actions">
          <button @click=${handle(async () => {
            await navigator.clipboard.writeText(grant.secret)
            note('Copied the SDK token. Save it privately before leaving this view.')
          })}>Copy new token</button>
          <button @click=${() => { grant = undefined; show() }}>Hide token</button>
          <details style="min-width:0"><summary>Reveal new token</summary><pre>${grant.secret}</pre></details>
        </div>` : ''}
        <p>From the OpenFal folder, set the port in your shell. Examples use a prompt input.
        Check your endpoint’s required fields first.</p>
        ${snippet('export OPENFAL_SDK_PORT=' + port)}
        <details>
          <summary>JavaScript · Node.js</summary>
          ${snippet('import { sdkClient } from "./runtime/sdk/client.mjs"\n' +
            'const client = await sdkClient()\nconsole.log(await client.info())\n' +
            'const job = await client.submit({ prompt: "' + prompt + '" }' + (confirm ? ', { confirmed: true }' : '') + ')\n' +
            'console.log(job.request_id)\nconsole.log(await client.wait(job.request_id, s => console.log(s.status)))')}
        </details>
        <details>
          <summary>Python and command line</summary>
          <p>Use a Python 3.11+ virtual environment and install the client packages first.</p>
          ${snippet('python3 -m pip install -r runtime/sdk/requirements.txt')}
          ${snippet('from runtime.sdk.openfal import Client\nwith Client() as client:\n' +
            '    print(client.info())\n    job = client.submit({"prompt": "' + prompt + '"}' +
            (confirm ? ', confirmed=True' : '') + ')\n    print(job.request_id)\n    print(job.get())')}
          ${snippet('python3 runtime/sdk/openfal.py info\npython3 runtime/sdk/openfal.py submit --input \'{"prompt":"' +
            prompt + '"}\'' + (confirm ? ' --confirm-hosted' : ''))}
          <p>Replace JOB_ID with the returned request ID. Use cancel instead of result to stop a waiting
            request if you granted cancellation.</p>
          ${snippet('python3 runtime/sdk/openfal.py status JOB_ID\npython3 runtime/sdk/openfal.py result JOB_ID')}
        </details>
        <details>
          <summary>MCP client configuration</summary>
          <p>Use the full path to the script. The config omits the SDK token.
            Set OPENFAL_SDK_TOKEN separately in the private MCP environment.</p>
          <form class="oc-form" @submit=${handle(e => {
            const path = new FormData(e.currentTarget).get('path').trim()
            if (!/^(?:[A-Za-z]:[\\/]|\/)(?:[^\r\n]*[\\/])?runtime[\\/]mcp\.mjs$/.test(path))
              throw Error('Use an absolute path ending in runtime/mcp.mjs.')
            exportJSON({ mcpServers: { openfal: {
              command: 'node', args: [path], env: { OPENFAL_SDK_PORT: port },
            } } }, 'openfal-mcp')
          })}>
            <label>Absolute script path<input required name="path" placeholder="/path/to/OpenFal/runtime/mcp.mjs" /></label>
            <button>Download scoped config</button>
          </form>
          <p>Use endpoints to inspect the grant, then submit with an input object.
            Use the returned ID with status, result or cancel. Hosted submissions require explicit confirmation.</p>
          ${snippet(JSON.stringify({ name: 'submit', arguments: { input: { prompt }, confirmed: !!confirm } }, null, 2))}
        </details>
        <p>Hosted use requires confirmation on each submission. After reviewing the price, set
          confirmed to true in JavaScript or MCP, confirmed=True in Python, or add --confirm-hosted
          on the command line. If a connection drops, check info for an existing job before submitting again.</p>
      </div>`
  }
  function show() {
    if (signal.aborted) return
    paint(html`${bar}
      <h2>SDK access</h2>
      <p>Grant access to one endpoint and only the jobs made with this token. The same token
        works with JavaScript, Python, the command line and MCP.</p>
      ${!data ? html`<button @click=${runner.open}>Connect to manage access</button>` : html`
        <form class="oc-form" @submit=${issue}>
          <label>Destination<select ?disabled=${pending} @change=${e => {
            hosted = e.target.value === 'hosted'
            show()
          }}>
            <option value="local">Local deployment</option><option value="hosted">Hosted model</option>
          </select></label>
          ${hosted ? html`
            <label>Hosted endpoint<input name="endpoint" required maxlength="250" placeholder="owner/app/path" /></label>
            <p>Inputs and files go to the model provider and may incur charges.
              ${runner.status.providers.includes('fal') ? '' : 'Configure FAL_KEY on the runner first.'}
              <a href="#sandbox">Check model pricing →</a></p>`
          : data.apps.length ? html`<label>Local endpoint<select name="endpoint">
              ${data.apps.map(a => html`<option>${a}</option>`)}
            </select></label>` : html`<a href="#deployments">Deploy a local endpoint first →</a>`}
          <label>Submission limit<input type="number" name="limit" min="1" max="100" value="1" required /></label>
          <label><input type="checkbox" name="cancel" /> Allow cancellation of this token’s jobs</label>
          <button class="oc-main" ?disabled=${pending || (hosted ? !runner.status.providers.includes('fal') : !data.apps.length)}>
            Create SDK token
          </button>
        </form>
        ${setup()}
        <div class="oc-title"><h2>Active tokens</h2><button @click=${handle(refresh)}>Refresh grants</button></div>
        ${data.grants.length ? data.grants.map(item => html`
          <section class="oc-panel" style="overflow-wrap:anywhere">
            <div class="oc-title"><h3>${item.endpoint}</h3><button @click=${handle(async () => {
              await actions({ action: 'revoke', id: item.id })
              await refresh()
            })}>Revoke token</button></div>
            <p>${item.id.slice(0, 8)} · ${item.used} of ${item.limit} used · ${item.cancel ? 'Can cancel' : 'Cannot cancel'}</p>
            ${item.requests.map(id => item.local
              ? html`<p><a href=${'#local/' + id}>${id} →</a></p>`
              : html`<button @click=${() => ctx.recover(item.endpoint, id)}>Inspect ${id}</button>`)}
          </section>`) : html`<p>No active SDK tokens.</p>`}
      `}
      <details><summary>Local MCP pairing and catalog tools</summary>${legacy}</details>`)
  }
  if (runner.status) await refresh()
  else show()
}
