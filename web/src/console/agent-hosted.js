import Dexie from 'dexie'
import { html, nothing } from 'lit-html'
import { live } from 'lit-html/directives/live.js'
import { attachment } from '../media/provider.js'
import { fileData } from './file-data.js'
import { exportJSON, usd } from './store.js'

// Acknowledgements can get lost. Persist the precise request and its
// idempotency key before the SDK sends it. Recovery never creates a new key.
const db = new Dexie('openfal-agent-commands')
db.version(1).stores({ commands: 'chat', responses: 'chat' })
const progressing = (r) => r && ['queued', 'running', 'cancelling'].includes(r.fal.phase) && !r.fal.pending_submission
const promptOf = (input) => typeof input === 'string' ? input :
  input.flatMap((message) => message.content).map((part) => part.text || '[attachment]').join(' ')
const usable = (url) => /^https:\/\//.test(url)
const external = (entry) => entry.type === 'output' && entry.item.type === 'fal.artifact'

export async function hosted({ paint, handle, runner, signal, note }) {
  let projects = [], chats = [], history = [], models = [], notes = [], docs = [], skills = [], queue = []
  let project, chat, response, pending, plan, cursor, timer, pollError
  let sequencer, busy = false, draft = '', files = [], writer = '', skill = '', ratio = ''
  const keyReady = () => runner.status?.providers?.includes('fal')
  const call = async (action, fields = {}) => {
    if (!keyReady()) throw Error('Pair your computer and set up a key with Agent permission.')
    const reply = await runner.agent({ hosted: true, action, project, chat, ...fields })
    return reply.data
  }
  const act = (fn) => handle(async (e) => {
    if (busy) return
    clearTimeout(timer)
    busy = true
    try {
      // Read form fields before rendering busy controls.
      const work = fn(e)
      show()
      await work
    } finally {
      busy = false
      show()
      watch()
    }
  })
  async function resources() {
    ;[notes, docs, skills] = await Promise.all([
      call('memory').then((m) => m.notes), call('documents'), call('skills'),
    ])
  }
  async function messages(more = false) {
    const page = await call('history', { cursor: more ? cursor : undefined })
    history = [...(more ? history : []), ...page.data].sort((a, b) => a.sequence_number - b.sequence_number)
    cursor = page.next_cursor
  }
  async function latest(id) {
    const result = await call('check', { id })
    if (result.fal.conversation_id !== chat) throw Error('Choose the chat containing this response.')
    response = result
    pollError = undefined
    await db.responses.put({ chat, id })
  }
  async function openChat(value) {
    chat = value
    history = []
    response = pending = plan = cursor = pollError = undefined
    draft = skill = ''
    files = []
    queue = []
    if (!chat) return
    pending = await db.commands.get(chat)
    await messages()
    const saved = await db.responses.get(chat)
    const id = history.findLast((item) => item.response_id)?.response_id || saved?.id
    if (id) await latest(id)
  }
  async function openProject(value) {
    project = value
    await openChat()
    notes = docs = skills = chats = []
    if (!project) return
    chats = await call('chats')
    await resources()
  }
  async function connect() {
    if (!keyReady()) {
      runner.open(true)
      document.querySelector('#chooseProvider').open = true
      return
    }
    projects = await call('projects')
    models = await call('models')
    if (project && !projects.some((p) => p.id === project)) await openProject()
  }
  async function execute(command) {
    pending = command
    await db.commands.put(command)
    const data = await call(command.action, command)
    if (command.action === 'editPlan') plan = data
    else {
      response = data
      pollError = undefined
      if (command.action === 'send') {
        draft = ''
        files = []
      }
      await db.responses.put({ chat, id: response.id })
      if (command.action === 'answer' && response.fal.pending_submission?.input_request_id === command.request) {
        // Same answer, request ID and key are needed even though the answer is saved.
        await messages()
        return
      }
    }
    await db.commands.delete(chat)
    pending = undefined
    if (command.action !== 'editPlan') await messages()
  }
  async function command(action, fields = {}) {
    if (pending) throw Error('Resolve the unconfirmed action first.')
    const message = action === 'cancel' ? 'Request cancellation? Work already started may still be charged.' :
      action === 'editPlan' ? 'Save the edited plan on your hosted account?' :
      'Send this action to the hosted Agent? It may use paid models, attached files and connected services.'
    if (!confirm(message)) return
    await execute({ action, ...structuredClone(fields), chat, confirmed: true, key: crypto.randomUUID() })
  }
  function watch() {
    clearTimeout(timer)
    if (signal.aborted || busy || pollError || !progressing(response)) return
    timer = setTimeout(async () => {
      const before = response
      try {
        const data = await call('check', { id: before.id })
        if (signal.aborted || busy || response !== before || data.fal.conversation_id !== chat) return
        if (data.fal.sequence_number >= before.fal.sequence_number) response = data
      } catch (error) {
        if (response === before) pollError = error.message
      }
      show()
      watch()
    }, 3000)
  }
  const refreshQueue = async () => { queue = (await call('queue')).items }
  const queueAction = (action, fields) => act(async () => {
    if (!confirm('Apply this queue change? Resumed jobs may incur charges.')) return
    await call(action, { ...fields, confirmed: true })
    await refreshQueue()
  })
  const openPlan = (id) => act(async () => { plan = await call('plan', { id }) })
  const question = (item) => html`<div class="oc-panel">
    <h3>${item.prompt}</h3>
    ${item.kind === 'approval' ? html`<div class="oc-actions">
      ${item.accepted_answers.map((decision) => html`<button ?disabled=${busy || !!pending}
        @click=${act(() => command('answer', { id: response.id, request: item.id, answer: { kind: 'approval', decision } }))}>
        ${decision === 'approve' ? 'Approve paid action' : 'Decline'}</button>`)}
    </div>` : html`<form @submit=${act((e) => {
      const data = new FormData(e.target)
      const answers = item.questions.map((q) => {
        const selected_option_ids = data.getAll(q.id)
        const text = data.get('text-' + q.id)?.trim()
        if (!text && !selected_option_ids.length) throw Error('Answer each question before continuing.')
        return { question_id: q.id, selected_option_ids, ...(text && { text }) }
      })
      return command('answer', { id: response.id, request: item.id, answer: { kind: 'answers', answers } })
    })}>
      ${item.questions.map((q) => html`<fieldset><legend>${q.text}</legend>
        ${q.options.map((option) => html`<label><input type=${q.multiple ? 'checkbox' : 'radio'} name=${q.id} value=${option.id}>${option.label}</label>`)}
        ${q.allow_text ? html`<textarea name=${'text-' + q.id} maxlength="2000" aria-label=${q.text}></textarea>` : nothing}
      </fieldset>`)}
      <button ?disabled=${busy || !!pending}>Send answers</button>
    </form>`}
  </div>`
  const message = (item) => item.type === 'message' ? html`
    ${item.content.map((part) => part.kind === 'plan' ? html`<p>${part.fallback_text}</p>
      <button ?disabled=${busy} @click=${openPlan(part.id)}>Review plan</button>` : html`<p>${part.text || part.fallback_text}</p>`)}
  ` : item.type === 'fal.operation' ? html`<p>${item.name} · ${item.status}
    ${item.progress ? html`${item.progress.message} ${item.progress.completed} ${item.progress.total ? 'of ' + item.progress.total : ''}` : nothing}
    ${item.error?.message}</p>` : nothing

  const editPlan = () => html`<form class="oc-panel" @submit=${act((e) => {
    const steps = [...e.target.querySelectorAll('[data-step]')].map((row, i) => {
      const step = plan.data.steps[i]
      return { id: step.id, label: row.value, endpoint_id: step.endpoint_id ?? null, model_pinned: !!step.model_pinned, requires_approval: true }
    })
    return command('editPlan', { id: plan.id, revision: plan.revision, steps })
  })}>
    <h3>${plan.data.title || 'Plan'} · Version ${plan.revision}</h3>
    ${plan.data.steps.map((step, i) => html`<label>Step ${i + 1} ${step.endpoint_id || ''}
      <textarea required maxlength="500" data-step .value=${live(step.label)} ?disabled=${busy}
        @input=${(e) => { step.label = e.target.value; plan.edited = true; show() }}></textarea></label>`)}
    <div class="oc-actions">
      <button ?disabled=${busy || !!pending}>Save changes with approval at each step</button>
      <button type="button" ?disabled=${busy || !!pending || !!plan.edited} @click=${act(() => command('runPlan', { id: plan.id, revision: plan.revision }))}>Run reviewed version · paid</button>
      <button type="button" ?disabled=${busy} @click=${openPlan(plan.id)}>Refresh plan</button>
    </div>
  </form>`

  const skillForm = (item) => html`<form @submit=${act(async (e) => {
    if (!confirm('Save these instructions as a skill in your hosted account?')) return
    await call('skill', { ...Object.fromEntries(new FormData(e.target)), id: item?.id, confirmed: true })
    if (!item) e.target.reset()
    await resources()
  })}>
    <label>Name<input name="name" required maxlength="80" .value=${item?.name || ''}></label>
    <label>Description<input name="description" required maxlength="500" .value=${item?.description || ''}></label>
    <label>Instructions<textarea name="text" required maxlength="12000" .value=${item?.body || ''}></textarea></label>
    <button ?disabled=${busy}>Save skill</button>
    ${item ? html`<button type="button" ?disabled=${busy} @click=${act(async () => {
      if (!confirm('Delete this hosted skill from your account?')) return
      await call('removeSkill', { id: item.id, confirmed: true })
      if (skill === item.name) skill = ''
      await resources()
    })}>Delete skill</button>` : nothing}
  </form>`
  const library = () => html`<aside class="oc-panel">
    <h3>Hosted projects</h3>
    <select aria-label="Hosted project" ?disabled=${busy} @change=${act((e) => openProject(e.target.value))}>
      <option value="">Choose a project</option>${projects.map((p) => html`<option value=${p.id} ?selected=${p.id === project}>${p.name}</option>`)}
    </select>
    <button ?disabled=${busy} @click=${act(async () => {
      const name = prompt('Name the project to create on your hosted account')
      if (!name?.trim()) return
      const created = await call('newProject', { name, confirmed: true })
      await connect()
      await openProject(created.id)
    })}>Create hosted project</button>
    ${project ? html`
      ${chats.map((c) => html`<button ?disabled=${busy} aria-pressed=${chat === c.id} @click=${act(() => openChat(c.id))}>${c.title || c.id}</button>`)}
      <button ?disabled=${busy} @click=${act(async () => {
        const name = prompt('Name the chat to create in this hosted project')
        if (!name?.trim()) return
        const created = await call('newChat', { name, confirmed: true })
        chats = await call('chats')
        await openChat(created.id)
      })}>＋ New hosted chat</button>
      <details><summary>Project memory</summary>
        ${notes.map((n) => html`<p>${n.content}</p>
        <button ?disabled=${busy} @click=${act(async () => {
          const text = prompt('Update this hosted preference', n.content)
          if (!text?.trim()) return
          await call('updateMemory', { id: n.id, text, confirmed: true })
          await resources()
        })}>Edit</button>
        <button ?disabled=${busy} @click=${act(async () => {
          await call('pinMemory', { id: n.id, pinned: !n.pinned, confirmed: true })
          await resources()
        })}>${n.pinned ? 'Unpin' : 'Pin'}</button>
        <button ?disabled=${busy} @click=${act(async () => {
          if (!confirm('Remove this preference from the hosted project?')) return
          await call('removeMemory', { id: n.id, confirmed: true })
          await resources()
        })}>Remove preference</button>`)}
        <button ?disabled=${busy} @click=${act(async () => {
          const text = prompt('Add a preference to this hosted project')
          if (!text?.trim()) return
          await call('addMemory', { text, confirmed: true })
          await resources()
        })}>Add preference</button>
      </details>
      <details><summary>Project documents</summary>
        ${docs.map((d) => html`<p>${d.fileName} · ${d.status} ${d.error}</p>
        ${d.error ? html`<button ?disabled=${busy} @click=${act(async () => {
          if (!confirm('Retry processing this document on the provider?')) return
          await call('retryDocument', { id: d.assetId, confirmed: true })
          await resources()
        })}>Retry document</button>` : html`<button ?disabled=${busy} @click=${act(async () => {
          if (d.preview) delete d.preview
          else d.preview = await call('previewDocument', { id: d.assetId })
        })}>${d.preview ? 'Hide preview' : 'Preview document'}</button>
        ${d.preview ? html`<p>${d.preview.text}${d.preview.truncated ? '…' : ''}</p>` : nothing}`}
        <button ?disabled=${busy} @click=${act(async () => {
          if (!confirm('Remove this hosted document?')) return
          await call('removeDocument', { id: d.assetId, confirmed: true })
          await resources()
        })}>Remove document</button>`)}
        <label>Upload text or Markdown<input type="file" accept=".txt,.md" ?disabled=${busy} @change=${act(async (e) => {
          const file = e.target.files[0]
          e.target.value = ''
          if (!file || !confirm('Upload this document to the hosted project?')) return
          if (file.size > 500000) throw Error('Choose a document under 500 KB.')
          await call('document', { name: file.name, text: await file.text(), confirmed: true })
          await resources()
        })}></label>
      </details>
      <details><summary>Custom skills</summary>
        ${skills.filter((s) => s.origin === 'user' && !s.sourceRepo && !Object.keys(s.references).length && !Object.keys(s.assets).length)
          .map((s) => html`<details><summary>${s.name}</summary>${skillForm(s)}</details>`)}
        <h3>New skill</h3>
        ${skillForm()}
      </details>
      <button ?disabled=${busy} @click=${act(resources)}>Refresh resources</button>
    ` : nothing}
  </aside>`

  const result = (artifact) => html`<div>
    ${artifact.files?.filter((f) => usable(f.url)).map((file) => html`
      ${artifact.media_type === 'image' ? html`<img src=${file.url} referrerpolicy="no-referrer" alt="Hosted result">` :
        artifact.media_type === 'video' ? html`<video controls src=${file.url}></video>` :
        artifact.media_type === 'audio' ? html`<audio controls src=${file.url}></audio>` : nothing}
      <a href=${file.url} target="_blank" rel="noopener noreferrer">Open original · ${file.role}</a>
    `)}
    ${artifact.data != null ? html`<button @click=${() => exportJSON(artifact.data, 'agent-output')}>Save result data</button>` : nothing}
    <button ?disabled=${busy} @click=${handle(() => {
      if (files.length >= 8) throw Error('Attach up to eight references.')
      files.push({ type: 'fal.input_artifact', artifact_id: artifact.id })
      show()
    })}>Attach to next request</button>
    <button ?disabled=${busy} @click=${act(async () => {
      Object.assign(artifact, await call('refreshFile', { id: artifact.id }))
    })}>Refresh links</button>
  </div>`
  const queueControls = () => html`<details class="oc-panel"><summary>Queue</summary>
    <div class="oc-actions"><button ?disabled=${busy} @click=${act(refreshQueue)}>Check queue</button>
    ${queue.length ? html`<button ?disabled=${busy} @click=${queueAction('pause', { halted: !queue.some((t) => t.halted) })}>
      ${queue.some((t) => t.halted) ? 'Resume queue' : 'Pause queue'}</button>` : nothing}</div>
    ${queue.map((t) => html`<p>${t.position} · ${t.prompt || t.stepLabel}</p>
      ${t.kind === 'prompt' ? html`<button ?disabled=${busy} @click=${act(async () => {
        const text = prompt('Replace this queued prompt', t.prompt)
        if (!text?.trim()) return
        await call('edit', { id: t.turnId, text, confirmed: true })
        await refreshQueue()
      })}>Edit queued prompt</button>` : nothing}
      <button ?disabled=${busy} @click=${queueAction('remove', { id: t.turnId })}>Cancel queued turn</button>`)}
  </details>`
  const compose = () => html`<form class="oc-panel oc-compose" @submit=${act(() => command('send', {
    text: draft, files, model: writer, skills: skill ? [skill] : [], preferences: ratio ? { aspect_ratio: ratio } : {},
  }))}>
    <label>Message<textarea rows="4" required maxlength="6000" .value=${live(draft)} ?disabled=${busy}
      placeholder="Plan three garden scenes, then ask me to review them." @input=${(e) => { draft = e.target.value }}></textarea></label>
    <div class="oc-actions">
      <select aria-label="Writer" ?disabled=${busy} @change=${(e) => { writer = e.target.value }}>
        <option value="">Default writer</option>
        ${models.map((m) => html`<option value=${m.id} ?selected=${m.id === writer}>${m.label}</option>`)}
      </select>
      <select aria-label="Shape" ?disabled=${busy} @change=${(e) => { ratio = e.target.value }}>
        <option value="">Default shape</option>${['1:1', '16:9', '9:16', '3:2', '2:3'].map((r) => html`<option ?selected=${ratio === r}>${r}</option>`)}
      </select>
      <select aria-label="Activate skill" ?disabled=${busy} @change=${(e) => { skill = e.target.value }}>
        <option value="">No new skill</option>
        ${skills.filter((s) => !s.disabled && !s.shadowed).map((s) => html`<option value=${s.name} ?selected=${s.name === skill}>${s.name}</option>`)}
      </select>
    </div>
    ${files.map((file, i) => html`<button type="button" ?disabled=${busy} @click=${() => { files.splice(i, 1); show() }}>Remove ${file.artifact_id || 'reference ' + (i + 1)}</button>`)}
    <label>Upload picture · sent to provider<input type="file" accept="image/jpeg,image/png,image/webp" ?disabled=${busy || files.length >= 8} @change=${act(async (e) => {
      const file = e.target.files[0]
      e.target.value = ''
      if (!file || !confirm('Upload this picture to your provider now?')) return
      const { url } = await call('upload', { source: await fileData(file), confirmed: true })
      files.push({ type: 'input_image', image_url: url })
    })}></label>
    <label>Upload a clip or sound · sent to provider, up to 10 MiB
      <input type="file" accept="video/mp4,video/webm,audio/wav,audio/x-wav,audio/mpeg" ?disabled=${busy || files.length >= 8}
        @change=${act(async (e) => {
          const file = e.target.files[0]
          e.target.value = ''
          if (!file) return
          if (!['video/mp4', 'video/webm', 'audio/wav', 'audio/x-wav', 'audio/mpeg'].includes(file.type))
            throw Error('Choose an MP4, WebM, WAV or MP3.')
          if (!confirm('Upload this file to your provider now?')) return
          const { url } = await call('upload', { source: await attachment(file, signal), confirmed: true })
          files.push({ type: 'input_file', file_url: url, mime_type: file.type })
        })}></label>
    <details><summary>Start with a hosted tool</summary>
      <p>Enable connections in your provider’s settings. Availability depends on your account. File processing runs in the provider’s sandbox. A skill can stay active in this chat.</p>
      <button type="button" ?disabled=${busy} @click=${act(async () => {
        sequencer = await call('sequenceSetting')
      })}>Check video sequence setting</button>
      ${sequencer ? typeof sequencer.enabled !== 'boolean'
        ? html`<p>This account did not return a video sequence setting.</p>`
        : html`<button type="button" ?disabled=${busy} @click=${act(async () => {
          if (!confirm('Change video sequences for your whole hosted account?')) return
          sequencer = await call('sequenceSetting', { enabled: !sequencer.enabled, confirmed: true })
        })}>${sequencer.enabled ? 'Disable' : 'Enable'} hosted video sequences</button>`
        : nothing}
      ${[
        ['Check connections', 'List the connected services available to this chat without reading or changing any files.'],
        ['Arrange pictures', 'Use the hosted sandbox to make a contact sheet of my attached pictures. Return the sheet as an image.'],
        ['Plan a sequence', 'Plan a video sequence from the attached clips in order, then ask me to approve the cuts before rendering.'],
      ].map(([title, example]) => html`<button type="button" ?disabled=${busy} @click=${() => {
        if (!draft || confirm('Replace the message draft with this example?')) { draft = example; show() }
      }}>${title}</button>`)}
    </details>
    <button class="oc-main" ?disabled=${busy || !!pending}>Review & send · paid</button>
  </form>`

  function show() {
    if (signal.aborted) return
    const costs = response?.usage?.cost
    const media = new Map(history.filter(external).map((e) => [e.item.id, e.item]))
    for (const artifact of response?.artifacts || []) media.set(artifact.id, artifact)
    paint(html`<div class="oc-agent">
      <div class="oc-title"><h1>Hosted agent</h1><a href="#agent">Local projects</a>
        <button ?disabled=${busy} @click=${act(connect)}>${keyReady() ? 'Refresh projects' : 'Set up provider key'}</button></div>
      <p>Work with a hosted assistant on images, videos and files. Messages use a paid key with Agent permission.</p>
      ${busy ? html`<small>Waiting for the provider…</small>` : nothing}
      ${keyReady() ? html`<div class="ag-work">
        ${library()}
        <div class="ag-chat">
          ${chat ? html`
            <div class="oc-actions">
              <button ?disabled=${busy} @click=${act(() => messages())}>Refresh chat</button>
              <button ?disabled=${busy} @click=${act(async () => {
                if (!confirm('Copy this chat to a new hosted project?')) return
                await call('fork', { confirmed: true })
                await connect()
                await openProject()
                note('Chat copied. Refresh projects to open its new project once the provider finishes placing it.')
              })}>Fork chat</button>
              <button @click=${() => exportJSON({ history, response }, 'hosted-chat')}>Export loaded chat</button>
            </div>
            ${cursor ? html`<button ?disabled=${busy} @click=${act(() => messages(true))}>Load more messages</button>` : nothing}
            ${history.filter((entry) => entry.type === 'input' || (entry.type === 'output' && entry.item.type === 'message' && entry.response_id !== response?.id)).map((entry) =>
              html`<article class="oc-panel">${entry.type === 'input' ? html`<p>${promptOf(entry.input)}</p>` : message(entry.item)}
                ${entry.response_id ? html`<button ?disabled=${busy} @click=${act(() => latest(entry.response_id))}>Check this response</button>` : nothing}</article>`)}
            ${pending ? html`<div class="oc-panel">
              <p>Unconfirmed action · ${pending.action}. Check the chat before retrying this same request.</p>
              <button ?disabled=${busy} @click=${act(async () => {
                if (confirm('Retry this exact hosted action with its original request key? Provider fees may apply.')) await execute(pending)
              })}>Retry same request</button>
              <button ?disabled=${busy} @click=${act(async () => {
                if (!confirm('Forget only the saved retry? This will not cancel work already accepted.')) return
                await db.commands.delete(chat)
                pending = undefined
              })}>Forget local retry</button>
            </div>` : nothing}
            ${response ? html`<article class="oc-panel">
              <strong>${response.status.replaceAll('_', ' ')} · ${response.fal.phase.replaceAll('_', ' ')}</strong>
              ${response.output.map(message)}
              ${response.fal.pending_submission ? html`<p>The provider saved your answer but could not continue.
                ${response.fal.pending_submission.error.message}
                ${pending ? 'Retry the same request.' : 'Use the device where you sent the answer to retry.'}</p>` : nothing}
              ${response.error ? html`<p>${response.error.message}</p>` : nothing}
              ${costs ? html`<p>Estimate ${costs.estimated == null ? 'unavailable' : usd.format(costs.estimated)} · Charged ${costs.settled == null ? 'pending' : usd.format(costs.settled)}</p>` : nothing}
              ${pollError ? html`<p>${pollError}</p>` : nothing}
              <button ?disabled=${busy} @click=${act(() => latest(response.id))}>Check response</button>
              ${response.fal.phase !== 'finished' ? html`<button ?disabled=${busy || !!pending} @click=${act(() => command('cancel', { id: response.id }))}>Request cancellation</button>` : nothing}
            </article>
            ${response.pending.map(question)}` : nothing}
            ${plan ? editPlan() : nothing}
            ${queueControls()}
            ${compose()}
          ` : html`<p>Choose a project, then open a chat or start a new one.</p>`}
        </div>
        <aside class="oc-panel ag-media"><h3>Chat media</h3>
          <button @click=${handle(async () => {
            const { sequence } = await import('./agent-sequence.js')
            const files = Array.from(media.values()).flatMap(item => item.files || [])
            sequence(signal, files.filter(f => usable(f.url) && /^(image|video|audio)\//.test(f.mime_type))
              .map(f => ({ url: f.url, mime: f.mime_type, label: f.role + ' · ' + f.mime_type })))
          })}>Edit video sequence on device</button>
          ${Array.from(media.values(), result)}</aside>
      </div>` : nothing}
    </div>`)
  }
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  document.querySelector('body > dialog')?.addEventListener('close', () => {
    if (!busy && keyReady()) act(connect)()
    else show()
  }, { signal })
  show()
  if (keyReady()) await act(connect)()
}
