import { html, nothing } from 'lit-html'
import { when, exportJSON } from './store.js'

const labels = {
  queued: 'Waiting', running: 'Started', completed: 'Completed', failed: 'Failed',
  cancelled: 'Cancelled', deployed: 'Deployed', activated: 'Version changed',
  paused: 'Paused', resumed: 'Resumed', offline: 'Worker offline', reconnected: 'Worker reconnected',
  draining: 'Worker finishing current jobs', 'hosted-completed': 'Hosted result', 'hosted-failed': 'Hosted failure',
}
const deliveryNames = {
  delivered: 'Delivered', sending: 'Sending', interrupted: 'Interrupted', local: 'Saved here',
  filtered: 'Skipped by preference', failed: 'Failed',
}
const localJobs = new Set(['queued', 'running', 'completed', 'failed', 'cancelled'])

const setup = html`<details class="oc-panel">
  <summary>Advanced · Set up sending and receiving</summary>
  <p>Configure the runner on your own computer and restart it. Keep credentials outside this page.</p>
  <h3>Send notifications</h3>
  <p>Set OPENFAL_HOOK to a trusted HTTPS address or an HTTP receiver at 127.0.0.1. Use
    OPENFAL_HOOK_SECRET with a shared base64 signing secret of at least 32 random bytes.
    The receiver can verify the Standard Webhooks headers and ignore repeat webhook-id values.
    Without a secret the notifications are unsigned.</p>
  <h3>Receive hosted results</h3>
  <p>Set OPENFAL_HOOK_USER to your fal user ID. Route only POST /webhooks/fal from your
    public HTTPS receiver to the runner, using the local Host header. Keep the rest of the runner private.
    Set OPENFAL_CALLBACK to that public URL to request a signed result on new hosted queue submissions.</p>
  <p>The runner verifies the account, timestamp and signature. It saves the first result up to 2 MiB on
    this computer. You can delete the saved result below and still ignore duplicates. For missing or larger
    results, use <a href="#jobs">Queue recovery</a> with the original request ID.</p>
</details>`

export async function showHooks({ runner, paint, note, handle, id, signal, root }, bar) {
  const intro = html`${bar}<p>Choose which job and worker updates to send to another app and check what arrived.</p>
    <p>On Pages, receiving a result needs a public HTTPS address that reaches your runner.
      You can also <a href="#jobs">check the queue</a> without a public address.</p>`
  if (!runner.status) return paint(html`${intro}
    <div class="oc-panel">
      <h2>Connect this computer</h2>
      <p>For example, send a notification when a picture finishes or a job fails.</p>
      <button class="oc-main" @click=${runner.open}>Connect to view deliveries</button>
    </div>${setup}`)

  const call = (action, body) => runner.control({ action, ...body })
  const pages = []
  let query = '', delivery = '', data, open, details, version = 0
  const sending = new Set()
  if (id) {
    try {
      query = decodeURIComponent(id).trim()
      if (query.length > 128) throw new RangeError()
    } catch {
      query = ''
      note('This search link is invalid. Showing all events. Enter up to 128 characters to search again.')
      window.history.replaceState(window.history.state, '', '#hooks')
    }
  }

  async function refresh() {
    const request = ++version
    const next = await call('hooks', { query, delivery, before: pages.at(-1) })
    if (request !== version || signal.aborted) return
    const detail = open && next.events.some(e => e.idx === open) && await call('hookDetail', { idx: open, metadataOnly: true })
    if (request !== version || signal.aborted) return
    if (!detail) open = undefined
    data = next
    details = detail
    draw()
    return true
  }

  async function filter(search, state) {
    query = search.trim()
    delivery = state
    pages.length = 0
    open = undefined
    if (await refresh()) {
      window.history.replaceState(window.history.state, '', query ? '#hooks/' + encodeURIComponent(query) : '#hooks')
    }
  }
  const replay = idx => handle(async () => {
    if (sending.has(idx) || !confirm('Send this notification to ' + data.host + ' again? This could repeat an action there.')) return
    sending.add(idx)
    draw()
    try {
      const outcome = await call('replay', { idx })
      note(outcome.outcome === 'delivered' ? 'Notification delivered.' : 'Delivery failed. Review the attempts and check your receiver.')
      open = idx
    } finally {
      sending.delete(idx)
      await refresh()
    }
  })
  const preferences = () => html`<form class="oc-panel" @submit=${handle(async e => {
    const form = new FormData(e.target)
    await call('selectHooks', {
      kinds: form.getAll('kind'), days: Number(form.get('days')), retries: form.has('retries'),
    })
    await refresh()
    note('Saved. Your choices apply to future notifications.')
  })}>
    <h2>Send updates</h2>
    <p>For example, select Completed and Failed to learn how each local job ended.
      Clear all choices to pause sending. Only the event number, time, state and request ID,
      endpoint name or worker name are sent.</p>
    <div class="oc-grid">${data.types.map(kind => html`<label>
      <input type="checkbox" name="kind" value=${kind} .checked=${data.selection.includes(kind)} />
      ${labels[kind] || kind}
    </label>`)}</div>
    ${data.signed ? html`<label><input type="checkbox" name="retries" .checked=${data.retries} />
      My receiver ignores repeat delivery IDs. Retry temporary failures twice.</label>
      <p>Retries wait one second, then three. Replay sends once with the same ID. Neither runs the job again.</p>`
      : html`<p>To retry automatically, first set up signed updates in Advanced.</p>`}
    ${data.receive ? html`<label>Keep new incoming results
      <select name="days">
        ${[0,1,7,30].map(days => html`<option value=${days} .selected=${days === data.days}>
          ${days ? days === 1 ? 'One day' : days + ' days' : 'Until I delete them'}</option>`)}
      </select>
    </label>
    <p>Expired results are removed while the runner is on or when it next starts. Delivery IDs stay to prevent repeats.</p>` : nothing}
    <button class="oc-main">Save choices</button>
  </form>`

  const reveal = idx => handle(async () => {
    if (details.payload) {
      details.payload = null
      return draw()
    }
    const request = ++version
    const result = await call('hookDetail', { idx })
    if (request !== version || signal.aborted || idx !== open) return
    if (!result.payload) return refresh()
    details = result
    draw()
  })

  function history(e) {
    return html`<div class="oc-panel">
      ${e.gateway ? html`<p>Hosted attempt ${e.gateway} · ${e.duplicates} duplicate deliveries ignored</p>` : nothing}
      ${details.attempts.length ? html`<h3>Delivery attempts</h3>
        ${details.attempts.map(attempt => html`<div class="oc-entry">
          <b>${attempt.outcome}</b><span>${when(attempt.started)}</span>
          <span>${attempt.status ? 'HTTP ' + attempt.status : 'No response'}
          ${attempt.duration != null ? ' · ' + attempt.duration + ' ms' : ''}</span>
        </div>`)}` : html`<p>No outgoing attempts recorded.</p>`}
      ${['failed','interrupted'].includes(e.delivery) ? html`<p>Check the receiver before resending.
        A lost connection can hide a successful delivery.</p>` : nothing}
      ${e.gateway && !e.saved ? html`<p>${e.expires && e.expires <= Date.now() ? 'This saved result expired.' : 'No saved result remains.'}
        Use the original request ID in Queue to check whether the provider still has a copy.</p>` : nothing}
      ${e.saved ? html`<p>${e.expires ? 'Result expires ' + when(e.expires) + '.' : ''}
        On shared screens, keep results hidden. Download history excludes the result.</p>` : nothing}
      ${details.payload ? html`<pre>${JSON.stringify(details.payload, null, 2)}</pre>` : nothing}
      <div class="oc-actions">
        ${e.saved ? html`<button @click=${reveal(e.idx)}>${details.payload ? 'Hide result' : 'Show verified result'}</button>
          ${details.payload ? html`<button @click=${() => exportJSON(details.payload, 'result-' + e.id)}>Download result</button>` : nothing}
          <button @click=${handle(async () => {
            if (!confirm('Remove the saved result from this computer? The delivery record will remain.')) return
            await call('forgetHook', { idx: e.idx })
            await refresh()
          })}>Delete saved result</button>` : nothing}
        <button @click=${() => exportJSON({ event: e, attempts: details.attempts }, 'delivery-' + e.idx)}>Download history</button>
        ${e.gateway ? html`<a href="#jobs">Recover in Queue →</a>` : nothing}
      </div>
    </div>`
  }

  function draw() {
    paint(html`${intro}
      ${data.problem ? html`<p role="alert">${data.problem}</p>` : nothing}
      <div class="oc-entry"><b>Outgoing</b>
        <span>${data.webhook ? data.host + (data.signed ? ' · Signed' : ' · Unsigned') : 'Saved here only. Add a receiver in Advanced.'}</span>
      </div>
      <div class="oc-entry"><b>Incoming</b>
        <span>${data.callback ? 'Enabled for new hosted queue submissions' : data.receive ? 'Signed results accepted' : 'Off. Set up hosted results in Advanced.'}</span>
      </div>
      ${setup}${preferences()}
      <h2 tabindex="-1" id="hook-history">Delivery history</h2>
      <form class="oc-actions" aria-labelledby="hook-history"
        @submit=${handle(e => {
          const fields = new FormData(e.target)
          return filter(fields.get('query'), fields.get('delivery'))
        })}
        @reset=${handle(() => filter('', ''))}>
        <input type="search" name="query" aria-label="Find events" maxlength="128"
          placeholder="Request, state or endpoint" .value=${query} />
        <select name="delivery" aria-label="Delivery state">
          <option value="">All deliveries</option>
          ${Object.entries(deliveryNames).map(([value, label]) => html`<option value=${value}>${label}</option>`)}
        </select>
        <button>Refresh history</button>
        <button type="reset">Clear filters</button>
      </form>
      ${!data.events.length ? html`<p>No matching events. <a href="#local">Open the local queue →</a></p>` : nothing}
      ${data.events.map(e => html`<div class="oc-entry">
        <b>#${e.idx} · ${labels[e.kind] || e.kind}</b>
        <span>${e.id} · ${when(e.at)}</span>
        <span>${deliveryNames[e.delivery]} · ${e.attempts} attempts</span>
        ${localJobs.has(e.kind) ? html`<a href=${'#local/' + encodeURIComponent(e.id)}>Open local job →</a>` : nothing}
        <button aria-expanded=${String(open === e.idx)} @click=${handle(async () => {
          open = open === e.idx ? undefined : e.idx
          await refresh()
        })}>${open === e.idx ? 'Close details' : 'Details'}</button>
        ${data.webhook && e.delivery !== 'sending' ? html`<button ?disabled=${sending.has(e.idx)}
          @click=${replay(e.idx)}>${sending.has(e.idx) ? 'Sending…' : e.attempts ? 'Replay' : 'Send now'}</button>` : nothing}
      </div>${open === e.idx && details ? history(e) : nothing}`)}
      <div class="oc-actions">
        ${pages.length ? html`<button @click=${handle(() => { pages.pop(); return refresh() })}>Newer</button>` : nothing}
        ${data.more ? html`<button @click=${handle(() => { pages.push(data.events.at(-1).idx); return refresh() })}>Older</button>` : nothing}
      </div>`)
  }
  if (await refresh() && query) {
    const historyTitle = root.querySelector('#hook-history')
    historyTitle.focus({ preventScroll: true })
    historyTitle.scrollIntoView({ block: 'start' })
  }
}
