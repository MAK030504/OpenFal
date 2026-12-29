import { html, render, nothing } from 'lit-html'
import { repeat } from 'lit-html/directives/repeat.js'

const rate = cents => '$' + (cents / 100).toFixed(2) + '/hour'
const setup = html`<details>
  <summary>Advanced · Set up Lambda Cloud</summary>
  <p>Save a public access key in your
    <a href="https://docs.lambda.com/products/instances/importing-generating-ssh-key/" target="_blank" rel="noreferrer">Lambda workspace ↗</a>.
    On the computer running OpenFal, set LAMBDA_API_KEY to your
    <a href="https://cloud.lambda.com/api-keys" target="_blank" rel="noreferrer">Lambda API key ↗</a>.
    Keep the key off this page. For permission to rent and terminate, also set LAMBDA_MCP_ALLOW_WRITE=1.
    Restart the runner and reconnect here.</p>
</details>`

export function cloudMachines({ root, runner, signal, handle, note }) {
  const el = root.querySelector('[data-cloud-machines]')
  const access = runner.status?.lambda
  let choices, machine, region, ssh, quote, machines, page, latest, busy = ''
  let draft = {}
  const call = (action, fields = {}) => runner.gpu({ action, ...fields }, signal)
  const run = (label, work) => handle(async e => {
    if (busy || signal.aborted) return
    busy = label
    try {
      // Read the submitted fields before rendering disabled controls.
      const task = work(e)
      draw()
      await task
    } finally {
      busy = ''
      draw()
    }
  })

  async function list(cursor) {
    const response = await call('instances', { page: cursor })
    machines = cursor
      ? [...new Map([...machines, ...response.instances].map(m => [m.id, m])).values()]
      : response.instances
    page = response.page
  }
  function update(row) {
    machines = [row, ...(machines || []).filter(m => m.id !== row.id)]
    if (row.id === latest) latest = undefined
  }
  async function load() {
    quote = undefined
    await list()
    draw()
    choices = await call('options')
    machine = choices.machines.find(t => t.regions.length)
    region = machine?.regions[0]
    ssh = choices.keys[0]
  }
  async function review(e) {
    draft = Object.fromEntries(new FormData(e.target))
    quote = await call('review', {
      machine: machine.name, cents: machine.price_cents_per_hour, region, ssh: ssh.id,
      storage: draft.storage || undefined, name: draft.name,
      budget: Math.round(Number(draft.limit) * 100),
    })
  }
  async function launch() {
    const review = quote.review
    quote = undefined
    choices = undefined
    draft = {}
    const result = await call('launch', { review, confirm: true })
    latest = result.id
    draw()
    update(await call('status', { id: result.id }))
    note('Lambda accepted the rental. Check the status until the machine is ready.')
  }

  function rental() {
    if (quote) return html`<div class="oc-entry">
      <span>
        <strong>Review one paid machine · ${quote.name}</strong>
        <p>${quote.machine} in ${quote.region} · ${rate(quote.cents)} · hourly limit ${rate(quote.budget)}</p>
        <p>${quote.disk} GiB local disk · ${quote.storage || 'No attached storage'} · access key ${quote.ssh}</p>
        <p>Charges continue after closing OpenFal, until you terminate the machine.
          Your limit checks the hourly machine price only. Attached storage is billed separately.</p>
        <button ?disabled=${!!busy} @click=${() => { quote = undefined; draw() }}>Back</button>
        <button class="oc-main" ?disabled=${!!busy} @click=${run('Requesting one machine…', launch)}>
          Rent for ${rate(quote.cents)}
        </button>
      </span>
    </div>`
    if (!choices) return nothing
    const volumes = choices.storage.filter(v => v.region.name === region && v.workspace_id === ssh?.workspace_id)
    return html`<form class="oc-form" @submit=${run('Checking price and availability…', review)}>
      <h3>Rent one GPU machine</h3>
      <label>Machine
        <select ?disabled=${!!busy || !machine} @change=${e => {
          machine = choices.machines.find(t => t.name === e.target.value)
          region = machine.regions[0]
          draw()
        }}>
          ${choices.machines.map(t => html`<option value=${t.name} ?selected=${t === machine}
            ?disabled=${!t.regions.length}>${t.description} · ${rate(t.price_cents_per_hour)}
            ${t.regions.length ? '' : ' · Sold out'}</option>`)}
        </select>
      </label>
      ${!machine ? html`<p>No capacity right now. Refresh availability later.</p>` : html`
        <p>${machine.specs.memory_gib} GiB memory · ${machine.specs.storage_gib} GiB local disk</p>
        <label>Region with capacity
          <select ?disabled=${!!busy} @change=${e => { region = e.target.value; draw() }}>
            ${machine.regions.map(r => html`<option ?selected=${region === r}>${r}</option>`)}
          </select>
        </label>
        ${!access.writable ? html`<p>Read-only access. Enable changes under Advanced to rent a machine.</p>`
          : !ssh ? html`<a href="https://docs.lambda.com/products/instances/importing-generating-ssh-key/" target="_blank"
            rel="noreferrer">Add a public access key in Lambda, then refresh availability ↗</a>`
          : html`<label>Machine name<input ?disabled=${!!busy} name="name" .value=${draft.name || ''} required maxlength="64" placeholder="Studio render" /></label>
          <label>Maximum machine price in USD per hour
            <input ?disabled=${!!busy} name="limit" .value=${draft.limit || ''} required type="number" min="0.01" step="0.01" />
          </label>
          <label>Access key
            <select ?disabled=${!!busy} @change=${e => {
              ssh = choices.keys.find(k => k.id === e.target.value)
              draw()
            }}>
              ${choices.keys.map(k => html`<option value=${k.id} ?selected=${k === ssh}>
                ${k.name} ${k.workspace_id ? '· ' + k.workspace_id : ''}</option>`)}
            </select>
          </label>
          <label>Storage in this region
            <select ?disabled=${!!busy} name="storage">
              <option value="">Local disk only</option>
              ${volumes.map(v => html`<option value=${v.id} ?selected=${draft.storage === v.id}>${v.name} · ${v.mount_point}</option>`)}
            </select>
          </label>
          <p>Attached storage keeps its files and bills separately after termination.
            The hourly limit applies only to the machine.</p>
          <button class="oc-main" ?disabled=${!!busy}>Review rental</button>`}
      `}
    </form>`
  }

  function row(m) {
    return html`<div class="oc-entry"><span>
      <b>${m.name || m.machine}</b> <small class="oc-pill">${m.status}</small>
      <p>${m.machine} · ${rate(m.cents)} · ${m.region} · ${m.disk} GiB local disk</p>
      ${m.storage.length ? html`<p>Attached storage · ${m.storage.join(', ')}</p>` : nothing}
      <p>Machine ID · ${m.id}</p>
      <button ?disabled=${!!busy} @click=${run('Checking machine…', async () => update(await call('status', { id: m.id })))}>
        Check status
      </button>
      ${m.ssh ? html`<details>
        <summary>Advanced · Connect remotely</summary>
        <p>Use a terminal with the private key for ${m.keys.join(', ')} loaded.</p>
        <pre>${m.ssh}</pre>
        <button @click=${handle(async () => {
          await navigator.clipboard.writeText(m.ssh)
          note('Connection command copied.')
        })}>Copy command</button>
        <a href="https://docs.lambda.com/products/instances/establishing-ssh-connection/" target="_blank" rel="noreferrer">
          Connection help ↗
        </a>
      </details>` : nothing}
      ${access.writable && m.canTerminate ? html`<details>
        <summary>Terminate machine</summary>
        <p>This permanently deletes the local disk. Back up your work first.
          Attached storage remains and may still cost money.</p>
        <form @submit=${run('Requesting termination…', async e => {
          const confirm = e.target.elements.confirm.value
          if (confirm !== m.id) throw Error('Type this machine’s full ID to confirm.')
          update(await call('terminate', { id: m.id, confirm }))
          note('Lambda accepted the termination. Check status to confirm it finishes.')
        })}>
          <label>Type the machine ID to confirm<input required name="confirm" autocomplete="off" /></label>
          <button ?disabled=${!!busy}>Permanently terminate</button>
        </form>
      </details>` : nothing}
    </span></div>`
  }
  function draw() {
    if (signal.aborted) return
    render(html`<h2>Cloud GPUs</h2>
      <p>Rent a GPU from your Lambda Cloud account or connect to a machine you already own.</p>
      ${access ? html`<div class="oc-actions">
        <button class="oc-main" ?disabled=${!!busy} @click=${run('Loading machines and current rates…', load)}>
          ${choices ? 'Refresh availability' : 'Check availability'}
        </button>
        <button ?disabled=${!!busy} @click=${run('Loading machines…', () => list())}>Refresh machines</button>
        <output aria-live="polite">${busy}</output>
      </div>` : runner.status ? html`<p>Set up your Lambda key under Advanced to view machines and current rates.</p>`
        : html`<button @click=${runner.open}>Connect runner to use cloud GPUs</button>`}
      ${setup}
      ${latest ? html`<div class="oc-entry"><span>Rental accepted · ${latest}</span>
        <button ?disabled=${!!busy} @click=${run('Checking machine…', async () => update(await call('status', { id: latest })))}>
          Check new machine
        </button></div>` : nothing}
      ${machines ? html`<h3>Your machines</h3>
        ${machines.length ? repeat(machines, m => m.id, row) : html`<p>No machines in the current list.</p>`}
        ${page ? html`<button ?disabled=${!!busy} @click=${run('Loading more…', () => list(page))}>Load more</button>` : nothing}
      ` : nothing}
      ${rental()}`, el)
  }
  draw()
}
