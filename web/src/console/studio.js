import { readyName } from '../model-choice'
import { html } from 'lit-html'
import { db, list } from './store'
export { training } from './training.js'

import { fileData } from './file-data.js'
const allowed = 'image/png,image/jpeg,image/webp'
export { editor } from './editor.js'
export async function agent({ paint, runner, handle, note, signal, samples }) {
  const suggestions = [
    'Sunset over a mountain lake',
    'A quiet forest at sunrise',
    'Ocean and clouds in teal',
    'Night sky above pine trees',
    'An autumn valley at sunset',
    'A blue forest under moonlight',
  ]
  let projects = await list('projects'),
    project = projects[0],
    busy = false,
    offset = 0,
    engine = 'browser',
    attachment,
    plan
  const save = async () => {
    await db.projects.put(project)
    projects = await list('projects')
  }
  const draft = () => document.querySelector('.oc-compose textarea')
  let models = [],
    model = ''
  const refine = handle(async () => {
    if (busy) return
    if (!runner.status) return runner.open()
    const prompt = draft().value.trim()
    busy = true
    show()
    try {
      if (!model) {
        models = (await runner.agent({})).models
        if (!models.length) throw Error('Install a local Ollama text model first.')
        model = models[0]
      } else {
        if (!prompt) throw Error('Describe your image before refining.')
        const messages = [
          ...(project?.turns || []).slice(-3).map((t) => ({ role: 'assistant', content: t.prompt })),
          { role: 'user', content: prompt },
        ]
        plan = (await runner.agent({ model, messages })).text.slice(0, 1500)
      }
    } finally {
      busy = false
      show()
    }
  })
  const run = handle(async () => {
    if (busy || !plan) return
    if (engine === 'comfyui' && !runner.status?.models?.length) return runner.open()
    busy = true
    show()
    try {
      const body = {
        provider: engine,
        prompt: plan,
        seed: Math.floor(Math.random() * 100000),
        width: 768,
        height: 512,
      }
      if (engine === 'comfyui') {
        body.model = readyName(runner.status) || document.querySelector('#checkpoint')?.value
        if (!body.model) throw Error('Choose a model first, then try again.')
        if (attachment) body.image = attachment
      }
      const image = engine === 'browser' ? await runner.render(body) : (await runner.generate(body)).image
      if (!project) project = { id: crypto.randomUUID(), name: plan.slice(0, 36), turns: [] }
      project.turns.push({ prompt: plan, engine, image })
      project.at = Date.now()
      await save()
      plan = attachment = null
    } finally {
      busy = false
      show()
    }
  })
  function show() {
    if (signal.aborted) return
    paint(
      html`<div class="oc-agent">
        <div class="oc-title">
          <h2>${project?.name || 'What are we making?'}</h2>
          <select
            aria-label="Project"
            ?disabled=${busy}
            @change=${(e) => {
              project = projects.find((p) => p.id === e.target.value)
              plan = attachment = null
              show()
            }}
          >
            <option value="">New project</option>
            ${projects.map((p) => html`<option value=${p.id} ?selected=${p.id === project?.id}>${p.name}</option>`)}
          </select>
          <button
            ?disabled=${busy}
            @click=${() => {
              offset = (offset + 1) % 6
              show()
            }}
          >
            Shuffle
          </button>
        </div>
        ${
          project
            ? html`<div class="oc-grid">
                  ${project.turns.map((t) => html`<button @click=${() => (draft().value = t.prompt)}><img src=${t.image} alt="Generated image" />${t.prompt}<small> · ${t.engine}</small></button>`)}
                </div>
                <button
                  ?disabled=${busy}
                  @click=${handle(async () => {
                    if (confirm('Delete project? Assets are stored separately.')) {
                      await db.projects.delete(project.id)
                      projects = await list('projects')
                      project = null
                      show()
                    }
                  })}
                >
                  Delete project
                </button>`
            : html`<div class="oc-suggest">
                ${suggestions.map(
                  (_, i) =>
                    html`<button
                      @click=${() => {
                        draft().value = suggestions[(i + offset) % 6]
                        draft().focus()
                      }}
                    >
                      <img
                        alt=""
                        src=${samples[(i + offset) % samples.length]}
                      />${suggestions[(i + offset) % 6]}
                    </button>`,
                )}
              </div>`
        }
        ${
          plan
            ? html`<div class="oc-panel">
                <h3>Review plan</h3>
                <p>
                  Generate with
                  ${engine === 'browser' ? 'Landscape Studio (procedural)' : runner.status?.models?.[0] || 'ComfyUI'}
                  → Save to Assets
                </p>
                <textarea
                  aria-label="Edit prompt"
                  .value=${plan}
                  @input=${(e) => (plan = e.target.value)}
                ></textarea
                ><button class="oc-main" ?disabled=${busy} @click=${run}>
                  ${busy ? 'Working…' : 'Approve & run'}
                </button>
              </div>`
            : ''
        }
        <form
          class="oc-compose oc-panel"
          @submit=${handle((e) => {
            plan = e.target.prompt.value.trim()
            if (!plan) throw Error('Describe your image.')
            show()
          })}
        >
          <textarea
            name="prompt"
            required
            maxlength="1500"
            placeholder="What should the first draft look like?"
          ></textarea>
          <div class="oc-actions">
            <select
              aria-label="Engine"
              ?disabled=${busy}
              @change=${(e) => {
                engine = e.target.value
                attachment = null
                show()
              }}
            >
              <option value="browser">Browser landscape</option>
              <option value="comfyui">ComfyUI</option>
            </select>
            ${engine === 'comfyui' ? html`<input aria-label="Reference" type="file" accept=${allowed} @change=${handle(async (e) => (attachment = await fileData(e.target.files[0])))} />` : ''}
            ${
              models.length
                ? html`<select
                    aria-label="Ollama model"
                    ?disabled=${busy}
                    @change=${(e) => (model = e.target.value)}
                  >
                    ${models.map((m) => html`<option>${m}</option>`)}
                  </select>`
                : ''
            }
            <button type="button" ?disabled=${busy} @click=${refine}>
              ${model ? 'Refine locally' : 'Connect Ollama'}
            </button>
            <button class="oc-main" ?disabled=${busy}>Plan image ↑</button>
          </div>
          <small>Guided image projects · local two-step plan</small>
        </form>
      </div>`,
    )
  }
  show()
}
