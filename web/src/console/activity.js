import { liveQuery } from 'dexie'
import { html } from 'lit-html'
import { db, list, when, periodStart, usage, day, usd, exportJSON } from './store'
const latency = (r) => (r.ended ? ((r.ended - r.at) / 1000).toFixed(2) + 's' : '—')
export const tile = (title, value, detail = '') =>
  html`<div class="oc-stat"><small>${title}</small><b>${value}</b><small>${detail}</small></div>`
const estimates = (rows) => rows.filter((r) => r.billable).reduce((sum, r) => sum + r.estimate, 0)
export async function activity(ctx) {
  const { view, paint, go, handle, signal } = ctx
  let generation = 0,
    rows = [],
    focus = ctx.id ? { id: ctx.id } : null,
    from = 0,
    term = '',
    filter = '',
    chart
  const show = () => {
    if (signal.aborted) return
    const revision = ++generation
    const data = rows.filter(
      (r) =>
        r.at >= from &&
        (!filter || r.state === filter) &&
        [r.provider, r.endpoint, r.id, r.external].join(' ').toLowerCase().includes(term.toLowerCase()),
    )
    const completed = data.filter((r) => r.state === 'completed')
    const dashboard = view !== 'requests'
    const n = data.filter((r) => r.billable && !r.estimate).length
    const download = () => exportJSON(data, 'openfal-requests')
    chart?.destroy()
    paint(
      html`<div class="oc-title">
          <h1>${{ dashboard: 'Dashboard', usage: 'Usage & analytics', requests: 'Requests' }[view]}</h1>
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
        <div class="oc-stats">
          ${tile('Requests', data.length, 'This browser')}${tile('Completed', completed.length, data.filter((r) => r.state === 'failed').length + ' failed')}${tile('Mean time', completed.length ? latency({ at: 0, ended: completed.reduce((a, r) => a + r.ended - r.at, 0) / completed.length }) : '—', 'Observed wall time')}${tile('Estimated spend', usd.format(estimates(data)), n + ' unpriced · manual rates')}
        </div>
        ${
          dashboard
            ? html`<div class="oc-chart">
                <div class="oc-title">
                  <h3>Requests by engine</h3>
                  <a href="#spending">Spending controls ↗</a>
                </div>
                ${data.length ? html`<div style="height:218px"><canvas></canvas></div>` : html`<div class="oc-empty">Run a model to start measuring usage. <a href="#playground/browser">Try the browser playground →</a></div>`}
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
            <option value="">All statuses</option>
            ${[...new Set(rows.map((r) => r.state))].map((state) => html`<option>${state}</option>`)}
          </select>
        </div>
        <div class="oc-table">
          <table>
            <thead>
              <tr>
                <th>Endpoint</th>
                <th>Status</th>
                <th>Timestamp</th>
                <th>Latency</th>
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
                    <td><span class="oc-pill" data-state=${r.state}>${r.state}</span></td>
                    <td>${when(r.at)}</td>
                    <td>${latency(r)}</td>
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
                <pre>${JSON.stringify(focus, null, 2)}</pre>
                <div class="oc-actions">
                  ${focus.input ? html`<button @click=${() => ctx.prefill({ ...focus.input, provider: focus.provider })}>Open in Playground</button>` : ''}
                  ${focus.external ? html`<button @click=${() => ctx.recover(focus.endpoint, focus.external)}>Recover in Queue</button>` : ''}
                  ${focus.asset ? html`<a href=${'#assets/' + focus.asset}>View asset →</a>` : ''}
                  <button
                    @click=${handle(async () => {
                      if (confirm('Delete this log? Saved images are separate.')) {
                        await db.runs.delete(focus.id)
                        focus = null
                        rows = await list('runs')
                        show()
                      }
                    })}
                  >
                    Delete log
                  </button>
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
      rows = data
      if (focus) focus = rows.find((r) => r.id === focus.id)
      show()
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

export async function spending({ paint, handle }) {
  let policies = await db.policies.toArray(),
    rows = await list('runs'),
    open = false
  function show() {
    const triggered = policies.filter((p) => usage(p, rows) >= p.limit)
    const locked = policies.filter((p) => p.lock && usage(p, rows) + p.reserve > p.limit)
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
          Local estimates only. Set a reserve per submission, including failed attempts. A lock checks this
          browser’s recorded requests before submitting. Clearing logs resets the count. Provider billing and
          other clients are independent.
        </p>
        <div class="oc-stats">
          ${tile('Active', policies.length)}${tile('Triggered', triggered.length)}${tile('Locks', locked.length)}
        </div>
        <p class="oc-note">
          ${locked.length ? 'New submissions blocked for ' + locked.map((p) => p.provider).join(', ') : 'No active locks'}
        </p>
        ${
          open
            ? html`<form
                class="oc-form"
                @submit=${handle(async (e) => {
                  const f = Object.fromEntries(new FormData(e.target))
                  const id = f.provider + '/' + f.period
                  if (policies.some((p) => p.id === id))
                    throw Error('There is already a rule for this period.')
                  const reserve = Number(f.reserve),
                    limit = Number(f.limit)
                  if (![reserve, limit].every((x) => x > 0 && Number.isFinite(x)))
                    throw Error('Enter two positive amounts.')
                  if (policies.some((p) => p.provider === f.provider && p.reserve !== reserve))
                    throw Error('Use the same reserve for all periods on one provider.')
                  await db.policies.add({
                    id,
                    provider: f.provider,
                    period: f.period,
                    limit,
                    reserve,
                    lock: !!f.lock,
                  })
                  policies = await db.policies.toArray()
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
                  >Period · resets at midnight UTC<select name="period">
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
        ${policies.map(
          (p) =>
            html`<div class="oc-entry">
              <b>${p.provider}</b
              ><span
                >${p.period} · ${usd.format(p.reserve)} per request ·
                ${p.lock ? 'Auto-lock' : 'Alert only'}</span
              ><span>${usd.format(usage(p, rows))} / ${usd.format(p.limit)}</span
              ><button
                @click=${handle(async () => {
                  await db.policies.delete(p.id)
                  policies = await db.policies.toArray()
                  show()
                })}
              >
                Remove
              </button>
            </div>`,
        )}`,
    )
  }
  show()
}
