import { readyName, displayName } from '../model-choice.js'
import { html, nothing } from 'lit-html'
import { db, list, saveAsset } from './store.js'
import { fileData } from './file-data.js'
import { falOperations } from '../models/fal.js'
export { training } from './training.js'
export { editor } from './editor.js'

const hosted = 'fal-ai/flux/schnell'
const suggestions = [
  'Sunset over a mountain lake',
  'A quiet forest at sunrise',
  'Ocean and clouds in teal',
  'Night sky above pine trees',
  'An autumn valley at sunset',
  'A blue forest under moonlight',
]

export async function agent({ paint, runner, handle, note, signal, samples, root, recover }) {
  let projects = await list('projects'), project = projects[0], busy = '', offset = 0
  let engine = 'browser', attachment, plan, checkpoint, models = [], model = '', count = 1, stop = false
  if (signal.aborted) return
  let currentRender
  signal.addEventListener('abort', () => currentRender?.abort(), { once: true })
  const save = async () => {
    project.at = Date.now()
    await db.projects.put(project)
    projects = await list('projects')
  }
  const draft = () => root.querySelector('.oc-compose textarea')
  const updatePrompt = (prompt) => {
    plan = null
    draft().value = prompt
    draft().focus()
    show()
  }
  const refine = handle(async () => {
    if (busy) return
    if (!runner.status) return runner.open()
    const prompt = draft().value.trim()
    busy = model ? 'Rewriting your prompt locally…' : 'Looking for installed chat models…'
    show()
    try {
      if (!model) {
        models = (await runner.agent({})).models
        if (!models.length) throw Error('Install a local Ollama text model first.')
        model = models[0]
      } else {
        if (!prompt) throw Error('Describe your image before refining.')
        const messages = [
          ...(project?.turns || []).slice(-3).map(t => ({ role: 'assistant', content: t.prompt })),
          { role: 'user', content: prompt },
        ]
        plan = (await runner.agent({ model, messages })).text.trim().slice(0, 1500)
        if (!plan) throw Error('The local model returned no text. Try a different description.')
      }
    } finally {
      busy = ''
      show()
    }
  })
  const run = handle(async () => {
    if (busy) return
    const prompt = plan?.trim()
    if (!prompt) throw Error('Add a description to your plan before running.')
    if (engine === 'comfyui' && !runner.status?.models?.includes(checkpoint))
      throw Error('Choose an installed image model or open setup.')
    if (engine === 'fal') {
      if (!runner.status?.providers?.includes('fal')) return runner.open(true)
      if (!confirm('Send this prompt to fal for one paid image?')) return
    }
    stop = false
    const total = engine === 'fal' ? 1 : count
    try {
      for (let i = 0; i < total && !stop && !signal.aborted; i++) {
        const seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1
        const turn = { prompt, engine, seed }
        busy = engine === 'fal' ? 'Sending to fal…' : 'Making picture ' + (i + 1) + ' of ' + total + '…'
        show()
        const body = { provider: engine, prompt, seed, width: 768, height: 512 }
        if (engine === 'comfyui') {
          turn.model = body.model = checkpoint
          if (attachment) body.image = attachment
          currentRender = new AbortController()
          show()
          const result = await runner.generate(body, currentRender.signal)
          currentRender = undefined
          turn.image = result.image
          turn.asset = result.assetId
        } else if (engine === 'browser') {
          const result = await runner.render(body, { withAsset: true })
          turn.image = result.image
          turn.asset = result.assetId
        } else turn.request = await falOperations(runner).submit(hosted, {prompt, seed})
        if (!project) project = { id: crypto.randomUUID(), name: prompt.slice(0, 36), turns: [] }
        project.turns.push(turn)
        await save()
        if (turn.request && !signal.aborted) recover(hosted, turn.request)
      }
      if (stop) note('The batch stopped. Finished pictures are in the project.')
      plan = attachment = null
      if (!signal.aborted) draft().value = ''
    } finally {
      currentRender = undefined
      busy = ''
      show()
    }
  })
  const useReference = handle(async (event) => {
    const field = event.target
    const file = field.files?.[0]
    if (!file) return
    busy = 'Reading the reference picture…'
    show()
    try {
      attachment = await fileData(file)
    } finally {
      field.value = ''
      busy = ''
      show()
    }
  })
  function turnCard(turn, index) {
    const ext = turn.image?.split(';')[0].split('/')[1]
    return html`<article class="oc-panel">
      ${turn.image ? html`<a href=${turn.image} download=${'picture-' + (index + 1) + '.' + ext}>
        <img src=${turn.image} loading="lazy" alt=${turn.prompt} />Download picture
      </a>` : nothing}
      <p>${turn.prompt}</p>
      <small>${turn.model ? displayName(turn.model) : turn.engine}</small>
      <div class="oc-actions">
        <button ?disabled=${!!busy} @click=${() => updatePrompt(turn.prompt)}>Reuse prompt</button>
        ${turn.request ? html`<button @click=${() => recover(hosted, turn.request)}>View in Queue</button>` : nothing}
        ${turn.image ? html`
          <button ?disabled=${!!busy} @click=${handle(async () => {
            if (!turn.asset || !(await db.assets.get(turn.asset))) {
              turn.asset = (await db.assets.where('folder').equals('Generated').filter(asset => asset.data === turn.image).first())?.id
                || await saveAsset(turn.image, turn.prompt.slice(0, 70))
              await save()
            }
            if (!signal.aborted) location.hash = 'editor/' + turn.asset
          })}>Edit image</button>
          <button ?disabled=${!!busy} @click=${() => {
            engine = 'comfyui'
            attachment = turn.image
            updatePrompt(turn.prompt)
          }}>Use as reference</button>
        ` : nothing}
      </div>
    </article>`
  }
  function show() {
    if (signal.aborted) return
    const available = runner.status?.models || []
    if (!available.includes(checkpoint)) checkpoint = readyName(runner.status)
    const paid = engine === 'fal', local = engine === 'comfyui'
    const needsSetup = local && !available.length || paid && !runner.status?.providers?.includes('fal')
    const name = paid ? 'FLUX Schnell · paid fal request' : local ? displayName(checkpoint || 'Local image model') : 'Browser landscape'
    paint(html`<div class="oc-agent">
      <div class="oc-title">
        <h2>${project?.name || 'What are we making?'}</h2>
        <select aria-label="Project" ?disabled=${!!busy} @change=${e => {
          project = projects.find(p => p.id === e.target.value)
          attachment = null
          updatePrompt('')
        }}>
          <option value="" ?selected=${!project}>New project</option>
          ${projects.map(p => html`<option value=${p.id} ?selected=${p.id === project?.id}>${p.name}</option>`)}
        </select>
        ${!project ? html`<button ?disabled=${!!busy} @click=${() => {
          offset = (offset + 1) % suggestions.length
          show()
        }}>Next ideas</button>` : html`<button ?disabled=${!!busy} @click=${handle(async () => {
          const newName = prompt('Project name', project.name)
          if (newName === null) return
          if (!newName.trim()) throw Error('Give the project a name.')
          project.name = newName.trim().slice(0, 80)
          await save()
          show()
        })}>Rename</button>`}
      </div>
      <p>Describe a picture, review the plan and keep the results together in a project.</p>
      ${project ? html`<div class="oc-grid">${project.turns.map(turnCard)}</div>
        <button ?disabled=${!!busy} @click=${handle(async () => {
          if (confirm('Delete this project? Saved assets and hosted jobs stay separate.')) {
            await db.projects.delete(project.id)
            projects = await list('projects')
            project = attachment = null
            updatePrompt('')
          }
        })}>Delete project</button>`
      : html`<div class="oc-suggest">
        ${suggestions.map((_, i) => html`<button ?disabled=${!!busy} @click=${() => updatePrompt(suggestions[(i + offset) % suggestions.length])}>
          <img alt="" src=${samples[(i + offset) % samples.length]} />${suggestions[(i + offset) % suggestions.length]}
        </button>`)}
      </div>`}
      ${plan != null ? html`<div class="oc-panel">
        <h3>Review plan</h3>
        <p>${name} · ${paid ? 'One paid request. Track, cancel or download in Queue.' :
          'Create ' + count + (count === 1 ? ' picture' : ' variations') + ' and save to Assets.'}</p>
        <textarea aria-label="Edit prompt" ?disabled=${!!busy} maxlength="1500"
          .value=${plan} @input=${e => { plan = e.target.value }}></textarea>
        <div class="oc-actions">
          ${paid ? nothing : html`<label>Pictures<select ?disabled=${!!busy} @change=${e => { count = Number(e.target.value); show() }}>
            ${[1,2,3,4].map(n => html`<option ?selected=${n === count}>${n}</option>`)}
          </select></label>`}
          ${!needsSetup ? html`<button class="oc-main" ?disabled=${!!busy || local && !checkpoint} @click=${run}>
            ${paid ? 'Review paid request' : 'Approve & run'}</button>` : nothing}
          <button ?disabled=${!!busy} @click=${() => updatePrompt(plan)}>Revise plan</button>
          ${currentRender ? html`<button ?disabled=${currentRender.signal.aborted} @click=${() => {
            stop = true
            currentRender.abort()
            show()
          }}>Cancel render</button>` : nothing}
          ${count > 1 && busy.startsWith('Making picture') ? html`<button ?disabled=${stop} @click=${() => {
            stop = true
            show()
          }}>${stop ? 'Stopping after this picture' : 'Stop after this picture'}</button>` : nothing}
        </div>
      </div>` : nothing}
      <form class="oc-compose oc-panel" @submit=${handle(e => {
        const text = e.target.prompt.value.trim()
        if (!text) throw Error('Describe your image.')
        plan = text
        show()
        root.querySelector('[aria-label="Edit prompt"]').focus()
      })}>
        <textarea name="prompt" aria-label="Picture description" ?disabled=${!!busy} required maxlength="1500"
          placeholder="What should the first draft look like?"></textarea>
        <div class="oc-actions">
          <select aria-label="Engine" ?disabled=${!!busy} @change=${e => {
            engine = e.target.value
            attachment = null
            show()
          }}>
            <option value="browser" ?selected=${engine === 'browser'}>Browser landscape</option>
            <option value="comfyui" ?selected=${local}>On this computer</option>
            <option value="fal" ?selected=${paid}>FLUX Schnell · paid</option>
          </select>
          ${local ? html`<select aria-label="Image model" ?disabled=${!!busy || !available.length}
            @change=${e => { checkpoint = e.target.value; show() }}>
            <option value="">Choose an installed model</option>
            ${available.map(m => html`<option value=${m} ?selected=${checkpoint === m}>${displayName(m)}</option>`)}
          </select>
          <label>Reference picture<input type="file" ?disabled=${!!busy} accept="image/png,image/jpeg,image/webp" @change=${useReference} /></label>
          ${attachment ? html`<img src=${attachment} alt="Reference" style="width:72px" />
            <button type="button" ?disabled=${!!busy} @click=${() => { attachment = null; show() }}>Remove reference</button>` : nothing}` : nothing}
          ${needsSetup ? html`<button type="button" @click=${() => runner.open(paid)}>
            ${paid ? 'Connect a runner with your fal key' : 'Set up an image model'}</button>` : nothing}
          <button class="oc-main" ?disabled=${!!busy}>Plan image ↑</button>
        </div>
        ${engine === 'browser' ? html`<small>The browser draws a landscape using your words to choose the colors and terrain.</small>` : nothing}
        ${paid ? html`<small>Needs your own <a href="https://github.com/imagine-art/OpenFal#provider-keys" target="_blank" rel="noreferrer">fal key ↗</a>. Only the approved prompt and seed go to fal.</small>` : nothing}
        <details><summary>Advanced · refine a prompt with Ollama</summary>
          <p>Start Ollama with a chat model on your computer, then connect the runner.</p>
          ${models.length ? html`<select aria-label="Ollama model" ?disabled=${!!busy} @change=${e => { model = e.target.value }}>
            ${models.map(m => html`<option ?selected=${m === model}>${m}</option>`)}
          </select>` : nothing}
          <button type="button" ?disabled=${!!busy} @click=${refine}>${model ? 'Refine locally' : 'Connect Ollama'}</button>
        </details>
        <output>${busy}</output>
      </form>
    </div>`)
  }
  document.querySelector('body > dialog')?.addEventListener('close', show, {signal})
  show()
}
