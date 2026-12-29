import { telemetry } from '../models/charges.js'
import { chargePanel } from './charges.js'
import { unresolved } from '../history/submissions.js'
import { liveQuery } from 'dexie'
import { html } from 'lit-html'
import { fleetRows, metrics } from './fleet-metrics.js'
import { balance, validAmount } from './reservations.js'
import { db, list, when, periodStart, day, usd, exportJSON } from './store'
const seconds = (ms) => ms == null ? '—' : (ms / 1000).toFixed(3) + 's'
const latency = (r) => seconds(r.ended == null ? null : r.ended - r.at)
export const tile = (title, value, detail = '') =>
  html`<div class="oc-stat"><small>${title}</small><b>${value}</b><small>${detail}</small></div>`
export async function activity(ctx) {
  const { view, paint, handle, signal } = ctx
  let generation = 0,
    browser = [],
    fleet,
    runner = '',
    endpoint = '',
    rate = null,
    focus = ctx.id ? { id: ctx.id } : null,
    from = 0,
    term = '',
    filter = '',
    chart
  const billing = chargePanel(ctx, () => show())
  const load = handle(async () => {
    if (!ctx.runner.status) return ctx.runner.open()
    const snapshot = await ctx.runner.control({ action: 'summary' })
    if (!fleet) reset()
    fleet = snapshot
    show()
  })
  function reset() {
    focus = null
    runner = endpoint = filter = term = ''
  }
  const show = () => {
    if (signal.aborted) return
    const revision = ++generation
    const rows = fleet ? fleetRows(fleet, rate) : browser
    const data = rows.filter(
      (r) =>
        r.at >= from &&
        (!runner || r.provider === runner) &&
        (!endpoint || r.endpoint === endpoint) &&
        (!filter || r.state === filter) &&
        [r.provider, r.endpoint, r.id, r.external].join(' ').toLowerCase().includes(term.toLowerCase()),
    )
    const dashboard = view !== 'requests'
    const costs = telemetry(data)
    const stats = metrics(data)
    const download = () => fleet
      ? exportJSON({ from, runner, endpoint, state: filter, search: term, hourlyUSD: rate, stats, requests: data }, 'openfal-fleet')
      : exportJSON(data, 'openfal-requests')
    const select = (label, key, value, change) => html`
      <select aria-label=${label} @change=${(e) => { change(e.target.value); focus = null; show() }}>
        <option value="" ?selected=${!value}>All ${label.toLowerCase()}s</option>
        ${[...new Set([...rows.map((r) => r[key]), value])].filter(Boolean).sort().map((v) =>
          html`<option ?selected=${v === value}>${v}</option>`)}
      </select>`
    if (focus) focus = data.find((r) => r.id === focus.id)
    chart?.destroy()
    paint(
      html`<div class="oc-title">
          <h1>${{ dashboard: 'Dashboard', usage: 'Usage & analytics', requests: 'Requests' }[view]}</h1>
          <button @click=${load}>${fleet ? 'Refresh fleet' : 'Fleet analytics'}</button>
          ${fleet ? html`<button @click=${() => { fleet = null; reset(); show() }}>Browser history</button>` : ''}
          <select
            aria-label="Period"
            @change=${(e) => {
              from = Number(e.target.value)
              show()
            }}
          >
            <option value="0">All time</option>
            <option value=${Date.now() - day}>Last 24 hours</option>
            <option value=${Date.now() - 7 * day}>Last 7 days</option>
            <option value=${periodStart('Monthly')}>This month</option>
          </select>
          <button @click=${download}>Export JSON</button>
        </div>
        <div class="oc-actions">
          ${select(fleet ? 'Runner' : 'Provider', 'provider', runner, (v) => runner = v)}
          ${select('Endpoint', 'endpoint', endpoint, (v) => endpoint = v)}
          ${fleet ? html`<label>USD per execution hour
            <input type="number" min="0" max="1000000" step="any" placeholder="Unpriced"
              .value=${rate == null ? '' : String(rate)}
              @change=${(e) => {
                const field = e.target
                if (!field.reportValidity()) return
                rate = field.value === '' ? null : field.valueAsNumber
                show()
              }} /></label>` : ''}
        </div>
        ${fleet ? html`<p>Fleet · Latest 200 deployment requests across ${fleet.apps.length} endpoints.
          Estimates cover recorded execution time only, including failed work. Idle time and storage are excluded.
          <a href="#serverless">Manage runners →</a></p>` : ''}
        <div class="oc-stats">
          ${tile('Requests', data.length, stats.completed + ' completed')}
          ${tile('Queue', stats.queued + ' waiting', stats.running + ' running')}
          ${tile('Errors', stats.errors, stats.errorRate == null ? 'No completions or errors' : (stats.errorRate * 100).toFixed(1) + '% of completions and errors')}
          ${tile('Latency · p90', seconds(stats.p90Ms), 'Median ' + seconds(stats.p50Ms) + ' · mean ' + seconds(stats.meanMs))}
          ${fleet ? tile('Queue wait · p90', seconds(stats.waitP90Ms), seconds(stats.executionMs) + ' total execution') : ''}
          ${fleet ? tile('Estimated spend', rate == null ? '—' : usd.format(stats.estimatedUSD), rate == null ? 'Enter an hourly rate' : usd.format(rate) + ' per hour') : tile('Estimated spend', costs.estimated === null ? '—' : usd.format(costs.estimated), costs.count - costs.priced + ' unpriced · quotes and reserves')}
          ${fleet ? '' : tile('Confirmed charges', costs.total === null ? '—' : usd.format(costs.total),
            !costs.count ? 'No paid activity' : !costs.charged ? 'No billing records' :
              costs.charged < costs.count ? 'Partial · ' + costs.charged + ' of ' + costs.count : 'All paid requests')}
        </div>
        ${
          dashboard
            ? html`<div class="oc-chart">
                <div class="oc-title">
                  <h3>${fleet ? 'Requests by runner' : 'Requests by engine'}</h3>
                  <a href="#spending">Spending controls ↗</a>
                </div>
                ${data.length ? html`<div style="height:218px"><canvas></canvas></div>` : html`<div class="oc-empty">${fleet ? html`<a href="#deployments">Submit an endpoint request →</a>` : html`Run a model to start measuring usage. <a href="#playground/browser">Try the browser playground →</a>`}</div>`}
              </div>`
            : ''
        }
        <div class="oc-title">
          <h3>Request history</h3>
          <input
            type="search"
            placeholder="Search requests…"
            .value=${term}
            @input=${(e) => {
              term = e.target.value
              show()
            }}
          /><select
            aria-label="State"
            @change=${(e) => {
              filter = e.target.value
              show()
            }}
          >
            <option value="" ?selected=${!filter}>All statuses</option>
            ${[...new Set([...rows.map((r) => r.state), filter])].filter(Boolean).map((state) => html`<option ?selected=${filter === state}>${state}</option>`)}
          </select>
        </div>
        <div class="oc-table">
          <table>
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>${fleet ? 'Runner' : 'Provider'}</th>
                <th>Status</th>
                <th>Timestamp</th>
                <th>Latency</th>
                ${fleet ? html`<th>Wait</th><th>Execution</th><th>Estimate</th>` : ''}
                <th>Request ID</th>
              </tr>
            </thead>
            <tbody>
              ${data.map(
                (r) =>
                  html`<tr
                    @click=${() => {
                      focus = r
                      show()
                    }}
                  >
                    <td><button class="oc-link">${r.endpoint}</button></td>
                    <td>${r.provider}</td>
                    <td><span class="oc-pill" data-state=${r.state}>${r.state}</span></td>
                    <td>${when(r.at)}</td>
                    <td>${latency(r)}</td>
                    ${fleet ? html`<td>${seconds(r.waitMs)}</td><td>${seconds(r.executionMs)}</td><td>${r.estimate == null ? '—' : usd.format(r.estimate)}</td>` : ''}
                    <td>${(r.external || r.id).slice(0, 12)}</td>
                  </tr>`,
              )}
            </tbody>
          </table>
        </div>
        ${!data.length ? html`<p class="oc-empty">No matching requests</p>` : ''}
        ${
          focus
            ? html`<div class="oc-detail">
                <div class="oc-title">
                  <h3>Request details</h3>
                  <button
                    @click=${() => {
                      focus = null
                      show()
                    }}
                  >
                    Close
                  </button>
                </div>
                ${fleet ? html`<p>${fleet.jobs.find((job) => job.id === focus.id)?.error}</p>
                  <a href=${'#local/' + focus.id}>Inspect in local queue →</a>` : ''}
                ${fleet ? '' : billing(focus)}
                <pre>${JSON.stringify(focus, null, 2)}</pre>
                <div class="oc-actions">
                  ${focus.input ? html`<button @click=${() => ctx.prefill({ ...focus.input, provider: focus.provider })}>Open in Playground</button>` : ''}
                  ${focus.external && !focus.direct ? html`<button @click=${() => ctx.recover(focus.endpoint, focus.external)}>Recover in Queue</button>` : ''}
                  ${focus.asset ? html`<a href=${'#assets/' + focus.asset}>View asset →</a>` : ''}
                  ${fleet ? '' : html`<a href=${'#requests/' + focus.id}>View full request →</a>`}
                  ${fleet || unresolved(focus) ? '' : html`<button
                    @click=${handle(async () => {
                      if (confirm('Delete this log? Saved images are separate.')) {
                        await db.runs.delete(focus.id)
                        focus = null
                        browser = await list('runs')
                        show()
                      }
                    })}
                  >
                    Delete log
                  </button>`}
                </div>
              </div>`
            : ''
        }`,
    )
    if (dashboard && data.length) {
      const target = ctx.root.querySelector('.oc-chart canvas')
      import('chart.js/auto').then(({ default: Chart }) => {
        if (signal.aborted || revision !== generation || !target.isConnected) return
        const providers = [...new Set(data.map((r) => r.provider))]
        const dates = [...new Set(data.map((r) => new Date(r.at).toISOString().slice(0, 10)))].reverse()
        chart = new Chart(target, {
          type: 'bar',
          data: {
            labels: dates,
            datasets: providers.map((label, i) => ({
              label,
              data: dates.map(
                (d) =>
                  data.filter((r) => r.provider === label && new Date(r.at).toISOString().startsWith(d))
                    .length,
              ),
              backgroundColor: ['#8553fd', '#4c9aff', '#a9cf5b', '#ee9861', '#e85d8d'][i % 5],
              maxBarThickness: 60,
            })),
          },
          options: {
            animation: false,
            maintainAspectRatio: false,
            scales: {
              x: { stacked: true },
              y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } },
            },
          },
        })
      })
    }
  }
  const subscription = liveQuery(() => list('runs')).subscribe({
    next(data) {
      browser = data
      if (!fleet) show()
    },
    error(err) {
      ctx.note(err.message)
    },
  })
  signal.addEventListener('abort', () => {
    subscription.unsubscribe()
    chart?.destroy()
  })
}

export function spending({ paint, handle, signal, note }) {
  let policies = [], rows = [], open = false, timer
  const change = (p, state, resume) => handle(async () => {
    if (resume && !confirm('Allow new requests under this rule until the period resets? Other locks still apply.')) return
    await db.transaction('rw', db.policies, async () => {
      const now = await db.policies.get(p.id)
      if (!now || JSON.stringify(now) !== JSON.stringify(p) || periodStart(p.period) !== state.start)
        throw Error('The rule or period changed. Check the latest totals.')
      await db.policies.update(p.id, { acknowledged: null, released: resume ? state.start : null })
    })
  })
  function show() {
    const now = Date.now()
    const totals = policies.map(p => ({ p, state: balance(p, rows, now) }))
    const triggered = totals.filter(t => t.state.triggered)
    const locked = totals.filter(t => t.state.blocked)
    clearTimeout(timer)
    timer = setTimeout(show, periodStart('Daily', now) + day - now + 50)
    paint(
      html`<div class="oc-title">
          <h1>Spending controls</h1>
          <button
            class="oc-main"
            @click=${() => {
              open = true
              show()
            }}
          >
            ＋ Add alert
          </button>
        </div>
        <p>
          Set a spending warning or stop new model requests in this browser before they exceed your limit.
          For example, reserve $0.10 per request and block requests over $1 a day.
        </p>
        <p>
          Each recorded submission uses your reserve or the saved provider estimate, whichever is higher.
          Failed attempts count. Deleting a log keeps the reserve. Actual charges may differ.
          <a href="#usage">Compare with billing →</a>
        </p>
        <p>
          <a href="#teams/alerts">Team, member and key limits</a> count local app requests.
          <a href="#agent">Agent approvals</a> control when a plan needs your permission.
          These browser rules cannot change agent caps or limit requests from other clients.
        </p>
        <div class="oc-stats">
          ${tile('Active', policies.length)}${tile('Triggered', triggered.length)}${tile('Locks', locked.length)}
        </div>
        <p class="oc-note">
          ${locked.length ? 'New submissions blocked for ' + [...new Set(locked.map(t => t.p.provider))].join(', ') : 'No active locks'}
        </p>
        ${
          open
            ? html`<form
                class="oc-form"
                @submit=${handle(async (e) => {
                  const f = Object.fromEntries(new FormData(e.target))
                  const id = f.provider + '/' + f.period
                  const reserve = Number(f.reserve), limit = Number(f.limit)
                  if (![reserve, limit].every(validAmount)) throw Error('Enter positive amounts with up to six decimal places.')
                  await db.transaction('rw', db.policies, async () => {
                    const saved = await db.policies.toArray()
                    if (saved.some(p => p.id === id)) throw Error('There is already a rule for this period.')
                    if (saved.some(p => p.provider === f.provider && p.reserve !== reserve))
                      throw Error('Use the same reserve for all periods on one provider.')
                    await db.policies.add({ id, provider: f.provider, period: f.period, limit, reserve, lock: !!f.lock })
                  })
                  open = false
                  show()
                })}
              >
                <h2>Add a spending alert</h2>
                <label
                  >Provider<select name="provider">
                    <option>fal</option>
                    <option>replicate</option>
                    <option>imagineart</option>
                  </select></label
                >
                <label
                  >Period · resets at midnight UTC, weeks begin Monday<select name="period">
                    <option>Daily</option>
                    <option>Weekly</option>
                    <option>Monthly</option>
                  </select></label
                >
                <label
                  >Threshold (USD)<input type="number" required step="any" min="0.000001" name="limit"
                /></label>
                <label
                  >Reserve per submission (USD)<input
                    type="number"
                    required
                    step="any"
                    min="0.000001"
                    name="reserve"
                /></label>
                <label><input type="checkbox" name="lock" /> Block requests over the threshold</label>
                <div>
                  <button
                    type="button"
                    @click=${() => {
                      open = false
                      show()
                    }}
                  >
                    Cancel
                  </button>
                  <button class="oc-main">Save alert</button>
                </div>
              </form>`
            : ''
        }
        ${totals.map(({ p, state }) => html`<div class="oc-entry">
          <b>${p.provider}</b>
          <span>${p.period} · ${usd.format(p.reserve)} per request ·
            ${state.released ? 'Unlocked until reset' : p.lock ? 'Auto-lock' : state.acknowledged ? 'Alert silenced until reset' : 'Alert only'}</span>
          <span>${usd.format(state.used)} / ${usd.format(p.limit)}
            <br/><meter aria-label=${p.provider + ' ' + p.period + ' reserves'} min="0" max=${p.limit}
              value=${Math.min(state.used, p.limit)}></meter>
            <br/>Resets ${new Date(state.reset).toISOString().slice(0,10)} at 00:00 UTC</span>
          ${p.lock && !state.released ? html`<button @click=${change(p, state, true)}>Unlock until reset</button>` : ''}
          ${state.released || state.acknowledged ? html`<button @click=${change(p, state, false)}>Re-arm now</button>` : ''}
          <button @click=${handle(() => db.policies.delete(p.id))}>Remove</button>
        </div>`)}`,
    )
  }
  const subscription = liveQuery(() => db.transaction('r', db.policies, db.reservations, () =>
    Promise.all([db.policies.toArray(), db.reservations.toArray()]))).subscribe({
    next(values) {
      if (signal.aborted) return
      ;[policies, rows] = values
      show()
    },
    error(error) { note(error.message) },
  })
  signal.addEventListener('abort', () => {
    subscription.unsubscribe()
    clearTimeout(timer)
  })
}
