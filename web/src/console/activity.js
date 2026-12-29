import { liveQuery } from 'dexie'
import { html, nothing } from 'lit-html'
import { db, list, when, periodStart, usage, micros, day, usd } from './store.js'
import { validPrice } from '../sandbox/engine.js'

export const tile = (title, value, detail = '') =>
  html`<div class="oc-stat"><small>${title}</small><b>${value}</b><small>${detail}</small></div>`

function nextReset(period) {
  const start = periodStart(period)
  if (period !== 'Monthly') return start + (period === 'Daily' ? 1 : 7) * day
  const d = new Date(start)
  d.setUTCMonth(d.getUTCMonth() + 1)
  return d.getTime()
}

function estimator({ runner, handle }) {
  return html`<details class="oc-panel">
    <summary>Advanced · estimate a hosted request</summary>
    <p>Get a quote before running a model. This sends the inputs to fal and requires your own
      <a href="https://github.com/imagine-art/OpenFal#provider-keys" target="_blank" rel="noreferrer">fal key on the runner ↗</a>.</p>
    <form class="oc-form" @submit=${handle(async (e) => {
      const form = e.target
      const output = form.querySelector('output')
      output.textContent = ''
      if (!runner.status?.providers?.includes('fal')) return runner.open(true)
      let input
      try {
        input = JSON.parse(form.payload.value)
      } catch {
        throw Error('Enter valid JSON. Check for missing quotes and commas.')
      }
      if (!input || Array.isArray(input) || typeof input !== 'object') throw Error('Enter inputs as a JSON object.')
      output.textContent = 'Getting estimate…'
      form.querySelector('button').disabled = true
      try {
        const response = await runner.estimate({ endpoint: form.endpoint.value.trim(), input })
        const price = validPrice(response)
        output.textContent = price === null ? 'No complete quote returned. Check the model and input.' : usd.format(price)
      } catch (err) {
        output.textContent = err.message
      } finally {
        form.querySelector('button').disabled = false
      }
    })}>
      <label>Endpoint<input name="endpoint" value="fal-ai/flux/schnell" required /></label>
      <label>JSON input<textarea name="payload" rows="4">{"prompt":"A paper kite above the dunes"}</textarea></label>
      <button>${runner.status?.providers?.includes('fal') ? 'Get estimate' : 'Connect runner'}</button><output></output>
    </form>
    <a href="#compute">Calculate computer rental cost →</a>
  </details>`
}

export function spending(ctx) {
  const { paint, signal, root, note, handle } = ctx
  let policies = [], rows = [], updated, editing, timer
  const close = () => {
    root.querySelector('dialog')?.close()
    editing = null
    show()
  }
  const save = async (e) => {
    e.preventDefault()
    const form = e.target
    const f = Object.fromEntries(new FormData(form))
    const id = f.provider + '/' + f.period, reserve = Number(f.reserve), limit = Number(f.limit)
    const button = form.querySelector('[type=submit]')
    button.disabled = true
    try {
      if (![reserve, limit].every(value => value > 0 && Number.isFinite(value)))
        throw Error('Enter two positive amounts.')
      await db.transaction('rw', db.policies, async () => {
        const other = (await db.policies.toArray()).filter(p => p.id !== editing.id)
        if (other.some(p => p.id === id)) throw Error('There is already a rule for this provider and period.')
        const conflict = other.find(p => p.provider === f.provider && p.reserve !== reserve)
        if (conflict) throw Error('Use the same reserve for all periods on this provider (' + usd.format(conflict.reserve) + ').')
        if (editing.id && editing.id !== id) await db.policies.delete(editing.id)
        await db.policies.put({ id, provider: f.provider, period: f.period, reserve, limit, lock: !!f.lock })
      })
      close()
    } catch (error) {
      form.querySelector('output').textContent = error.message
    } finally {
      button.disabled = false
    }
  }
  function show() {
    if (signal.aborted) return
    const triggered = policies.filter(p => micros(usage(p, rows)) >= micros(p.limit))
    const locked = policies.filter(p => p.lock && micros(usage(p, rows) + p.reserve) > micros(p.limit))
    const edit = (policy = {}) => {
      editing = policy
      show()
    }
    paint(html`
      <div class="oc-title">
        <h1>Spending controls</h1>
        <button class="oc-main" @click=${() => edit()}>＋ Add alert</button>
      </div>
      <p>Set an estimated amount per request and choose when this browser should warn you or block new submissions.
        For example, choose a daily cap for one provider.</p>
      <div class="oc-stats">
        ${tile('Active', policies.length)}${tile('Triggered', triggered.length)}${tile('Locks', locked.length)}
      </div>
      <div class="oc-note" data-blocked=${!!locked.length} role="status">
        ${locked.length ? 'New submissions blocked for ' + [...new Set(locked.map(p => p.provider))].join(', ') : 'No active locks'}
        · Updated ${when(updated)}
      </div>
      <p>Checks apply before each recorded submission, including training. Existing requests continue.
        Failed attempts count. Deleting logs changes these totals. Other clients and provider bills are separate.</p>
      ${policies.map(p => html`<details class="oc-rule">
        <summary>${p.provider} · ${p.period} · ${usd.format(usage(p, rows))} / ${usd.format(p.limit)}
          <span>${locked.includes(p) ? 'Blocked' : triggered.includes(p) ? 'Alert reached' : p.lock ? 'Lock enabled' : 'Alert only'}</span>
        </summary>
        <p>${usd.format(p.reserve)} reserved per request. Resets ${when(nextReset(p.period))} in your time zone.
          ${rows.filter(r => r.provider === p.provider && ['queued', 'running', 'in_progress', 'in_queue'].includes(r.state)).length}
          active in this browser.</p>
        <div class="oc-actions">
          <button @click=${() => edit(p)}>Edit alert</button>
          <button @click=${handle(async () => {
            if (confirm('Remove the ' + p.period.toLowerCase() + ' spending rule for ' + p.provider + '?'))
              await db.policies.delete(p.id)
          })}>Remove</button>
        </div>
      </details>`)}
      ${estimator(ctx)}
      ${editing ? html`<dialog class="oc-alert" aria-labelledby="oc-alert-title" @cancel=${close}>
        <form class="oc-form" @submit=${save}>
          <h2 id="oc-alert-title">${editing.id ? 'Edit spending alert' : 'Add a spending alert'}</h2>
          <label>Provider<select name="provider">
            ${['fal','replicate','imagineart'].map(name => html`<option ?selected=${editing.provider === name}>${name}</option>`)}
          </select></label>
          <label>Period · resets at midnight UTC<select name="period">
            ${['Daily','Weekly','Monthly'].map(name => html`<option ?selected=${editing.period === name}>${name}</option>`)}
          </select></label>
          <label>Threshold (USD)<input type="number" required step="0.000001" min="0.000001" name="limit" .value=${String(editing.limit ?? '')} /></label>
          <label>Reserve per submission (USD)<input type="number" required step="0.000001" min="0.000001" name="reserve" .value=${String(editing.reserve ?? '')} /></label>
          <label><input type="checkbox" name="lock" ?checked=${editing.lock} /> Block requests over the threshold</label>
          <output role="alert"></output>
          <div class="oc-actions">
            <button type="button" @click=${close}>Cancel</button>
            <button type="submit" class="oc-main">Save alert</button>
          </div>
        </form>
      </dialog>` : nothing}
    `)
    const dialog = root.querySelector('dialog')
    if (dialog && !dialog.open) dialog.showModal()
    clearTimeout(timer)
    timer = setTimeout(show, nextReset('Daily') - Date.now() + 10)
  }
  const observer = liveQuery(() => Promise.all([db.policies.toArray(), list('runs')])).subscribe({
    next([rules, history]) {
      policies = rules
      rows = history
      updated = Date.now()
      show()
    },
    error(error) { note(error.message) },
  })
  signal.addEventListener('abort', () => {
    observer.unsubscribe()
    clearTimeout(timer)
  }, { once: true })
}
