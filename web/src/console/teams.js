import { html, nothing } from 'lit-html'
import { keyed } from 'lit-html/directives/keyed.js'
import { exportJSON, when } from './store.js'

const roles = {
  submitter: 'Submit only',
  creator: 'Submit, view and cancel own requests',
  reader: 'View own requests only',
}
const periods = ['Daily', 'Weekly', 'Monthly']
const options = (items, selected) =>
  items.map(p => html`<option ?selected=${p === selected}>${p}</option>`)
const access = (selected = 'submitter') => html`<label>Permission
  <select name="role">${Object.entries(roles).map(([value, label]) =>
    html`<option value=${value} ?selected=${value === selected}>${label}</option>`)}</select></label>`
const hosted = html`<div class="oc-actions">
  Hosted service <a href="#platform/account">Account ↗</a>
  <a href="#platform/organization">Organization ↗</a>
  <a href="#platform/keys">Keys ↗</a>
</div>`
const title = html`<div class="oc-title"><h1>Teams & access</h1></div>
  <p>Choose who can run your local apps, limit requests and see what each person uses.</p>`

export async function teams({ runner, handle, note, paint, signal, id }) {
  if (!runner.status) return paint(html`${title}<section class="oc-panel">
    <h2>Connect this computer</h2>
    <p>Pair with the owner account on the machine hosting the apps to manage teams.</p>
    <button class="oc-main" @click=${runner.open}>Connect runner</button>
  </section>${hosted}`)

  let data, secret, active = id === 'alerts' ? 'Alerts' : 'Members', period = 'Monthly', busy = false
  const call = (change, fields) => runner.control({ action:'teams', team:data?.team, change, ...fields })
  const run = fn => handle(async event => {
    if (busy || signal.aborted) return
    busy = true
    try {
      await fn(event)
    } finally {
      busy = false
    }
  })
  async function refresh(team = data?.team, before) {
    const next = await call('list', { team, period, before })
    if (signal.aborted) return
    data = next
    show()
  }
  function open(tab) {
    active = tab
    secret = null
    note('')
    show()
  }
  const mutate = (change, args = {}, question) => run(async e => {
    if (question && !confirm(question)) return
    const form = e.type === 'submit' ? e.target : null
    const fields = form ? Object.fromEntries(new FormData(form)) : {}
    if (change === 'issue') fields.days = Number(fields.days)
    if (change === 'limit') {
      fields.threshold = Number(fields.threshold)
      fields.block = !!fields.block
    }
    const result = await call(change,{ ...fields, ...args })
    if (signal.aborted) return
    form?.reset()
    if (change === 'create') active = 'Members'
    secret = result.secret
    if (secret) show()
    await refresh(result.team)
    note(secret ? 'Key created. Save it securely before leaving this screen.' : 'Saved on this computer.')
  })

  function account() {
    return html`<details class="oc-panel"><summary>Account & organization · ${data.profile?.organization || 'Local workspace'}</summary>
      <p>Pairing gives you control over all teams on this computer. These names appear on exported reports.</p>
      <form class="oc-actions" @submit=${mutate('profile')}>
        <label>Owner name<input name="owner" required maxlength="80" value=${data.profile?.owner || ''} /></label>
        <label>Organization name<input name="organization" required maxlength="80" value=${data.profile?.organization || ''} /></label>
        <button>Save names</button>
      </form>${hosted}
    </details>
    <details class="oc-panel" ?open=${!data.teams.length}><summary>Create a team</summary>
      <form class="oc-actions" @submit=${mutate('create')}>
        <label>Team name<input required maxlength="80" name="name" placeholder="Design studio" /></label>
        <button class="oc-main">Create team</button>
      </form>
    </details>`
  }

  function members() {
    return html`<h2>Members</h2>
      <p>Adding someone creates a local account. Give them access to an app in Team keys. No email is sent.</p>
      <form class="oc-actions" @submit=${mutate('member')}>
        <label>Member name<input name="name" placeholder="Sam" maxlength="80" required /></label>
        ${access()}<button class="oc-main">Add member</button>
      </form>
      ${data.members.map(m => keyed(m.id + m.role, html`<form class="oc-entry" @submit=${mutate('role', {id:m.id})}>
        <span>${m.name}</span>${access(m.role)}<button>Save access</button>
        <button type="button" @click=${mutate('remove',{id:m.id},'Remove ' + m.name + ' and revoke all their keys?')}>Remove</button>
      </form>`))}
      ${data.members.length ? html`<button @click=${() => open('Team keys')}>Manage team keys →</button>` : nothing}`
  }

  const memberName = id => data.members.find(m => m.id === id)?.name
  function keys() {
    return html`<h2>Team keys</h2>
      <p>Each key works with one app on this computer and follows its member’s current permission.
        It stays active until it expires or you revoke it.</p>
      ${!data.members.length ? html`<button @click=${() => open('Members')}>Add a member first</button>` :
        !data.apps.length ? html`<a href="#deployments">Deploy your first app →</a>` :
        html`<form class="oc-form" @submit=${mutate('issue')}>
          <div class="oc-actions">
            <label>Member<select required name="id">${data.members.map(m => html`<option value=${m.id}>${m.name}</option>`)}</select></label>
            <label>App<select required name="endpoint">${options(data.apps)}</select></label>
          </div>
          <div class="oc-actions">
            <label>Key name<input name="name" maxlength="80" required placeholder="Studio laptop" /></label>
            <label>Valid for days<input type="number" name="days" value="30" required min="1" max="365" /></label>
            <button class="oc-main">Create team key</button>
          </div>
        </form>`}
      ${secret ? html`<div class="oc-panel">
        <p>Copy this key now. It cannot be shown again.</p>
        <input aria-label="New team key" readonly type="password" autocomplete="off" .value=${secret} @click=${e => e.target.select()} />
        <button @click=${handle(async () => {
          await navigator.clipboard.writeText(secret)
          note('Copied. Share the key privately with the member.')
        })}>Copy team key</button>
        <button @click=${() => open('Team keys')}>Dismiss key</button></div>` : nothing}
      ${data.grants.map(k => html`<div class="oc-entry">
        <b>${k.name}</b><span>${memberName(k.member)} · ${k.endpoint}</span>
        <span>Expires ${when(k.expires)}<br/>Last used ${when(k.lastUsed)}</span>
        <button @click=${mutate('revoke',{id:k.id},'Revoke this key immediately?')}>Revoke</button>
      </div>`)}
      <details><summary>Advanced · Use a team key</summary>
        <p>Send the key in the Authorization header as a Bearer token to POST /control on the local runner.
        Use a JSON body with an action allowed by the member’s role. Replace the app name or request ID.</p>
        <pre>${JSON.stringify({ action:'submit', name:data.apps[0] || 'your-app', input:{prompt:'A green valley after rain'} },null,2)}
${JSON.stringify({action:'result',id:'request-id'})}
${JSON.stringify({action:'cancel',id:'request-id'})}</pre>
      </details>`
  }

  function alerts(team) {
    const choices = new Map([
      [team.id,'Team · ' + team.name],
      ...data.members.map(m => [m.id,'Member · ' + m.name]),
      ...data.grants.map(k => [k.id,'Key · ' + k.name + ' · ' + memberName(k.member) + ' · ' + k.endpoint + ' · ' + k.id.slice(0,8)]),
    ])
    return html`<h2>Request alerts</h2>
      <p>Count accepted team requests, including failures and cancellations. See alerts here and in Activity.
      A limit with blocking stops the next request until the period resets at midnight UTC. Weeks start on Monday.</p>
      <form class="oc-form" @submit=${mutate('limit')}>
        <label>Applies to<select name="id">${Array.from(choices, ([id, name]) => html`<option value=${id}>${name}</option>`)}</select></label>
        <div class="oc-actions">
          <label>Period<select name="period">${options(periods)}</select></label>
          <label>Requests<input required name="threshold" min="1" max="10000000" type="number" /></label>
        </div>
        <label><input type="checkbox" name="block" />Block new requests at this limit</label>
        <small>Saving replaces the alert for the same subject and period.</small>
        <div><button class="oc-main">Save request alert</button></div>
      </form>
      ${data.limits.map(l => html`<div class="oc-entry">
        <span>${choices.get(l.target) || 'Expired key'}</span>
        <span>${l.period} · ${l.used} / ${l.threshold} · ${l.block ? 'Auto-lock' : 'Alert only'}</span>
        ${l.used >= l.threshold ? html`<b class="oc-pill">${l.block ? 'Locked' : 'Reached'}</b>` : nothing}
        <button @click=${mutate('unlimit',{id:l.target,period:l.period},'Remove this alert and its limit?')}>Remove alert</button>
      </div>`)}
      <a href="#spending">Manage this browser’s provider spending →</a>`
  }

  function activity(team) {
    const audits = data.audit.slice(0,100)
    return html`<h2>Usage and activity</h2>
      <div class="oc-actions">
        <label>Report period<select @change=${run(async e => {
          period = e.target.value
          await refresh()
        })}>${options([...periods,'All'],period)}</select></label>
        <button class="oc-main" @click=${run(async () => {
          const report = await call('list',{period})
          const audit = report.audit
          while (!signal.aborted && audit.length && audit.length % 101 === 0) {
            const next = await call('list',{period,before:audit.at(-1).idx})
            audit.push(...next.audit)
            if (next.audit.length < 101) break
          }
          if (!signal.aborted) exportJSON({ profile:report.profile, team:team.name, period, since:report.start,
            exported:Date.now(), usage:report.usage, audit }, 'team-activity')
        })}>Export report</button>
      </div>
      <p>${data.start ? 'Since ' + when(data.start) : 'All recorded activity'} ·
        ${data.usage.reduce((n,r) => n + r.requests,0)} requests. Reports exclude prompts, outputs and secrets.</p>
      ${data.usage.length ? html`<div class="oc-table"><table>
        <thead><tr>${['Member','Key','App','Requests','Completed','Failed','Cancelled','Deleted'].map(s => html`<th>${s}</th>`)}</tr></thead>
        <tbody>${data.usage.map(r => html`<tr><td>${r.member}</td><td>${r.key}</td><td>${r.endpoint}</td>
          <td>${r.requests}</td><td>${r.completed}</td><td>${r.failed}</td><td>${r.cancelled}</td><td>${r.deleted}</td></tr>`)}</tbody>
      </table></div>` : nothing}
      <h3>Audit history</h3>
      ${audits.length ? audits.map(row => html`<div class="oc-entry">
        <span>${when(row.at)}</span><span>${row.actor}</span><span>${row.event}</span><span>${row.detail}</span>
      </div>`) : html`<p>No activity in this period.</p>`}
      ${data.audit.length > 100 ? html`<button @click=${run(() => refresh(team.id,audits.at(-1).idx))}>Older events</button>` : nothing}
      <button @click=${run(() => refresh())}>Most recent</button>`
  }
  const views = { Members: members, 'Team keys': keys, Alerts: alerts, Activity: activity }

  function show() {
    const team = data.teams.find(t => t.id === data.team)
    const reached = data.limits.filter(l => l.used >= l.threshold)
    paint(html`${title}${account()}
      ${team ? keyed(team.id, html`<div class="oc-actions">
        <label>Team<select @change=${run(e => {
          secret = null
          return refresh(e.target.value)
        })}>${data.teams.map(t => html`<option value=${t.id} ?selected=${t.id === team.id}>${t.name}</option>`)}</select></label>
        <button @click=${run(() => refresh())}>Refresh</button>
        <button @click=${mutate('lock',{locked:!team.locked},team.locked ? null : 'Pause new requests from all team keys?')}>
          ${team.locked ? 'Resume team' : 'Pause team'}
        </button>
      </div>
      ${team.locked ? html`<p role="status">New requests from team keys are paused. Existing work can finish.</p>` : nothing}
      ${reached.length ? html`<button class="oc-pill" @click=${() => open('Alerts')}>Review alerts · ${reached.length} reached</button>` : nothing}
      <div class="oc-actions">${Object.keys(views).map(tab =>
        html`<button aria-pressed=${tab === active} class=${tab === active ? 'oc-main' : ''} @click=${() => open(tab)}>${tab}</button>`)}
      </div>
      <section class="oc-panel">${views[active](team)}</section>`) : nothing}`)
  }
  await refresh()
}
