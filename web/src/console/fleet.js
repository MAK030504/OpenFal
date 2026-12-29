import { html, nothing } from 'lit-html'
import { fleetRows, metrics } from './fleet-metrics.js'
import { charts } from './charts.js'
import { tile } from './activity.js'
import { day, periodStart, when, usd, exportJSON } from './store.js'

const seconds = ms => ms == null ? '—' : (ms / 1000).toFixed(3) + 's'

export function fleetAnalytics(ctx) {
  const { runner, signal, paint, handle, view } = ctx
  const chart = charts(ctx)
  const fields = { provider: '', endpoint: '', state: '' }
  let data, focus, search = '', from = 0, rate = null
  const load = handle(async () => {
    if (!runner.status) return runner.open()
    data = await runner.control({ action: 'summary' })
    show()
  })
  const back = html`<button @click=${() => { location.hash = view }}>Browser history</button>`
  function show() {
    if (signal.aborted) return
    const rows = fleetRows(data, rate)
    const matches = rows.filter(row => row.at >= from &&
      Object.entries(fields).every(([key, name]) => !name || row[key] === name) &&
      [row.provider, row.endpoint, row.id].join(' ').toLowerCase().includes(search.trim().toLowerCase()))
    const stats = metrics(matches)
    const active = matches.find(r => r.id === focus)
    const selector = (label, key) => html`<select aria-label=${label} @change=${e => {
      fields[key] = e.target.value
      show()
    }}>
      <option value="">All ${label.toLowerCase()}s</option>
      ${[...new Set(rows.map(row => row[key]).concat(fields[key]))].filter(Boolean).sort().map(value =>
        html`<option ?selected=${value === fields[key]}>${value}</option>`)}
    </select>`
    paint(html`
      <div class="oc-title">
        <h1>Fleet analytics</h1>
        <button @click=${load}>Refresh fleet</button>${back}
        <select aria-label="Period" @change=${e => { from = Number(e.target.value); show() }}>
          <option value="0">All time</option>
          <option value=${Date.now() - day}>Last 24 hours</option>
          <option value=${Date.now() - 7 * day}>Last 7 days</option>
          <option value=${periodStart('Monthly')}>This month</option>
        </select>
        <button @click=${() => exportJSON({
          from, runner: fields.provider, endpoint: fields.endpoint, state: fields.state, search,
          hourlyUSD: rate, stats, requests: matches,
        }, 'openfal-fleet')}>Export JSON</button>
      </div>
      <p>Compare the latest 200 deployment requests across ${data.apps.length} endpoints.
        Estimates cover recorded execution time, including failed work. Idle time and storage are excluded.
        <a href="#serverless">Manage runners →</a></p>
      <div class="oc-actions">
        ${selector('Endpoint', 'endpoint')}${selector('Runner', 'provider')}${selector('State', 'state')}
        <input type="search" aria-label="Search requests" placeholder="Search requests…" @input=${e => { search = e.target.value; show() }} />
        <label>USD per execution hour<input type="number" min="0" max="1000000" step="any" placeholder="Unpriced"
          @change=${e => {
            if (!e.target.reportValidity()) return
            rate = e.target.value === '' ? null : e.target.valueAsNumber
            show()
          }} /></label>
      </div>
      <div class="oc-stats">
        ${tile('Requests', matches.length, stats.completed + ' completed')}
        ${tile('Queue', stats.queued + ' waiting', stats.running + ' running')}
        ${tile('Errors', stats.errors, stats.errorRate == null ? 'No completions or errors' : (stats.errorRate * 100).toFixed(1) + '% of completions and errors')}
        ${tile('Latency · p90', seconds(stats.p90Ms), 'Median ' + seconds(stats.p50Ms) + ' · mean ' + seconds(stats.meanMs))}
        ${tile('Queue wait · p90', seconds(stats.waitP90Ms), seconds(stats.executionMs) + ' total execution')}
        ${tile('Estimated spend', rate == null ? '—' : usd.format(stats.estimatedUSD), rate == null ? 'Enter an hourly rate' : usd.format(rate) + ' per hour')}
      </div>
      ${chart(matches,show)}
      ${matches.length ? html`<div class="oc-table">
        <table>
          <thead><tr><th>Endpoint</th><th>Runner</th><th>Status</th><th>Started</th><th>Latency</th>
            <th>Wait</th><th>Execution</th><th>Estimate</th><th>Request ID</th></tr></thead>
          <tbody>${matches.map(r => html`<tr @click=${() => { focus = r.id; show() }}>
            <td><button class="oc-link">${r.endpoint}</button></td><td>${r.provider}</td>
            <td><span class="oc-pill" data-state=${r.state}>${r.state}</span></td><td>${when(r.at)}</td>
            <td>${seconds(r.ended == null ? null : r.ended - r.at)}</td>
            <td>${seconds(r.waitMs)}</td><td>${seconds(r.executionMs)}</td>
            <td>${r.estimate == null ? '—' : usd.format(r.estimate)}</td><td>${r.id.slice(0, 12)}</td>
          </tr>`)}</tbody>
        </table>
      </div>` : html`<p>No matching requests. <a href="#deployments">Submit an endpoint request →</a></p>`}
      ${active ? html`<div class="oc-detail">
        <div class="oc-title"><h3>Request details</h3><button @click=${() => { focus = null; show() }}>Close</button></div>
        <p>${data.jobs.find(job => job.id === focus)?.error}</p>
        <a href=${'#local/' + active.id}>Inspect in local queue →</a>
        <pre>${JSON.stringify(active, null, 2)}</pre>
      </div>` : nothing}`)
  }
  paint(html`<h1>Fleet analytics</h1><p>Connect the local runner to inspect endpoint activity.</p>
    <div class="oc-actions"><button @click=${load}>${runner.status ? 'Refresh fleet' : 'Connect runner'}</button>${back}</div>`)
  if (runner.status) return load()
}
