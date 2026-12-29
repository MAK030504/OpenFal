import { computeMetrics } from './compute-metrics.js'
import { releaseTools } from './release-tools.js'
import { livePanel } from './live.js'
import { html } from 'lit-html'
import { when, saveAsset } from './store'
import { cloudMachines } from './cloud-machines.js'
import { tile } from './activity'
import { workerPicker, workersPanel, recoveryPanel } from './replicas.js'

const labels = {
  serverless: 'Serverless',
  deployments: 'Deployments',
  local: 'Local queue',
  keys: 'API keys',
  hooks: 'Webhooks',
  mcp: 'MCP server',
  compute: 'Compute',
  estimate: 'Estimate a request',
}
export async function operator(ctx) {
  const { paint, view, runner, signal, handle, note } = ctx
  const status = runner.status
  const samples = releaseTools(ctx)
  const pair = html`<button @click=${runner.open}>${status ? 'Runner settings' : 'Connect runner'}</button>`
  const snippet = (code) =>
    html`<pre>${code}</pre>
      <button
        @click=${handle(async () => {
          await navigator.clipboard.writeText(code)
          note('Copied')
        })}
      >
        Copy
      </button>`
  const bar = html`<div class="oc-title">
    <h1>${labels[view]}</h1>
    ${pair}
  </div>`
  if (view === 'compute') {
    const r = status?.recommendation
    paint(
      html`${bar}
        <p>Compute on this computer</p>
        ${
          status
            ? html`<div class="oc-stats">
                  ${tile('Device', status.gpu)}${tile('Memory', status.memoryGB + ' GB', status.unified ? 'Unified memory' : status.vramGB + ' GB VRAM')}${tile('Disk', status.diskGB == null ? 'Unknown' : status.diskGB + ' GB')}${tile('ComfyUI', status.comfy ? 'Online' : 'Offline')}
                </div>
                <div class="oc-panel">
                  <h2>${r?.name || 'No automatic match'}</h2>
                  <p>${status.reason}</p>
                  ${
                    status.comfy
                      ? html`<button
                          @click=${handle(async (e) => {
                            const button = e.currentTarget
                            button.disabled = true
                            note('Testing the ComfyUI queue and temporary image preview…')
                            try {
                              const test = await runner.checkComfy()
                              note(
                                'ComfyUI returned a ' +
                                  test.width +
                                  ' × ' +
                                  test.height +
                                  ' PNG in ' +
                                  (test.elapsed / 1000).toFixed(2) +
                                  's. This test uses no checkpoint.',
                              )
                            } finally {
                              button.disabled = false
                            }
                          })}
                        >
                          Test ComfyUI
                        </button>`
                      : ''
                  }
                  ${r ? html`<a href=${r.url} target="_blank" rel="noreferrer">${r.license} ↗</a> <button @click=${runner.open}>${r.installed ? 'View checkpoint' : 'Review ' + r.gb + ' GB download'}</button>` : ''}
                </div>`
            : html`<p>
                  Run these commands in the OpenFal repository, then enter the token using Connect runner.
                </p>
                ${snippet('npm ci --prefix runtime\nnode runtime/server.mjs')}`
        }
        ${samples.installed}
        <section class="oc-panel" aria-label="Cloud GPUs" data-cloud-machines></section>
        ${computeMetrics(ctx)}
        <div class="oc-panel">
          <h2>Google Colab</h2>
          <a href="#colab">Choose model and prepare a notebook →</a>
          <p>
            Upload the notebook in a private session, select a GPU, run each cell and import the downloaded
            media in Assets. Availability varies.
          </p>
          <a class="oc-main" href="./Studio-Colab.ipynb" download>Download notebook</a>　<a
            href="https://colab.research.google.com/"
            target="_blank"
            rel="noreferrer"
            >Open Colab ↗</a
          >
        </div>
        <h3>GPU rental calculator</h3>
        <form
          class="oc-actions"
          @submit=${handle((e) => {
            e.target.querySelector('output').textContent =
              '$' +
              ((Number(e.target.rate.value) * Number(e.target.minutes.value)) / 60).toFixed(3) +
              ' estimated'
          })}
        >
          <input name="rate" placeholder="USD per hour" required type="number" min="0" step="any" /><input
            name="minutes"
            placeholder="Minutes"
            type="number"
            min="1"
            required
          /><button>Estimate</button><output></output>
        </form>`,
    )
    return cloudMachines(ctx)
  }
  if (view === 'estimate')
    return paint(
      html`${bar}
        <div class="oc-panel">
          <h2>Hosted request estimate</h2>
          <p>
            Fetch a price using your fal key. This sends the input to fal for estimation without submitting a
            generation.
          </p>
          <form
            class="oc-form"
            @submit=${handle(async (e) => {
              if (!runner.status?.providers.includes('fal')) return runner.open()
              const endpoint = e.target.endpoint.value.trim(),
                input = JSON.parse(e.target.payload.value)
              const output = e.target.querySelector('pre')
              output.textContent = 'Getting estimate…'
              try {
                const result = await runner.estimate({ endpoint, input })
                output.textContent = JSON.stringify(result, null, 2)
              } catch (err) {
                output.textContent = err.message
              }
            })}
          >
            <label>Endpoint<input name="endpoint" value="fal-ai/flux/schnell" required /></label
            ><label
              >JSON input<textarea rows="4" name="payload">{"prompt":"A lake at sunset"}</textarea></label
            ><button class="oc-main">Get estimate</button>
            <pre></pre>
          </form>
          <a href="https://fal.ai/docs/documentation/model-apis/pricing" rel="noreferrer" target="_blank"
            >Provider units and billing ↗</a
          >
        </div>
        <div class="oc-panel">
          <h2>Local and browser runs</h2>
          <p>
            No API charges for browser tools or local endpoints. Hardware, electricity and hosted GPU rental
            costs are separate.
          </p>
          <a href="#compute">Calculate compute cost →</a>
        </div>`,
    )
  if (view === 'mcp') {
    const { sdkPanel } = await import('./sdk.js')
    return sdkPanel(ctx, bar, snippet, html`
        <p>
          Run the bundled stdio server from a trusted MCP client. Replace the absolute path and pass the
          pairing token through your client’s private environment. A submission-only key can only use submit.
        </p>
        ${snippet(JSON.stringify({ mcpServers: { openfal: { command: 'node', args: ['/absolute/path/OpenFal/runtime/mcp.mjs'], env: { STUDIO_TOKEN: '<local pairing token>' } } } }, null, 2))}
        <div class="oc-panel">
          <h2>Tools</h2>
          <p>search_models · Search the bundled catalog without pairing</p>
          <p>endpoints · List available revisions</p>
          <p>submit · Enqueue a local prompt for a deployed endpoint</p>
          <p>result · Read the status and output using the returned job ID</p>
          <a href="#connectors">Connection guide and examples →</a>
          <a href="#deployments">Manage endpoints →</a>
        </div>`,
    )
  }
  if (view === 'hooks') return (await import('./hooks.js')).showHooks(ctx, bar)
  if (!status)
    return paint(
      html`${bar}
        <div class="oc-panel">
          <h2>Connect the local OpenFal service</h2>
          <p>Your endpoints and queue are stored on your computer. Start the runner, then pair this tab.</p>
          ${snippet('npm ci --prefix runtime\nnode runtime/server.mjs')}
          <p><a href="#compute">Hardware and setup →</a></p>
        </div>`,
    )
  let data, secret, selected, result, rolling = false
  const chosen = new Set()
  const call = (action, body) => runner.control({ action, ...body })
  async function refresh() {
    data = await call('summary')
    if (selected) result = await call('result', { id: selected })
    show()
  }
  const action = (type, body) =>
    handle(async () => {
      await call(type, body)
      await refresh()
    })
  const home = () =>
    html`<div class="oc-stats">
      ${tile('Endpoints', data.apps.length)}${tile('Waiting', data.jobs.filter((x) => x.status === 'queued').length)}${tile('Running', data.jobs.filter((x) => x.status === 'running').length, '1 local · ' + (data.workers?.length || 0) + ' peers')}${tile('Completed', data.jobs.filter((x) => x.status === 'completed').length, 'Last 200 requests')}
    </div>`
  async function rollout(operation, payload, targets) {
    if (rolling) return
    if (targets?.length && !confirm('Send settings to ' + targets.join(', ') +
      ' and render a warm-up image on each computer? New prompts will be sent to these workers.')) return
    rolling = true
    show()
    note(targets?.length ? 'Warming replicas…' : 'Updating revision…')
    try {
      const saved = await samples.check({ action: operation, ...payload }, targets)
      note('Activated ' + saved.name + ' v' + saved.rev)
    } finally {
      rolling = false
      await refresh()
    }
  }
  function deployments() {
    const peers = (data.workers || []).filter(w => chosen.has(w.name))
    const models = peers.length
      ? peers[0].models.filter(m => peers.every(w => w.models.includes(m)))
      : status.models
    return html`<div class="oc-panel">
        <h2>Deploy an endpoint</h2>
        <p>Deploying checks a sample on each selected computer first. Reusing a name switches new jobs only after the sample passes.</p>
        <form
          class="oc-form"
          @submit=${handle(async (e) => {
            const { name, engine, model, prefix, size, seed, sample } = Object.fromEntries(new FormData(e.target))
            const workers = [...chosen]
            await rollout('deploy', {
              name, sample,
              config: {
                engine,
                ...(workers.length && { workers }),
                model: engine === 'landscape' ? '' : model,
                prefix,
                size,
                seed: Number(seed),
              },
            }, workers)
          })}
        >
          ${workerPicker(data.workers, chosen, show)}
          <div class="oc-actions">
            <label
              >Endpoint name<input required name="name" pattern="[a-z][a-z0-9\\-]{0,47}" value="my-studio"
            /></label>
            <label
              >Engine<select name="engine">
                <option value="landscape">Landscape Studio · CPU</option>
                <option value="comfyui">ComfyUI</option>
              </select></label
            >
            <label
              >ComfyUI checkpoint<select name="model">
                <option value="">Select for ComfyUI</option>
                ${models.map((m) => html`<option>${m}</option>`)}
              </select></label
            >
          </div>
          <label>Sample prompt<input name="sample" required maxlength="1500" value="A red boat on a quiet lake at sunrise" /></label>
          <label
            >Prompt prefix<input
              name="prefix"
              maxlength="500"
              placeholder="Optional instructions for every run"
          /></label>
          <div class="oc-actions">
            <label
              >Size<select name="size">
                <option>wide</option>
                <option>square</option>
                <option>tall</option>
              </select></label
            >
            <label>Seed<input name="seed" type="number" value="42" min="0" max="2147483647" required /></label
            ><button class="oc-main" ?disabled=${rolling}>
              ${rolling ? 'Updating…' : chosen.size ? 'Deploy replicas' : 'Deploy locally'}
            </button>
          </div>
        </form>
      </div>
      ${samples.panel}
      ${data.apps.map(
        (a) =>
          html`<div class="oc-panel">
            <div class="oc-title">
              <h2>${a.name} · v${a.rev}</h2>
              <button @click=${action('pause', { name: a.name, value: !a.paused })}>
                ${a.paused ? 'Resume' : 'Pause'}
              </button>
            </div>
            <form
              class="oc-actions"
              @submit=${handle(async (e) => {
                const { id } = await call('submit', {
                  name: a.name,
                  input: { prompt: e.target.prompt.value },
                })
                location.hash = 'local/' + id
              })}
            >
              <input name="prompt" required maxlength="1500" placeholder="Test a prompt" /><button
                ?disabled=${!!a.paused}
                class="oc-main"
              >
                Submit job
              </button>
            </form>
            <details>
              <summary>Revisions and API</summary>
              ${data.releases
                .filter((r) => r.name === a.name)
                .map(
                  (r) =>
                    html`<div class="oc-entry">
                      <b>v${r.rev}</b
                      ><span
                        >${r.config.engine} · ${r.config.model} · ${r.config.size} · seed ${r.config.seed} ·
                        ${r.config.prefix} · ${r.config.workers?.join(', ') || 'local'}</span
                      >
                      <button
                        ?disabled=${rolling || r.rev === a.rev}
                        @click=${handle(() => rollout('activate', { name: a.name, rev: r.rev }, r.config.workers))}
                      >
                        ${r.rev === a.rev ? 'Active' : r.rev < a.rev ? 'Roll back' : 'Activate'}
                      </button>
                      ${r.sample ? html`<button @click=${samples.reopen(r.name, r.rev)}>View saved sample</button>
                        <details>
                          <summary>Run this exact revision</summary>
                          <p>This example uses v${r.rev} even after you activate a different version.</p>
                          ${snippet('curl http://127.0.0.1:8789/control -H "Authorization: Bearer $STUDIO_TOKEN" -H "Content-Type: application/json" -d ' +
                            String.fromCharCode(39) + JSON.stringify({ action: 'submit', name: r.name, rev: r.rev, input: { prompt: r.sample } }).replaceAll("'", "'\\''") + String.fromCharCode(39))}
                        </details>` : ''}
                    </div>`,
                )}
              <p>The examples below always run the active revision. Activation checks a fresh sample first.</p>
              ${snippet('curl http://127.0.0.1:8789/control -H "Authorization: Bearer $STUDIO_TOKEN" -H "Content-Type: application/json" -d ' + String.fromCharCode(39) + JSON.stringify({ action: 'submit', name: a.name, input: { prompt: 'A pine forest' } }) + String.fromCharCode(39))}
              <h4>Local queue API</h4>
              <p>
                Use the owner token on this computer. The submission returns authenticated status, cancel and
                result URLs.
              </p>
              ${snippet('curl http://127.0.0.1:8789/local/' + a.name + ' -H "Authorization: Key $STUDIO_TOKEN" -H "Content-Type: application/json" -d ' + String.fromCharCode(39) + JSON.stringify({ prompt: 'A pine forest' }) + String.fromCharCode(39))}
              <p>Node.js from the repository root</p>
              ${snippet('import { localClient } from "./runtime/local-client.mjs"\nconst client = localClient()\nconst { data } = await client.subscribe("local/' + a.name + '", { input: { prompt: "A pine forest" } })\nconsole.log(data.images[0].url)')}
              <pre>${JSON.stringify(data.inputSchema, null, 2)}</pre>
            </details>
          </div>`,
      )}`
  }
  const live = view === 'local' && livePanel(ctx, show, refresh)
  function show() {
    if (signal.aborted) return
    const queue = html`<div class="oc-title">
        <h3>Local requests</h3>
        <button @click=${handle(refresh)}>Refresh</button>
      </div>
      ${data.jobs.map(
        (j) =>
          html`<div class="oc-entry">
            <b>${j.name} v${j.rev}</b><span>${when(j.submitted)}</span><span>${j.status}</span>
            ${recoveryPanel(j, action)}
            ${j.status === 'queued' ? html`<button @click=${action('cancel', { id: j.id })}>Cancel</button>` : ''}
            <button
              @click=${handle(async () => {
                selected = j.id
                await refresh()
              })}
            >
              Inspect
            </button>
          </div>`,
      )}
      ${
        result
          ? html`<div class="oc-detail">
              <div class="oc-title">
                <h3>${result.name} · ${result.status}</h3>
                <button
                  @click=${() => {
                    selected = result = null
                    show()
                  }}
                >
                  Close
                </button>
              </div>
              <button @click=${() => ctx.recover('local/' + result.name, result.id)}>Track in Queue</button>
              <pre>
${result.id}
${result.body.prompt}
${result.error || ''}</pre>
              ${
                result.image
                  ? html`<img src=${result.image} alt="Local endpoint result" /><button
                        class="oc-main"
                        @click=${handle(async () => {
                          const id = await saveAsset(result.image, result.body.prompt, 'Local queue', {
                            request: result.id,
                          })
                          location.hash = 'assets/' + id
                        })}
                      >
                        Save to assets
                      </button>`
                  : ''
              }
              <button
                @click=${handle(async () => {
                  if (confirm('Delete stored request and result?')) {
                    await call('remove', { id: result.id })
                    result = selected = null
                    await refresh()
                  }
                })}
              >
                Delete
              </button>
            </div>`
          : ''
      }`
    const keys = html`<div class="oc-actions">
        <a href="#teams">Team members and access →</a>
        <a href="#platform/keys">Hosted keys →</a>
      </div><p>
        Issue an endpoint-specific key. It permits submission only and expires when this runner stops. Copy it
        before closing this view.
      </p>
      <form
        class="oc-actions"
        @submit=${handle(async (e) => {
          secret = (await call('issue', Object.fromEntries(new FormData(e.target)))).secret
          await refresh()
        })}
      >
        <select name="name" required>
          ${data.apps.map((a) => html`<option>${a.name}</option>`)}
        </select>
        <input name="label" maxlength="64" required placeholder="Key label" /><button
          class="oc-main"
          ?disabled=${!data.apps.length}
        >
          Create key
        </button>
      </form>
      ${secret ? snippet(secret) : ''}${data.keys.map(
        (k) =>
          html`<div class="oc-entry">
            <b>${k.label}</b><span>${k.name} · Last used ${when(k.lastUsed)}</span
            ><button
              @click=${handle(async () => {
                secret = null
                await call('revoke', { id: k.id })
                await refresh()
              })}
            >
              Revoke
            </button>
          </div>`,
      )}`
    paint(
      html`${bar}${
        view === 'keys'
          ? keys
          : html`${home()}${
                view === 'deployments'
                  ? deployments()
                  : view === 'local'
                    ? html`<a href="#mcp">Connect JavaScript, Python, CLI or MCP →</a>${live(data.apps)}${queue}`
                    : html`${workersPanel(data, action)}
                        <div class="oc-panel">
                          <h2>Inference service</h2>
                          <p>
                            Deploy a CPU renderer or an installed checkpoint. The runner pins each job to an
                            immutable configuration and stores its status on disk.
                          </p>
                          <a class="oc-main" href="#deployments">Deploy an endpoint →</a>
                        </div>
                        ${queue}`
              }`
      }`,
    )
  }
  selected = ctx.id
  await refresh()
  if (['local', 'deployments', 'serverless'].includes(view)) {
    const timer = setInterval(() => {
      if ((view !== 'local' && (data.workers?.length || rolling)) || data.jobs.some((j) => ['running', 'queued'].includes(j.status)))
        refresh().catch((e) => note(e.message))
    }, 1800)
    signal.addEventListener('abort', () => clearInterval(timer), { once: true })
  }
}
