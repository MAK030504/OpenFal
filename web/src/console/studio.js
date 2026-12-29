import { readyName } from '../model-choice'
import { html } from 'lit-html'
import { db, list, saveAsset, download, when } from './store'
import { zipSync, strToU8 } from 'fflate'

async function fileData(f) {
  if (!f || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 8 * 1024 * 1024)
    throw Error('Choose a PNG, JPEG or WebP up to 8 MB.')
  const bitmap = await createImageBitmap(f)
  const pixels = bitmap.width * bitmap.height
  bitmap.close()
  if (pixels > 24000000) throw Error('Choose an image smaller than 24 megapixels.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(f)
  })
}
function pack(items, captions = false) {
  const files = {}
  if (!items.length) throw Error('Choose images first.')
  let size = 0
  for (const [i, item] of items.entries()) {
    size += item.data.length
    if (size > 120000000) throw Error('Select fewer images for this export.')
    const ext = item.data.split(';')[0].split('/')[1]
    const name = 'image-' + String(i + 1).padStart(4, '0')
    files[name + '.' + ext] = Uint8Array.from(atob(item.data.split(',')[1]), (c) => c.charCodeAt(0))
    if (captions) files[name + '.txt'] = strToU8(item.caption)
  }
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
}
function archive(items, captions = false) {
  download(pack(items, captions), captions ? 'training.zip' : 'assets.zip')
}
const allowed = 'image/png,image/jpeg,image/webp'
const source = (a) =>
  html`<img src=${a.data} alt=${a.name} loading="lazy" /><strong>${a.name}</strong
    ><small>${a.folder} · ${when(a.at)}</small>`
export async function assets({ paint, handle, id, prefill }) {
  let all = await list('assets'),
    focus = all.find((a) => a.id === id),
    q = '',
    folder = ''
  async function refresh() {
    all = await list('assets')
    focus = all.find((a) => a.id === focus?.id)
    show()
  }
  function show() {
    const filtered = all.filter(
      (a) => (!folder || folder === a.folder) && (a.name + ' ' + a.tags).toLowerCase().includes(q),
    )
    paint(
      html`<div class="oc-title">
          <h1>Assets</h1>
          <button @click=${handle(() => archive(filtered))}>Download ZIP</button
          ><a href="#training">Build dataset →</a>
        </div>
        <p>Images are saved on this device. Export them before clearing browser data.</p>
        <div class="oc-actions">
          <input
            type="search"
            placeholder="Search name or tags"
            @input=${(e) => {
              q = e.target.value.toLowerCase()
              show()
            }}
          />
          <select
            aria-label="Folder"
            @change=${(e) => {
              folder = e.target.value
              show()
            }}
          >
            <option value="">All folders</option>
            ${Array.from(new Set(all.map((a) => a.folder)), (f) => html`<option ?selected=${folder === f}>${f}</option>`)}
          </select>
          <input
            aria-label="Upload assets"
            type="file"
            multiple
            accept=${allowed}
            @change=${handle(async (e) => {
              try {
                for (const f of e.target.files) await saveAsset(await fileData(f), f.name, 'Uploads')
              } finally {
                e.target.value = ''
                folder = q = ''
                await refresh()
              }
            })}
          />
        </div>
        <div class="oc-grid">
          ${filtered.map(
            (a) =>
              html`<button
                @click=${() => {
                  focus = a
                  show()
                }}
              >
                ${source(a)}
              </button>`,
          )}
        </div>
        ${filtered.length ? '' : html`<p>No images here yet. Upload a picture or run a model in the Playground.</p>`}
        ${
          focus
            ? html`<div class="oc-detail" data-asset=${focus.id}>
                <div class="oc-title">
                  <h3>Asset details</h3>
                  <button
                    @click=${() => {
                      focus = null
                      show()
                    }}
                  >
                    Close
                  </button>
                </div>
                ${source(focus)}
                <form
                  class="oc-form"
                  @submit=${handle(async (e) => {
                    await db.assets.update(focus.id, Object.fromEntries(new FormData(e.target)))
                    folder = ''
                    await refresh()
                  })}
                >
                  ${['name', 'folder', 'tags'].map((field) => html`<label>${field}<input name=${field} .value=${focus[field]} ?required=${field !== 'tags'} maxlength="140" /></label>`)}<button>
                    Save changes
                  </button>
                </form>
                <div class="oc-actions">
                  <a href=${focus.data} download=${focus.name}>Download</a
                  ><a href=${'#editor/' + focus.id}>Edit</a>
                  <button
                    @click=${() => prefill({ provider: 'comfyui', image: focus.data, prompt: focus.name })}
                  >
                    Use as reference
                  </button>
                  <button
                    @click=${handle(async () => {
                      if (confirm('Delete this saved image?')) {
                        await db.assets.delete(focus.id)
                        await refresh()
                      }
                    })}
                  >
                    Delete
                  </button>
                </div>
              </div>`
            : ''
        }`,
    )
  }
  show()
}
export async function editor({ paint, handle, id, note, signal }) {
  const all = await list('assets')
  let item = all.find((a) => a.id === id) || all[0],
    result,
    working = false
  const show = () =>
    paint(
      html`<div class="oc-title">
          <h1>Image tools</h1>
          <a href="#assets">Upload assets →</a>
        </div>
        ${
          item
            ? html`<div class="oc-split">
                <form
                  class="oc-form"
                  @submit=${handle(async (e) => {
                    if (working) return
                    working = true
                    show()
                    try {
                      const config = Object.fromEntries(new FormData(e.target))
                      note(config.cutout ? 'Loading the MediaPipe segmenter…' : 'Processing…')
                      result = await (await import('./edit')).processImage(item.data, config)
                      note('Preview ready. Your original is unchanged.')
                    } finally {
                      working = false
                      show()
                    }
                  })}
                >
                  <label
                    >Source<select
                      ?disabled=${working}
                      @change=${(e) => {
                        item = all.find((a) => a.id === e.target.value)
                        result = null
                        show()
                      }}
                    >
                      ${all.map((a) => html`<option value=${a.id} ?selected=${item.id === a.id}>${a.name}</option>`)}
                    </select></label
                  >
                  <label
                    >Output width<input type="number" name="width" min="128" max="4096" value="1024" required
                  /></label>
                  <label
                    >Crop<select name="crop">
                      <option value="">Original ratio</option>
                      <option>1:1</option>
                      <option>4:5</option>
                      <option>16:9</option>
                      <option>9:16</option>
                    </select></label
                  >
                  <label>Contrast<input type="range" name="contrast" min="50" max="175" value="100" /></label>
                  <label><input type="checkbox" name="cutout" />Remove background · portraits</label>
                  <small
                    >For portrait cutouts, download Google's selfie model on demand. Image processing stays in
                    the browser. Resizing uses Pica, without AI detail synthesis.</small
                  >
                  <button ?disabled=${working} class="oc-main">Apply</button>
                  <button
                    type="button"
                    ?disabled=${!result || working}
                    @click=${handle(async () => {
                      const key = await saveAsset(result, 'Edit · ' + item.name, 'Edits', { parent: item.id })
                      if (!signal.aborted) location.hash = 'assets/' + key
                    })}
                  >
                    Save a copy
                  </button>
                </form>
                <div class="oc-panel">
                  <img src=${result || item.data} alt="Image preview" /><small
                    >${result ? 'Edited' : 'Original'}</small
                  >
                </div>
              </div>`
            : html`<p>Start with a photo from <a href="#assets">Assets</a>.</p>`
        }`,
    )
  show()
}
export async function training({ paint, handle, note, runner }) {
  let busy = false,
    requestId = '',
    status = '',
    link = ''
  const perform = handle(async (e) => {
    if (busy) return
    if (!runner.status?.providers.includes('fal')) return runner.open()
    const form = e.target
    const action = e.submitter.value
    let body = { action, requestId: form.request.value.trim() }
    if (action === 'submit') {
      if (!form.rights.checked) throw Error('Check rights to the selected images before uploading.')
      if (chosen.size < 3 || chosen.size > 30) throw Error('Select 3–30 images.')
      const trigger = form.trigger.value.trim()
      if (!/^[a-z0-9_]{2,32}$/i.test(trigger))
        throw Error('Use 2–32 letters, digits or underscores for the trigger.')
      if (body.requestId) throw Error('Clear the previous ID to start a new job.')
      const blob = pack([...chosen.values()], true)
      if (blob.size > 10 * 1024 * 1024)
        throw Error('Reduce the dataset to 10 MB, or export locally and use a hosted URL.')
      if (
        !confirm(
          'Upload these images and captions to fal for paid FLUX LoRA training? This can incur a substantial charge.',
        )
      )
        return
      busy = true
      show()
      try {
        const source = await new Promise((res, rej) => {
          const f = new FileReader()
          f.onload = () => res(f.result)
          f.onerror = () => rej(f.error)
          f.readAsDataURL(blob)
        })
        body = { action, confirmed: true, rights: true, steps: Number(form.steps.value), trigger, source }
      } catch (err) {
        busy = false
        show()
        throw err
      }
    } else if (!body.requestId) throw Error('Enter a request ID.')
    else if (
      action === 'cancel' &&
      !confirm('Request cancellation? Work already started may still be billed.')
    )
      return
    busy = true
    show()
    try {
      const reply = await runner.train(body)
      requestId = reply.request_id || body.requestId
      status = reply.status || 'Queued'
      link = reply.url || ''
    } finally {
      busy = false
      show()
    }
  })
  const images = await list('assets'),
    chosen = new Map()
  function show() {
    paint(
      html`<div class="oc-title">
          <h1>LoRA training</h1>
          <a href="#assets">Import images →</a>
        </div>
        <p>
          Select images you have permission to use. Edit captions, then export matched images and captions for
          a trainer. No images are uploaded during dataset preparation.
        </p>
        <div class="oc-actions">
          <button class="oc-main" @click=${handle(() => archive([...chosen.values()], true))}>
            Export dataset · ${chosen.size}
          </button>
          <a href="#detail/fal-ai%2Fflux-lora-fast-training">Open hosted FLUX trainer ↗</a>
        </div>
        <div class="oc-grid">
          ${images.map(
            (a) =>
              html`<div class="oc-panel">
                <img src=${a.data} alt=${a.name} loading="lazy" /><label
                  ><input
                    type="checkbox"
                    @change=${(e) => {
                      if (e.target.checked) chosen.set(a.id, { ...a, caption: a.name })
                      else chosen.delete(a.id)
                      show()
                    }}
                  />Include image</label
                >
                ${chosen.has(a.id) ? html`<textarea aria-label="Caption" .value=${chosen.get(a.id).caption} @input=${(e) => (chosen.get(a.id).caption = e.target.value)}></textarea>` : ''}
              </div>`,
          )}
        </div>
        <form class="oc-panel oc-form" @submit=${perform}>
          <h3>Train a style with FLUX LoRA</h3>
          <p>
            Paid fal training · 3–30 selected images · 10 MB maximum. A submission uploads the dataset and
            captions. Keep the ID to recover from Requests.
          </p>
          <div class="oc-actions">
            <label>Trigger word<input name="trigger" value="MYSTYLE" maxlength="32" /></label>
            <label
              >Training steps<select name="steps">
                <option>500</option>
                <option>1000</option>
                <option>1500</option>
              </select></label
            >
            <label
              ><input type="checkbox" name="rights" />I have permission to upload and train on these
              images.</label
            >
            <button type="submit" value="submit" ?disabled=${busy} class="oc-main">Review training</button>
          </div>
          <label
            >Training request ID<input
              name="request"
              .value=${requestId}
              @input=${(e) => {
                requestId = e.target.value
                status = link = ''
                show()
              }}
          /></label>
          <div class="oc-actions">
            <button type="submit" value="status" ?disabled=${busy}>Check status</button>
            <button type="submit" value="cancel" ?disabled=${busy}>Request cancellation</button>
            ${busy ? 'Working…' : status}
            ${link ? html`<a href=${link} rel="noreferrer" target="_blank">Download weights ↗</a>` : ''}
          </div>
        </form>`,
    )
  }
  show()
}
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
            placeholder="Describe what you want to create…"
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
