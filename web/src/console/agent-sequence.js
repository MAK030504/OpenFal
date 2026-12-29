import { html, render, nothing } from 'lit-html'
import { live } from 'lit-html/directives/live.js'
import { projectShelf } from '../media/projects.js'
import { editHistory } from '../media/history.js'
import { movie, shapes, source, timeline } from './agent-timeline.js'

export function sequence(signal, media) {
  if (signal.aborted) return
  const dialog = document.createElement('dialog')
  dialog.className = 'ag-sequence'
  dialog.setAttribute('aria-labelledby', 'ag-sequence-title')
  dialog.innerHTML = `
    <div class="oc-title"><h2 id="ag-sequence-title">Video sequence</h2><button data-close>Close</button></div>
    <p>Arrange photos and silent cuts, then mix recordings into a video up to one minute long.
       Clips play without their original sound. Added recordings stop at the last frame.</p>
    <fieldset>
      <div class="oc-actions"><button data-undo>Undo</button><button data-redo>Redo</button>
        <button data-example>Add example shots</button></div>
      <div data-inputs></div>
      <div data-shelf></div>
    </fieldset>
    <button hidden data-cancel>Stop</button>
    <p role="status">Work stays on this device. Save a project to reopen its files and edits later.</p>
    <div data-output></div>`
  const $ = name => dialog.querySelector(name)
  const status = message => { $('[role=status]').textContent = message }
  let state = { items: [], shape: 'Wide', format: 'auto' }
  let saved = state, job, output
  const urls = new Map()
  function release() {
    if (output) URL.revokeObjectURL(output)
    output = undefined
    $('[data-output]').replaceChildren()
  }
  const close = () => {
    job?.abort()
    signal.removeEventListener('abort', close)
    release()
    urls.forEach(url => URL.revokeObjectURL(url))
    dialog.remove()
  }
  const dismiss = () => {
    if (saved !== state && !confirm('Close without saving the latest changes?')) return
    dialog.close()
  }
  dialog.oncancel = event => { event.preventDefault(); dismiss() }
  dialog.onclose = close
  $('[data-close]').onclick = dismiss
  signal.addEventListener('abort', close, { once: true })
  $('[data-cancel]').onclick = () => job?.abort()
  const action = async (fn, canStop = true) => {
    if (job) return
    job = new AbortController()
    $('fieldset').disabled = true
    $('[data-cancel]').hidden = !canStop
    status('Working…')
    try {
      await fn(job.signal)
    } catch (error) {
      status(job.signal.aborted ? 'Stopped. Your edits are unchanged.' : error.message)
    } finally {
      job = undefined
      $('fieldset').disabled = false
      $('[data-cancel]').hidden = true
    }
  }
  function restore(next) {
    const { total } = timeline(next.items)
    for (const [id, url] of urls) {
      if (!next.items.some(item => item.id === id)) {
        URL.revokeObjectURL(url)
        urls.delete(id)
      }
    }
    state = next
    release()
    draw()
    status(total > 60 ? 'Shorten the sequence to 60 seconds before exporting.' :
      total ? 'Export to preview these cuts and sound layers.' : 'Add a photo or video to begin.')
  }
  const history = editHistory(dialog, () => state, restore, 20)
  function change(next) {
    try {
      restore({ ...state, ...next })
      history.capture()
    } catch (error) { draw(); status(error.message) }
  }
  projectShelf($('[data-shelf]'), 'Agent sequence', {
    action: fn => action(fn, false), status, onSaved: content => { saved = content },
    snapshot: () => state,
    restore: async next => { restore(next); saved = next; history.capture() },
  })
  async function add(files, signal) {
    if (files.length + state.items.length > 16) throw Error('Use up to twelve shots and four sound layers.')
    const items = [...state.items]
    for (const file of files) items.push(await source(file, signal))
    signal.throwIfAborted()
    change({ items })
  }
  async function collect(entry, signal) {
    const response = await fetch(entry.url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
      .catch(() => { throw Error('Could not read this source. Open the original and add it as a file.') })
    if (!response.ok) throw Error('Refresh the file link in chat or choose a local file.')
    if (Number(response.headers.get('Content-Length')) > 128 * 1024 * 1024) {
      await response.body?.cancel()
      throw Error('Choose a source up to 128 MiB.')
    }
    const blob = await response.blob()
    return new File([blob], entry.label, { type: entry.mime || blob.type })
  }
  $('[data-example]').onclick = () => action(async signal => {
    const files = []
    for (const name of ['amber-dunes','after-hours'])
      files.push(await collect({ url: './studio-art/' + name + '.jpg', label: name }, signal))
    await add(files, signal)
  })
  function itemView(item, index, group) {
    const { id, file, type } = item
    const patch = fields => change({ items: state.items.map(entry => entry.id === id ? { ...entry, ...fields } : entry) })
    const move = delta => {
      const items = [...state.items]
      const i = items.findIndex(entry => entry.id === id)
      const j = items.findIndex(entry => entry.id === group[index + delta].id)
      ;[items[i], items[j]] = [items[j], items[i]]
      change({ items })
    }
    if (!urls.has(id)) urls.set(id, URL.createObjectURL(file))
    const url = urls.get(id)
    const field = (key, label, max) => html`<label>${label}
      <input type="number" step="any" min="0" max=${max} .value=${live(String(item[key]))}
        @change=${event => patch({ [key]: event.target.valueAsNumber })}></label>`
    return html`<article>
      <strong>${index + 1} · ${file.name}</strong>
      ${type === 'image' ? html`<img src=${url} alt=${file.name}>` :
        type === 'audio' ? html`<audio src=${url} controls></audio>` :
        html`<video src=${url} muted playsinline controls preload="metadata"></video>`}
      <div class="oc-actions">
        ${type === 'image' ? field('end', 'Seconds', 60) : html`
          ${field('start', 'From (s)', item.duration)}${field('end', 'To (s)', item.duration)}`}
        ${type === 'audio' ? html`${field('offset', 'Place at (s)', 60)}${field('gain', 'Volume (0–1)', 1)}`
          : html`<label>Caption<input maxlength="100" .value=${live(item.caption)}
                @input=${e => patch({ caption: e.target.value })}></label>
            <button ?disabled=${!index} @click=${() => move(-1)}>Earlier</button>
            <button ?disabled=${index === group.length - 1} @click=${() => move(1)}>Later</button>`}
        <button @click=${() => change({ items: state.items.filter(entry => entry.id !== id) })}>Remove</button>
      </div>
    </article>`
  }
  function draw() {
    const { total, shots, layers } = timeline(state.items)
    render(html`
      <div class="oc-actions">
        <label>Add photos, videos or recordings
          <input type="file" multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/wav,audio/x-wav,audio/mpeg"
          @change=${e => {
            const files = Array.from(e.target.files)
            e.target.value = ''
            if (files.length) action(signal => add(files, signal))
          }}>
        </label>
        ${media.length ? html`<label>Chat media<select data-source>
          ${media.map((entry, i) => html`<option value=${i}>${i + 1} · ${entry.label}</option>`)}
        </select></label>
        <button @click=${() => action(async signal => {
          await add([await collect(media[$('[data-source]').value], signal)], signal)
        })}>Add from chat</button>` : nothing}
      </div>
      <h3>Shots · ${total.toFixed(2)} seconds</h3>
      ${shots.map(itemView)}
      ${layers.length ? html`<h3>Sound layers</h3>${layers.map(itemView)}` : nothing}
      <div class="oc-actions">
        <label>Frame shape<select @change=${e => change({ shape: e.target.value })}>
          ${Object.keys(shapes).map(key => html`<option ?selected=${state.shape === key}>${key}</option>`)}
        </select></label>
        <label>File type<select @change=${e => change({ format: e.target.value })}>
          ${['auto', 'mp4', 'webm'].map(key => html`<option value=${key} ?selected=${state.format === key}>${key.toUpperCase()}</option>`)}
        </select></label>
        <button class="oc-main" ?disabled=${!total || total > 60}
          @click=${() => action(async signal => {
            const blob = await movie(state, signal, n => status('Making video · ' + n + '%'))
            signal.throwIfAborted()
            release()
            output = URL.createObjectURL(blob)
            const ext = blob.type.split('/')[1]
            const preview = document.createElement('video')
            preview.controls = true
            preview.src = output
            const save = Object.assign(document.createElement('a'), {
              href: output, download: 'sequence.' + ext, textContent: 'Download ' + ext.toUpperCase(), className: 'oc-main',
            })
            $('[data-output]').append(preview, save)
            status('Ready. Preview your video or download it.')
            preview.scrollIntoView({ block: 'nearest' })
          })}>Export video</button>
      </div>`, $('[data-inputs]'))
  }
  draw()
  document.querySelector('#console .oc-stage').append(dialog)
  dialog.showModal()
}
