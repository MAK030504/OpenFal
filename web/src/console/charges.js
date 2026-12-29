import { html, nothing } from 'lit-html'
import { db, usd, when } from './store.js'
import { fetchCharges, quoted } from '../models/charges.js'
import { validRequest } from '../history/lifecycle.js'

export function chargePanel({ runner, signal }, redraw) {
  const pending = new Set(), notices = new Map()
  async function check(row) {
    if (!runner.status?.providers?.includes('fal')) return runner.open(true)
    if (pending.has(row.id)) return
    pending.add(row.id)
    notices.delete(row.id)
    redraw()
    try {
      const charge = await fetchCharges(row, runner.platform, signal)
      if (signal.aborted) return
      if (charge) {
        await db.runs.where('id').equals(row.id)
          .filter((r) => r.external === row.external && r.endpoint === row.endpoint)
          .modify({ charge })
      } else notices.set(row.id, 'No matching charge yet. Try again once the provider has processed billing.')
    } catch (error) {
      notices.set(row.id, error.message)
    } finally {
      pending.delete(row.id)
      if (!signal.aborted) redraw()
    }
  }
  return (row) => {
    if (row.provider !== 'fal' || !row.external || !validRequest(row.endpoint, row.external)) return nothing
    const { quote, charge, outputs } = row
    const estimate = quoted(row)
    const connected = runner.status?.providers?.includes('fal')
    return html`<section class="or-billing">
      <h3>Provider charge</h3>
      ${quote ? html`<p>fal estimate · ${when(quote.at)} · ${usd.format(quote.total)}</p>`
        : estimate !== null ? html`<p>Manual reserve · ${when(row.at)} · ${usd.format(estimate)}</p>`
        : html`<p>No saved estimate for these inputs.</p>`}
      ${charge ? html`
        <p>Billed ${usd.format(charge.total)} · checked ${when(charge.checkedAt)}</p>
        ${charge.lines.map((line) => html`<p>${when(line.at)} · ${usd.format(line.total)}
          ${line.quantity != null && line.unit ? html` · ${line.quantity} ${line.unit}
          ${line.quantity > 0 ? ' · ' + usd.format(line.total / line.quantity) + ' per ' + line.unit : ''}` : nothing}
        </p>`)}
        ${outputs ? html`<p>${outputs} outputs · ${usd.format(charge.total / outputs)} per output</p>` : nothing}
        ${estimate !== null ? html`<p>Difference from ${quote ? 'estimate' : 'reserve'} · ${usd.format(charge.total - estimate)}</p>` : nothing}
      ` : html`<p>No charge has been confirmed.</p>`}
      <p>Checking sends the model and request ID to fal. A key with billing read access is required.</p>
      ${row.recovered ? html`<p>Recovered requests are checked for the last 89 days.</p>` : nothing}
      <button ?disabled=${pending.has(row.id)} @click=${() => check(row)}>
        ${pending.has(row.id) ? 'Checking billing…' : connected ? 'Check provider charge' : 'Connect for billing'}
      </button>
      ${notices.has(row.id) ? html`<p role="status">${notices.get(row.id)}</p>` : nothing}
    </section>`
  }
}
