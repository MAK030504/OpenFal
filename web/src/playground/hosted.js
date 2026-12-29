import { html, render } from 'lit-html'
import { db } from '../console/store.js'

const pause = () => new Promise(resolve => setTimeout(resolve, 3000))
const fileData = file => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(Error('Could not open this image.'))
  reader.readAsDataURL(file)
})

export function hostedControls(root, runner, resume, update) {
  const panel = document.createElement('div')
  panel.className = 'hosted-controls'
  root.querySelector('#pg-fields').append(panel)
  const progress = document.createElement('div')
  progress.className = 'hosted-controls'
  root.querySelector('.result .body').append(progress)
  let provider, previous = [], image, reading = false, problem = '', view = 0
  const draw = () => {
    render(html`
      <label>Optional image to edit
        <input type="file" accept="image/png,image/jpeg,image/webp" @change=${pick} />
      </label>
      ${image ? html`<img src=${image} width="84" alt="Edit reference" />` : ''}
      ${image || problem ? html`<button type="button" @click=${() => replaceImage()}>Remove image</button>` : ''}
      ${reading ? 'Opening image…' : ''}
      ${problem ? html`<p role="alert">${problem}</p>` : ''}
      <details>
        <summary>Recover a provider request</summary>
        ${previous.map(row => html`<button type="button" @click=${event => resume(event, {
          id: row.external, edit: row.input?.usedReference, prompt: row.input?.prompt,
        })}>${row.state} · ${row.external}</button>`)}
        <label>Provider request ID<input type="text" autocomplete="off" maxlength="128"
          @keydown=${event => {
            if (event.key !== 'Enter') return
            event.stopPropagation()
            event.preventDefault()
            panel.querySelector('.check-request').click()
          }} /></label>
        <label><input type="checkbox" /> Image edit</label>
        <button type="button" class="check-request" @click=${event => resume(event, {
          id: panel.querySelector('[type=text]').value.trim(), edit: panel.querySelector('[type=checkbox]').checked,
        })}>Check request</button>
        <small>Checking uses your connected account without starting another job.</small>
      </details>`, panel)
  }
  function replaceImage(next) {
    view++
    image = next
    reading = false
    problem = ''
    panel.querySelector('[type=file]').value = ''
    draw()
    update()
  }
  async function pick(event) {
    const file = event.target.files[0]
    if (!file) return
    const ticket = ++view
    reading = true
    image = undefined
    problem = ''
    draw()
    update()
    try {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024 || !file.size)
        throw Error('Choose a nonempty PNG, JPEG or WebP up to 8 MiB.')
      const data = await fileData(file)
      if (ticket === view) image = data
    } catch (error) {
      if (ticket === view) problem = error.message
    } finally {
      if (ticket === view) {
        reading = false
        draw()
        update()
      }
    }
  }
  async function refresh() {
    const current = provider
    if (!current) return
    const rows = await db.runs.orderBy('at').reverse()
      .filter(r => r.provider === current && r.hostedImage && r.external)
      .limit(8).toArray().catch(() => [])
    if (current === provider) {
      previous = rows
      draw()
    }
  }
  const clear = () => { render(null, progress); progress.hidden = true }
  clear()
  return {
    get image() { return image },
    get blocked() { return reading || !!problem },
    select(next) {
      panel.hidden = !next
      if (provider === next) return
      view++
      provider = next
      image = undefined
      reading = false
      previous = []
      problem = ''
      render(null, panel)
      if (next) {
        draw()
        refresh()
      }
    },
    reset(image) { if (provider) replaceImage(image) },
    async run({ provider: chosen, prompt, image }, recovery, show) {
      const base = { provider: chosen, edit: recovery ? !!recovery.edit : !!image }
      let requestId = recovery?.id, stop = false, cancel = false, cancelling = false
      if (recovery && !/^[a-z0-9_-]{1,128}$/i.test(requestId)) throw Error('Check the provider request ID.')
      const controls = () => {
        progress.hidden = false
        render(html`<small>${chosen} · ${requestId}</small>
          <button type="button" @click=${() => { stop = true }}>Stop checks</button>
          ${chosen !== 'imagineart'
            ? html`<button type="button" ?disabled=${cancelling} @click=${() => {
              if (!confirm('Ask the provider to cancel? Work already started may still incur charges.')) return
              cancel = cancelling = true
              controls()
            }}>${cancelling ? 'Cancellation requested' : 'Cancel request'}</button>`
            : html`<small>Stopping checks leaves generation running on ImagineArt.</small>`}`, progress)
      }
      try {
        if (!requestId) {
          const connection = runner.status, version = view
          show('Checking cost…')
          const price = await runner.hosted({ ...base, action: 'price' })
          if (provider !== chosen || runner.status !== connection || root.hidden ||
            view !== version || root.querySelector('#prompt').value.trim() !== prompt || !confirm(
            'Send your prompt' + (image ? ' and reference image' : '') + ' to ' + chosen +
            ' for ' + price.model + '?\n' + price.rate +
            (price.listed ? ' · published rate, Dec 2026' : '') +
            '. The connected provider account will be billed.' +
            (image ? '\nAnyone with the uploaded image link may be able to view it.' : '')))
            throw new DOMException('Cancelled', 'AbortError')
          show(image ? 'Uploading and submitting…' : 'Submitting…')
          const receipt = await runner.hosted({ ...base, action: 'submit', confirmed: true, prompt, image }, price.model)
          requestId = receipt.request_id
        }
        controls()
        for (let i = 0; i < 200; i++) {
          if (stop && !cancel) throw Object.assign(Error('Work may still be billed.'), { state: 'Checks stopped' })
          const action = cancel ? 'cancel' : 'status'
          cancel = false
          const result = await runner.hosted({ ...base, requestId, action })
          if (result.state === 'completed') return result
          if (result.state === 'cancelled') throw new DOMException('Cancelled', 'AbortError')
          if (result.state === 'failed') throw Error('Provider reported an error. Check the request before retrying.')
          show(result.position == null ? result.state : 'Queue position ' + result.position)
          if (!cancel && !stop) await pause()
        }
        throw Error('Still working. Resume checks later.')
      } catch (error) {
        if (requestId && error.name !== 'AbortError')
          throw Object.assign(Error(error.message + ' Recover with ID ' + requestId + '.'), { state: error.state })
        throw error
      } finally {
        clear()
        refresh()
      }
    },
  }
}
