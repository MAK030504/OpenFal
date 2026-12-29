import { html, nothing } from 'lit-html'
import { createElement, ImagePlus, Upload, Download, Undo2 } from 'lucide'
import { db, list, saveAsset } from './store.js'
import { assetName } from './asset-model.js'
import { fileData } from './file-data.js'
import './editor.css'

export async function editor({ paint, handle, id, note, signal, root }) {
  const all = await list('assets')
  const source = id ? all.find((a) => a.id === id) : all[0]
  if (signal.aborted) return
  let result,
    original = true,
    pending = false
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
  const open = () => root.querySelector('[type=file]').click()
  const apply = run(async (e) => {
    const options = Object.fromEntries(new FormData(e.target))
    note(options.cutout ? 'Preparing portrait cutout…' : 'Applying changes…')
    show()
    try {
      result = await (await import('./edit.js')).processImage(source.data, options)
    } catch (error) {
      if (options.cutout)
        throw Error(
          'Could not remove the background. Check your connection or turn off portrait cutout and try again.',
        )
      throw error
    }
    original = false
    note('')
  })
  const save = run(async () => {
    if (!result) return
    show()
    const key = await db.transaction('rw', db.assets, async () => {
      if (!(await db.assets.get(source.id)))
        throw Error('The original was removed from Assets. Download the PNG to keep your edit.')
      return saveAsset(result, 'Edit · ' + source.name, 'Edits', { parent: source.id })
    })
    if (!signal.aborted) location.hash = 'assets/' + key
  })
  function clear() {
    result = null
    original = true
    note('')
    show()
  }
  const preview = () =>
    html` <div class="oe-preview">
      <div class="oe-toolbar">
        <div class="oe-switch" role="group" aria-label="Compare pictures">
          <button
            aria-pressed=${String(original)}
            @click=${() => {
              original = true
              show()
            }}
          >
            Original
          </button>
          <button
            ?disabled=${!result}
            aria-pressed=${String(!original)}
            @click=${() => {
              original = false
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
  const settings = () =>
    html` <form class="oe-settings" @submit=${apply} aria-busy=${String(pending)}>
      <fieldset ?disabled=${pending} @input=${clear}>
        <div class="oe-toolbar">
          <h2>Adjust picture</h2>
          <button
            type="button"
            @click=${(e) => {
              const form = e.currentTarget.form
              form.reset()
              form.elements.contrast.closest('label').querySelector('span').textContent = '100%'
              clear()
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
        </div>
        <label
          ><div class="oe-toolbar">Contrast<span aria-hidden="true">100%</span></div>
          <input
            type="range"
            name="contrast"
            min="50"
            max="175"
            value="100"
            @input=${(e) => (e.target.closest('label').querySelector('span').textContent = e.target.value + '%')}
          />
        </label>
        <div>
          <label><input type="checkbox" name="cutout" />Remove background · portraits</label>
          <small
            >Portrait cutout downloads a model from Google on first use. Your image stays in this
            browser.</small
          >
        </div>
        <button class="oc-main">${pending ? 'Working…' : 'Apply'}</button>
      </fieldset>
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
      <small
        >${result ? 'Save to Edits in Assets or download the edited PNG.' : 'Apply changes to preview and export. Your original stays in Assets.'}</small
      >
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
            ? html`<div class="oe-workspace">${preview()}${settings()}</div>`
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
                <small>Up to 8 MB and 24 megapixels</small>
                <a href="#assets">Browse Assets →</a>
              </div>`
        }
      </section>`,
    )
  show()
}
