import { html, nothing } from 'lit-html'
import { createElement, ImagePlus, Upload, Download, Undo2 } from 'lucide'
import { db, list, saveAsset } from './store.js'
import { assetName } from './asset-model.js'
import { fileData } from './file-data.js'
import { imageHistory, imageShortcuts } from '../tools/image-history.js'
import './editor.css'

export async function editor({ paint, handle, id, note, signal, root }) {
  const all = await list('assets')
  const latest = all.filter((a) => a.editProject).sort((a, b) => b.editProject.at - a.editProject.at)[0]
  const source = id ? all.find((a) => a.id === id) : latest || all[0]
  if (signal.aborted) return
  const defaults = () => ({ width: '1024', crop: '', contrast: '100', cutout: false, original: true })
  const edits = imageHistory(defaults(), source?.editProject)
  let pending = false, processing
  signal.addEventListener('abort', () => processing?.abort(), { once: true })
  const run = (task) =>
    handle(async (e) => {
      if (pending) return
      pending = true
      try {
        await task(e)
      } finally {
        pending = false
        show()
      }
    })
  const upload = run(async (e) => {
    const input = e.target
    const file = e.dataTransfer?.files[0] || input.files?.[0]
    if (!file) return
    if (e.dataTransfer?.files.length > 1) throw Error('Drop one picture at a time.')
    if (input.files) input.value = ''
    note('Checking your picture…')
    show()
    const data = await fileData(file)
    if (signal.aborted) return
    const key = await saveAsset(data, file.name, 'Uploads')
    if (!signal.aborted) location.hash = 'editor/' + key
  })
  const sample = run(async () => {
    show()
    const response = await fetch('./portrait.jpg', { signal })
    if (!response.ok) throw Error('Could not load the example. Choose a picture from your device.')
    const file = new File([await response.blob()], 'Portrait.jpg', { type: 'image/jpeg' })
    const key = await saveAsset(await fileData(file), file.name, 'Examples')
    if (!signal.aborted) location.hash = 'editor/' + key
  })
  const open = () => root.querySelector('[type=file]').click()
  const apply = run(async (e) => {
    const options = Object.fromEntries(new FormData(e.target))
    processing = new AbortController()
    note(options.cutout ? 'Preparing portrait cutout…' : 'Applying changes…')
    show()
    try {
      const result = await (await import('./edit.js')).processImage(source.data, {
        ...options, signal: processing.signal,
      })
      processing.signal.throwIfAborted()
      edits.change({ ...edits.state, result, original: false })
      note('')
    } catch (error) {
      if (processing.signal.aborted) return note('Stopped. Your picture and settings are unchanged.')
      if (options.cutout)
        throw Error(
          'Could not remove the background. Check your connection or turn off portrait cutout and try again.',
        )
      throw error
    } finally {
      processing = null
    }
  })
  const save = run(async () => {
    const { result } = edits.state
    if (!result) return
    show()
    const key = await db.transaction('rw', db.assets, async () => {
      if (!(await db.assets.get(source.id)))
        throw Error('The original was removed from Assets. Download the PNG to keep your edit.')
      return saveAsset(result, 'Edit · ' + source.name, 'Edits', { parent: source.id })
    })
    if (!signal.aborted) location.hash = 'assets/' + key
  })
  const saveProject = run(async () => {
    show()
    const project = { ...edits.snapshot(), at: Date.now() }
    const changed = await db.assets.update(source.id, { editProject: project }).catch(() => {
      throw Error('Could not save this project. Free space in this browser, or download your picture.')
    })
    if (!changed) throw Error('The original was removed from Assets. Download your edit to keep it.')
    note('Project saved in this browser. Open Image tools or edit this picture in Assets to continue.')
  })
  function step(direction) {
    if (pending) return
    edits[direction]()
    note('')
    show()
  }
  function adjust({ target }) {
    if (!target.name) return
    const value = target.type === 'checkbox' ? target.checked : target.value
    edits.change({ ...edits.state, [target.name]: value, result: undefined, original: true }, target)
    note('')
    show()
  }
  const preview = ({ original, result }) =>
    html` <div class="oe-preview">
      <div class="oe-toolbar">
        <div class="oe-switch" role="group" aria-label="Compare pictures">
          <button
            aria-pressed=${String(original)}
            @click=${() => {
              edits.state.original = true
              show()
            }}
          >
            Original
          </button>
          <button
            ?disabled=${!result}
            aria-pressed=${String(!original)}
            @click=${() => {
              edits.state.original = false
              show()
            }}
          >
            Edited
          </button>
        </div>
        <span class="oe-size" aria-live="polite"></span>
      </div>
      <div class="oe-stage">
        <img
          alt="Image preview"
          src=${original ? source.data : result}
          @load=${(e) => {
            const image = e.target
            image.style.imageRendering = image.naturalWidth < 64 ? 'pixelated' : 'auto'
            image.closest('.oe-preview').querySelector('.oe-size').textContent =
              image.naturalWidth + ' × ' + image.naturalHeight + ' px'
          }}
        />
      </div>
      <a class="oe-name" href=${'#assets/' + source.id} title="View original in Assets">${source.name}</a>
    </div>`
  const settings = ({ width, crop, contrast, cutout, result }) =>
    html` <form class="oe-settings" @submit=${apply} aria-busy=${String(pending)}>
      <fieldset ?disabled=${pending} @input=${adjust} @change=${() => edits.commit()}>
        <div class="oe-toolbar">
          <h2>Adjust picture</h2>
          <button type="button" ?disabled=${!edits.canUndo} @click=${() => step('undo')}>Undo</button>
          <button type="button" ?disabled=${!edits.canRedo} @click=${() => step('redo')}>Redo</button>
          <button
            type="button"
            @click=${() => {
              edits.change(defaults())
              note('')
              show()
            }}
          >
            ${createElement(Undo2)} Reset
          </button>
        </div>
        <label
          >Source<select
            @change=${(e) => {
              location.hash = 'editor/' + e.target.value
            }}
          >
            ${all.map((item) => html`<option value=${item.id} ?selected=${item.id === source.id}>${item.name} · ${item.folder}</option>`)}
          </select></label
        >
        <div class="oe-pair">
          <label
            >Output width<input type="number" name="width" min="128" max="4096" .value=${width} required
          /></label>
          <label
            >Crop<select name="crop">
              ${['', '1:1', '4:5', '16:9', '9:16'].map((value) =>
                html`<option value=${value} .selected=${value === crop}>${value || 'Original ratio'}</option>`)}

            </select></label
          >
        </div>
        <label
          ><div class="oe-toolbar">Contrast<span aria-hidden="true">${contrast}%</span></div>
          <input
            type="range"
            name="contrast"
            min="50"
            max="175"
            .value=${contrast}
          />
        </label>
        <div>
          <label><input type="checkbox" name="cutout" .checked=${cutout} />Remove background · portraits</label>
          <small
            >Portrait cutout downloads a model from Google on first use. Your image stays in this
            browser.</small
          >
        </div>
        <button class="oc-main">${pending ? 'Working…' : 'Apply'}</button>
      </fieldset>
      ${processing ? html`<button type="button" @click=${() => processing.abort()}>Cancel</button>` : nothing}
      <div class="oe-pair oe-actions">
        <button type="button" ?disabled=${!result || pending} @click=${save}>Save a copy</button>
        <a
          href=${result && !pending ? result : nothing}
          aria-disabled=${String(!result || pending)}
          download=${result ? assetName({ name: 'Edit-' + source.name, data: result }) : ''}
        >
          ${createElement(Download)} Download PNG
        </a>
      </div>
      <button type="button" ?disabled=${pending} @click=${saveProject}>Save project</button>
      <small>Save your settings and undo history here. Apply changes to export a new file.</small>
    </form>`
  const show = () =>
    paint(
      html` <section
        class="oe-editor"
        aria-label="Image editor"
        @dragover=${(e) => e.preventDefault()}
        @drop=${(e) => {
          e.preventDefault()
          if (!pending) upload(e)
        }}
      >
        <div class="oc-title">
          <h1>Image tools</h1>
          <a href="#assets">Assets</a>
          <button ?disabled=${pending} @click=${open}>${createElement(Upload)} Upload</button>
          <input
            hidden
            type="file"
            accept="image/png,image/jpeg,image/webp"
            aria-label="Upload a picture"
            @change=${upload}
          />
        </div>
        ${
          source
            ? html`<div class="oe-workspace">${preview(edits.state)}${settings(edits.state)}</div>`
            : html` <div class="oe-empty">
                ${createElement(ImagePlus)}
                <h2>${id ? 'This picture is unavailable' : 'Choose a picture to edit'}</h2>
                <p>
                  ${
                    id
                      ? 'Open Assets to choose another picture, or upload a new one.'
                      : 'Drop a PNG, JPEG or WebP here. Uploads are saved to Assets in this browser.'
                  }
                </p>
                <button ?disabled=${pending} class="oc-main" @click=${open}>Choose a file</button>
                <button ?disabled=${pending} @click=${sample}>Try a portrait</button>
                <small>Up to 8 MB and 24 megapixels</small>
                <a href="#assets">Browse Assets →</a>
              </div>`
        }
      </section>`,
    )
  if (source) imageShortcuts(signal, () => step('undo'), () => step('redo'), saveProject)
  show()
}
