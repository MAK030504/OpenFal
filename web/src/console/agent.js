import { html, nothing } from 'lit-html'
import { live } from 'lit-html/directives/live.js'
import { readyName, displayName } from '../model-choice.js'
import { db, list, exportJSON, saveAsset } from './store.js'
import { fileData } from './file-data.js'
import { archive } from './image-archive.js'
import { newChat, projectFrom, buildPlan, refinement, snapshot } from './agent-project.js'
import './agent.css'

const suggestions = [
  'Sunset over a mountain lake', 'A quiet forest at sunrise', 'Ocean and clouds in teal',
  'Night sky above pine trees', 'An autumn valley at sunset', 'A blue forest under moonlight',
]
const running = new Map()

export async function agent(context) {
  const { paint, runner, handle, note, signal, samples } = context
  if (context.id === 'hosted') return (await import('./agent-hosted.js')).hosted(context)
  let projects = (await list('projects')).map(projectFrom)
  let project = projects[0] || projectFrom()
  let chat = project.chats.find((c) => c.id === project.active)
  let offset = 0, waiting = false, models = [], timer
  const selectedModel = () => chat.model || readyName(runner.status) || runner.status?.models?.[0] || ''
  const persist = async () => {
    clearTimeout(timer)
    timer = undefined
    if (!project.name) project.name = chat.draft.trim().slice(0, 36) || 'Untitled project'
    project.at = Date.now()
    projects = [project, ...projects.filter((p) => p.id !== project.id)]
    await db.projects.put(project)
  }
  const storeError = () => note('Browser storage is full or unavailable. Export this project before leaving.')
  const changed = () => {
    clearTimeout(timer)
    timer = setTimeout(() => persist().catch(storeError), 200)
  }
  const flush = () => { if (timer) persist().catch(storeError) }
  signal.addEventListener('abort', flush, { once: true })
  document.querySelector('body > dialog')?.addEventListener('close', show, { signal })
  window.addEventListener('pagehide', flush, { signal })
  const act = (fn) => handle(async (event) => {
    if (waiting || running.has(project.id)) return
    waiting = true
    try {
      await fn(event)
    } finally {
      waiting = false
      show()
    }
  })
  const choose = act(async (e) => {
    const target = e.target.value
    if (timer) await persist()
    project = projects.find((p) => p.id === target) || projectFrom()
    chat = project.chats.find((c) => c.id === project.active)
    if (target) await persist()
  })
  const changeChat = async (target) => {
    project.active = target.id
    chat = target
    await persist()
  }
  const edit = (field, value) => {
    chat[field] = value
    chat.plan = undefined
    changed()
    show()
  }
  const refine = act(async () => {
    if (!runner.status) return runner.open()
    show()
    if (!models.length) {
      note('Looking for local writing models…')
      models = (await runner.agent({})).models
      if (!models.length) throw Error('Install a local chat model in Ollama, then connect again.')
      if (!models.includes(chat.writer)) chat.writer = models[0]
      note('Choose a writer and select Refine locally.')
    } else {
      note('Refining the prompt on this computer…')
      const response = await runner.agent({ model: chat.writer, messages: refinement(project, chat) })
      const before = chat.draft
      chat.draft = response.text.trim().slice(0, 1500)
      chat.plan = buildPlan(chat, selectedModel())
      chat.draft = before
      note('Review the refined prompt below before making a picture.')
    }
    await persist()
  })
  const plan = act(async () => {
    const body = buildPlan(chat, selectedModel())
    if (body.provider === 'comfyui' && (!runner.status?.comfy || !runner.status.models?.includes(body.model))) {
      await persist()
      return runner.open()
    }
    chat.plan = body
    await persist()
  })
  const run = act(async () => {
    if (!chat.plan?.prompt.trim()) throw Error('Review the prompt first.')
    const body = { ...chat.plan, prompt: chat.plan.prompt.trim() }
    if (body.provider === 'comfyui' && (!runner.status?.comfy || !runner.status.models?.includes(body.model))) {
      note('Reconnect the original model, or choose a different model and make a fresh plan.')
      return runner.open()
    }
    const turn = snapshot(chat, body)
    const controller = new AbortController()
    running.set(project.id, controller)
    show()
    try {
      await persist()
      controller.signal.throwIfAborted()
      turn.image = body.provider === 'browser' ? await runner.render(body) : (await runner.generate(body, controller.signal)).image
      turn.state = 'completed'
      chat.draft = ''
      chat.reference = undefined
    } catch (error) {
      turn.state = controller.signal.aborted ? 'stopped' : 'failed'
      turn.error = controller.signal.aborted ? 'Stopped. Check the queue before retrying.' : error.message
      note(turn.error)
    } finally {
      running.delete(project.id)
      await persist().catch(storeError)
      window.dispatchEvent(new CustomEvent('agent-project-updated', { detail: project.id }))
    }
  })
  window.addEventListener('agent-project-updated', async (event) => {
    if (waiting || project.id !== event.detail) return
    const saved = await db.projects.get(event.detail)
    if (!saved || signal.aborted) return
    project = projectFrom(saved)
    chat = project.chats.find((c) => c.id === project.active)
    show()
  }, { signal })

  function show() {
    if (signal.aborted) return
    const controller = running.get(project.id)
    const busy = waiting || !!controller
    const media = chat.turns.filter((turn) => turn.image)
    const disabled = chat.engine === 'comfyui' && (!runner.status?.comfy || !runner.status.models?.includes(selectedModel()))
    const current = chat.plan
    paint(html`<div class="oc-agent">
      <div class="oc-title"><h1>Agent</h1>
        <a href="#agent/hosted">Hosted chat · paid key</a>
        <select aria-label="Project" ?disabled=${busy} @change=${choose}>
          <option value="">New project</option>
          ${projects.map((p) => html`<option value=${p.id} ?selected=${p.id === project.id}>${p.name}</option>`)}
        </select>
      </div>
      <p>Plan a picture, refine the prompt on your computer and choose which drafts to make.</p>
      <div class="ag-work">
        <aside class="oc-panel">
          <label>Project name<input maxlength="100" .value=${live(project.name)} ?disabled=${busy}
            @change=${act(async (e) => { project.name = e.target.value.trim(); await persist() })}></label>
          <div class="ag-chats">
            ${project.chats.map((item) => html`<button ?disabled=${busy} aria-pressed=${item === chat} @click=${act(() => changeChat(item))}>${item.name}</button>`)}
            <button ?disabled=${busy} @click=${act(async () => {
              const next = newChat()
              project.chats.push(next)
              await changeChat(next)
            })}>＋ New chat</button>
            <button ?disabled=${busy} @click=${act(async () => {
              const next = { ...structuredClone(chat), id: crypto.randomUUID(), name: 'Copy · ' + chat.name }
              project.chats.push(next)
              await changeChat(next)
            })}>Fork chat</button>
          </div>
          <label>Project memory<textarea rows="4" maxlength="4000" placeholder="Style and directions for the local writer"
            .value=${live(project.memory)} ?disabled=${busy} @input=${(e) => { project.memory = e.target.value; changed() }}></textarea></label>
          <button ?disabled=${busy} @click=${act(async () => { await persist(); note('Project saved on this device.') })}>Save project</button>
          <button @click=${() => exportJSON(project, 'agent-project')}>Export project</button>
          ${project.name ? html`<button ?disabled=${busy} @click=${act(async () => {
            if (!confirm('Delete this project and all of its chats? Saved assets stay in the library.')) return
            clearTimeout(timer)
            timer = undefined
            await db.projects.delete(project.id)
            projects = projects.filter((p) => p !== project)
            project = projectFrom()
            chat = project.chats[0]
          })}>Delete project</button>` : nothing}
        </aside>
        <div class="ag-chat">
          ${chat.turns.length ? chat.turns.map((turn) => html`<article class="oc-panel">
            <p>${turn.prompt}</p>
            ${turn.image ? html`<img alt="Generated image" src=${turn.image} />` : html`<p>${turn.error || (controller ? 'Making your picture…' : 'Interrupted. Check Requests before trying again.')}</p>`}
            <small>${turn.body?.model ? displayName(turn.body.model) : 'Landscape Studio'} ${turn.body ? '· Seed ' + turn.body.seed : ''}</small>
            <div class="oc-actions">
              <button ?disabled=${busy} @click=${act(async () => {
                chat.draft = turn.prompt
                chat.engine = turn.engine
                chat.reference = turn.body?.image
                chat.model = turn.body?.model
                chat.strength = turn.body?.strength ?? 0.65
                chat.ratio = turn.body?.width === turn.body?.height ? '1:1' : turn.body?.width < turn.body?.height ? '2:3' : '3:2'
                chat.plan = turn.body && { ...turn.body }
                await persist()
              })}>${turn.image ? 'Reuse prompt' : 'Review retry'}</button>
              ${turn.image ? html`<button ?disabled=${busy} @click=${act(async () => {
                chat.engine = 'comfyui'
                edit('reference', turn.image)
                await persist()
              })}>Use as reference</button>
              <button @click=${handle(async () => {
                const asset = await saveAsset(turn.image, turn.prompt.slice(0, 64), 'Agent')
                location.hash = 'editor/' + asset
              })}>Edit copy</button>` : nothing}
            </div>
          </article>`) : html`<div class="oc-suggest">
            ${suggestions.slice(0, 3).map((_, i) => html`<button ?disabled=${busy} @click=${() => edit('draft', suggestions[(i + offset) % suggestions.length])}>
              <img alt="" src=${samples[i % samples.length]}>${suggestions[(i + offset) % suggestions.length]}</button>`)}
            <button @click=${() => { offset = (offset + 3) % suggestions.length; show() }}>Shuffle</button>
          </div>`}
          ${current ? html`<div class="oc-panel"><h3>Review plan</h3>
            <p>Make one ${current.width} × ${current.height} picture with ${current.model ? displayName(current.model) : 'Landscape Studio'} and save it to Assets. No provider fees.</p>
            ${current.image ? html`<img class="ag-thumb" src=${current.image} alt="Plan reference">` : nothing}
            <textarea aria-label="Edit prompt" maxlength="1500" ?disabled=${busy} .value=${live(current.prompt)}
              @input=${(e) => { current.prompt = e.target.value; changed() }}></textarea>
            <button class="oc-main" ?disabled=${busy} @click=${run}>${disabled ? 'Set up model' : 'Approve & run'}</button>
            <button ?disabled=${busy} @click=${() => edit('plan', undefined)}>Discard plan</button>
          </div>` : nothing}
          ${controller ? html`<button @click=${() => controller.abort()}>Stop generation</button>` : nothing}
          <form class="oc-compose oc-panel" @submit=${plan}>
            <textarea aria-label="Picture prompt" required maxlength="1500" ?disabled=${busy} .value=${live(chat.draft)}
              placeholder="Describe what you want to create…" @input=${(e) => edit('draft', e.target.value)}></textarea>
            <div class="oc-actions">
              <select aria-label="Engine" ?disabled=${busy} @change=${(e) => {
                if (e.target.value === 'browser') chat.reference = undefined
                edit('engine', e.target.value)
              }}><option value="browser" ?selected=${chat.engine === 'browser'}>Browser landscape</option>
                <option value="comfyui" ?selected=${chat.engine === 'comfyui'}>Local image model</option>
              </select>
              <select aria-label="Picture shape" ?disabled=${busy} @change=${(e) => edit('ratio', e.target.value)}>
                ${['3:2','1:1','2:3'].map((r) => html`<option ?selected=${r === chat.ratio}>${r}</option>`)}
              </select>
              ${chat.engine === 'comfyui' ? html`
                ${runner.status?.models?.length ? html`<select aria-label="Local image model" ?disabled=${busy} @change=${(e) => edit('model', e.target.value)}>
                  ${runner.status.models.map((m) => html`<option value=${m} ?selected=${m === selectedModel()}>${displayName(m)}</option>`)}
                </select>` : nothing}
                <label>Reference picture<input aria-label="Reference" ?disabled=${busy} type="file" accept="image/png,image/jpeg,image/webp"
                  @change=${act(async (e) => {
                    if (e.target.files[0]) edit('reference', await fileData(e.target.files[0]))
                    e.target.value = ''
                  })}></label>
                ${chat.reference ? html`<img class="ag-thumb" src=${chat.reference} alt="Reference picture">
                  <label>Redraw strength<input type="range" min=".05" max="1" step=".05" ?disabled=${busy} .value=${String(chat.strength)}
                    @input=${(e) => edit('strength', e.target.valueAsNumber)}></label>
                  <button type="button" ?disabled=${busy} @click=${() => edit('reference', undefined)}>Remove reference</button>` : nothing}
              ` : nothing}
              ${models.length ? html`<select aria-label="Ollama model" ?disabled=${busy} @change=${(e) => edit('writer', e.target.value)}>
                ${models.map((m) => html`<option ?selected=${m === chat.writer}>${m}</option>`)}
              </select>` : nothing}
              <button type="button" ?disabled=${busy} @click=${refine}>${models.length ? 'Refine locally' : 'Connect Ollama'}</button>
              <button class="oc-main" ?disabled=${busy}>${disabled ? 'Set up image model' : 'Plan image ↑'}</button>
            </div>
          </form>
        </div>
        <aside class="oc-panel ag-media"><h3>Chat media</h3>
          <button @click=${handle(async () => {
            const { sequence } = await import('./agent-sequence.js')
            sequence(signal, media.map(turn => ({ url: turn.image, label: turn.prompt.slice(0, 50) })))
          })}>Edit video sequence</button>
          ${media.length ? html`<button @click=${handle(() => archive(media.map((turn) => ({ data: turn.image }))))}>Save pictures</button>
            ${media.map((turn) => html`<a download=${'picture.' + turn.image.split(';')[0].split('/').at(-1)} href=${turn.image}><img src=${turn.image} alt=${turn.prompt}>Download</a>`)}
          ` : html`<p>Finished pictures appear here.</p>`}
        </aside>
      </div>
    </div>`)
  }
  show()
}
