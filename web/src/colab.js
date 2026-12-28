import { html, render, nothing } from 'lit-html'
import { saveAsset, download } from './console/store.js'
import './colab.css'

export function modelList(template) {
  const raw = template.cells[1].source.find((line) => line.startsWith('tasks = json.loads('))
  if (!raw) throw Error('Unsupported notebook. Download the original below.')
  const rows = JSON.parse(JSON.parse(raw.trim().slice('tasks = json.loads('.length, -1)))
  return Object.values(rows).map(({ name, kind, link, licence, files, vram }) => ({
    name,
    kind,
    link,
    licence,
    vram,
    gb: (Object.values(files).reduce((n, f) => n + f.sizeBytes, 0) / 1e9).toFixed(2),
  }))
}
export function customize(template, model, prompt, start) {
  const book = structuredClone(template)
  const task = modelList(book).find((t) => t.name === model)
  if (!task) throw Error('Select a listed model.')
  if (prompt.length > 2000) throw Error('Use up to 2,000 characters.')
  const select = book.cells[1].source,
    run = book.cells[3].source
  const replace = (lines, name, value) => {
    const i = lines.findIndex((line) => line.startsWith(name + ' = '))
    if (i < 0) throw Error('The notebook format has changed.')
    lines[i] = name + ' = ' + value + ' ' + lines[i].slice(lines[i].indexOf('# @param'))
  }
  replace(select, 'model', JSON.stringify(model))
  // A quoted Python string literal keeps user text separate from instructions.
  replace(
    run,
    'prompt',
    JSON.stringify(task.kind === 'upscale' ? '' : prompt).replace(/[\u2028\u2029]/g, (s) =>
      s === '\u2028' ? '\\u2028' : '\\u2029',
    ),
  )
  replace(run, 'use_start_frame', task.kind === 'video' && start ? 'True' : 'False')
  return book
}

export async function mountColab(root) {
  let book, models
  try {
    const r = await fetch('./Studio-Colab.ipynb')
    if (!r.ok) throw Error('Notebook unavailable.')
    book = await r.json()
    models = modelList(book)
  } catch (e) {
    render(html`<p>${e.message} <a download href="./Studio-Colab.ipynb">Original notebook</a></p>`, root)
    return
  }
  let task = models[0],
    prompt = '',
    start = false,
    message = '',
    preview
  const form = () =>
    render(
      html` <div class="cb-heading">
          <a href="#sandbox">← Sandbox</a>
          <h1>Google Colab</h1>
          <p>Prepare a render here, run it in your own notebook and bring the file back.</p>
        </div>
        <div class="cb-grid">
          <form
            @submit=${(e) => {
              e.preventDefault()
              try {
                const out = customize(book, task.name, prompt, start)
                download(
                  new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }),
                  'OpenFal-Colab.ipynb',
                )
                message = 'Notebook prepared. Upload the downloaded file in Colab.'
              } catch (e) {
                message = e.message
              }
              form()
            }}
          >
            <h2>1. Prepare a notebook</h2>
            <label
              >Model<select
                aria-label="Notebook model"
                @change=${(e) => {
                  task = models.find((t) => t.name === e.target.value)
                  message = ''
                  form()
                }}
              >
                ${models.map((m) => html`<option ?selected=${task.name === m.name}>${m.name}</option>`)}
              </select></label
            >
            <div class="cb-hardware">
              <div>GPU memory estimate<b>${task.vram} GB</b></div>
              <div>Model files<b>${task.gb} GB</b></div>
            </div>
            <p>
              Review <a href=${task.link} rel="noreferrer" target="_blank">${task.licence} ↗</a> and the
              additional terms in the notebook before setup.
            </p>
            ${task.kind !== 'upscale' ? html`<label>Prompt<textarea rows="5" maxlength="2000" .value=${prompt} @input=${(e) => (prompt = e.target.value)}></textarea></label>` : nothing}
            ${
              task.kind === 'video'
                ? html`<label
                    ><input
                      type="checkbox"
                      .checked=${start}
                      @change=${(e) => {
                        start = e.target.checked
                        form()
                      }}
                    />
                    Add a starting image inside Colab</label
                  >`
                : nothing
            }
            ${task.kind === 'upscale' || (task.kind === 'video' && start) ? html`<p>Choose the image in step 3 of the notebook. Up to 8 MB and 2 megapixels.</p>` : nothing}
            <button class="primary">Download notebook</button>
            <small>Includes the prompt. No provider keys, uploaded files or weights are embedded.</small>
          </form>
          <section>
            <h2>2. Render in Colab</h2>
            <ol>
              <li>Open Colab and select File → Upload notebook.</li>
              <li>Select a GPU in Runtime → Change runtime type. Check free memory in the first cell.</li>
              <li>Review the setup cell, render and save the result. Run the shutdown cell when finished.</li>
            </ol>
            <a class="button black" href="https://colab.research.google.com/" target="_blank" rel="noreferrer"
              >Open Colab ↗</a
            >
            <p>
              GPU availability and session duration vary. Use the interactive notebook and follow
              <a
                target="_blank"
                rel="noreferrer"
                href="https://research.google.com/colaboratory/faq.html#disallowed-activities"
                >Colab’s rules</a
              >.
            </p>
            <h2>3. Bring back a result</h2>
            <label class="cb-result"
              >Choose PNG, JPEG, WebP or MP4<input
                aria-label="Import Colab result"
                type="file"
                accept="image/png,image/jpeg,image/webp,video/mp4"
                @change=${async (e) => {
                  const file = e.target.files[0]
                  e.target.value = ''
                  if (!file) return
                  try {
                    if (preview) {
                      URL.revokeObjectURL(preview)
                      preview = undefined
                    }
                    if (file.type === 'video/mp4') {
                      preview = URL.createObjectURL(file)
                      message = 'Video preview stays in this tab. Keep the downloaded file.'
                    } else {
                      if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 32 * 1024 * 1024)
                        throw Error('Choose a supported image up to 32 MiB or an MP4.')
                      const image = new Image()
                      const data = await new Promise((resolve, reject) => {
                        const reader = new FileReader()
                        reader.onload = () => resolve(reader.result)
                        reader.onerror = () => reject(Error('File unavailable.'))
                        reader.readAsDataURL(file)
                      })
                      image.src = data
                      await image.decode()
                      const id = await saveAsset(data, file.name, 'Colab')
                      if (!root.hidden) location.hash = 'assets/' + id
                      message = 'Saved in Assets.'
                    }
                  } catch (e) {
                    message = e.message
                  }
                  form()
                }} /></label
            >${preview ? html`<video controls src=${preview}></video>` : nothing}
          </section>
        </div>
        <p role="status">${message}</p>`,
      root,
    )
  form()
  return ({ prompt: nextPrompt, kind, start: nextStart }) => {
    if (task.kind !== kind) task = models.find((t) => t.kind === kind) || models[0]
    prompt = nextPrompt
    start = !!nextStart
    message = ''
    form()
  }
}
