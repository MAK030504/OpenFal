import { html, nothing } from 'lit-html'
import { db, list, when } from './store.js'
import { pack, archive } from './image-archive.js'
import { falOperations } from '../models/fal.js'

const endpoint = 'fal-ai/flux-lora-fast-training'
const idPattern = /^[a-z0-9_-]{1,128}$/i
const asDataURL = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(reader.result)
  reader.onerror = () => reject(reader.error)
  reader.readAsDataURL(blob)
})

export async function training({ paint, handle, note, runner, signal, root, id, recover }) {
  const images = await list('assets')
  const draft = await db.drafts.get('training')
  const chosen = new Map()
  for (const entry of draft?.items || []) {
    const image = images.find(a => a.id === entry.id)
    if (image) chosen.set(entry.id, { ...image, caption: entry.caption })
  }
  if (draft && chosen.size < draft.items.length)
    note('Some saved images are no longer in Assets. Review your selection before training.')
  const history = async () => (await list('runs')).filter(r => r.endpoint === endpoint && r.external)
  let previous = await history()
  let busy = '', requestId = id || '', status = '', link = '', config = '', messages = [], timer
  let mode = draft?.mode || 'style', trigger = draft?.trigger || 'INKBLOOM', steps = draft?.steps || 500
  const ready = () => runner.status?.providers?.includes('fal')
  const store = handle(async () => {
    const items = [...chosen.values()].map(({id, caption}) => ({id, caption}))
    await db.drafts.put({ id: 'training', items, mode, trigger, steps })
    note('Selection and captions saved in this browser. Keep the source images in Assets.')
  })
  const reset = (value) => {
    clearTimeout(timer)
    requestId = value
    status = config = link = ''
    messages = []
    show()
  }
  async function send(action) {
    if (busy || signal.aborted) return
    if (!ready()) return runner.open(true)
    clearTimeout(timer)
    let body = { action, requestId: requestId.trim() }
    if (action === 'submit') {
      if (body.requestId) throw Error('Clear the previous ID to start a new job.')
      if (!root.querySelector('[name=rights]').checked)
        throw Error('Check rights to the selected images before uploading.')
      if (chosen.size < 3 || chosen.size > 30) throw Error('Select 3–30 images.')
      if (!/^[a-z0-9_]{2,32}$/i.test(trigger.trim()))
        throw Error('Use 2–32 letters, digits or underscores for the trigger.')
      if (mode === 'subject' && [...chosen.values()].some(image => !image.caption.trim()))
        throw Error('Add a caption to each selected image.')
      const blob = pack([...chosen.values()], mode === 'subject')
      if (blob.size > 10 * 1024 * 1024) throw Error('Choose fewer or smaller images to stay under 10 MB.')
      if (!confirm('Send ' + chosen.size + ' images' + (mode === 'subject' ? ' with captions' : '') +
          ' to fal for ' + steps + ' paid training steps? This can incur a substantial charge.')) return
      busy = 'Preparing images…'
      show()
      try {
        body = { action, confirmed: true, rights: true, steps, mode, trigger: trigger.trim(), source: await asDataURL(blob) }
      } catch (error) {
        busy = ''
        show()
        throw error
      }
      if (signal.aborted) return
    } else if (!idPattern.test(body.requestId)) throw Error('Choose a previous request or enter a valid training ID.')
    else if (action === 'cancel' && !confirm('Request cancellation? Work already started may still be billed.')) return
    busy = { submit: 'Sending images…', status: 'Checking progress…', cancel: 'Requesting cancellation…' }[action]
    show()
    try {
      const reply = await runner.train(body)
      requestId = reply.request_id || body.requestId
      if (reply.warning) note(reply.warning)
      status = reply.status || 'Queued'
      if (Number.isInteger(reply.position)) status += ' · Queue position ' + reply.position
      messages = reply.messages || []
      link = reply.url || ''
      config = reply.config || ''
      previous = await history()
      if (!signal.aborted && (action === 'submit' || ['IN_QUEUE','IN_PROGRESS'].includes(reply.status)))
        timer = setTimeout(() => {
          if (ready()) send('status').catch(error => note(error.message + ' Use Check status to reconnect.'))
        }, 10000)
    } finally {
      busy = ''
      show()
    }
  }
  const tryModel = handle(async (event) => {
    if (busy || !link) return
    if (!ready()) return runner.open(true)
    const prompt = event.target.prompt.value.trim()
    if (!prompt) throw Error('Describe the image you want.')
    if (!confirm('Send the prompt and trained model to fal for a paid image?')) return
    busy = 'Sending the image request…'
    show()
    try {
      const target = 'fal-ai/flux-lora'
      const request = await falOperations(runner).submit(target, { prompt, loras: [{ path: link, scale: 1 }] })
      if (!signal.aborted) recover(target, request)
    } finally {
      busy = ''
      show()
    }
  })
  function show() {
    if (signal.aborted) return
    paint(html`<div class="oc-title"><h1>Training</h1><a href="#assets">Import images →</a></div>
      <p>Teach a model your style or subject using pictures you own. Prepare and export a dataset here for free.</p>
      ${images.length ? nothing : html`<div class="oc-panel">
        <h2>Choose a set of pictures</h2>
        <p>For example, start with four drawings in the same ink style. Import your pictures, then return here.</p>
        <a class="oc-main" href="#assets">Choose pictures</a>
      </div>`}
      <div class="oc-actions">
        <button class="oc-main" ?disabled=${!chosen.size || !!busy} @click=${handle(() => archive([...chosen.values()], true))}>
          Export dataset · ${chosen.size}
        </button>
        <button ?disabled=${!!busy} @click=${store}>Save selection and settings</button>
      </div>
      <div class="oc-grid">
        ${images.map(a => html`<div class="oc-panel">
          <img src=${a.data} alt=${a.name} loading="lazy" />
          <label><input type="checkbox" ?disabled=${!!busy} .checked=${chosen.has(a.id)} @change=${e => {
            if (e.target.checked) chosen.set(a.id, { ...a, caption: a.name })
            else chosen.delete(a.id)
            root.querySelector('[name=rights]').checked = false
            show()
          }} />Include image</label>
          ${chosen.has(a.id) ? html`<textarea aria-label="Caption" ?disabled=${!!busy} .value=${chosen.get(a.id).caption}
            @input=${e => { chosen.get(a.id).caption = e.target.value }}></textarea>` : nothing}
        </div>`)}
      </div>
      <form class="oc-panel oc-form" @submit=${handle(e => send(e.submitter?.value || 'submit'))}>
        <h2>Train with FLUX LoRA</h2>
        <p>Paid fal training · 3–30 images · 10 MB maximum. Your selection stays on this device until you approve an upload.
          ${ready() ? 'Your fal key is connected.' : html`Requires <a href="https://github.com/imagine-art/OpenFal#provider-keys" target="_blank" rel="noreferrer">your fal key on the runner ↗</a>.`}
        </p>
        <div class="oc-actions">
          <label>Train a<select name="mode" ?disabled=${!!busy} @change=${e => { mode = e.target.value; show() }}>
            <option value="style" ?selected=${mode === 'style'}>Style</option>
            <option value="subject" ?selected=${mode === 'subject'}>Subject</option>
          </select></label>
          <label>Trigger word<input name="trigger" ?disabled=${!!busy} .value=${trigger} maxlength="32"
            @input=${e => { trigger = e.target.value }} /></label>
          <label>Training steps<select name="steps" ?disabled=${!!busy} @change=${e => { steps = Number(e.target.value) }}>
            ${[500,1000,1500].map(value => html`<option ?selected=${steps === value}>${value}</option>`)}
          </select></label>
        </div>
        <small>${mode === 'style' ? 'Style training uses the trigger word. Captions are included only in your local export.' :
          'Subject training uses your captions. Include the trigger word in each one.'}</small>
        <label><input type="checkbox" name="rights" ?disabled=${!!busy} />I have permission to upload and train on these images.</label>
        <button type="submit" value="submit" ?disabled=${!!busy} class="oc-main">${ready() ? 'Review training' : 'Connect runner to train'}</button>
        <h3>Check a training job</h3>
        ${previous.length ? html`<label>Previous training<select ?disabled=${!!busy}
          @change=${e => reset(e.target.value)}>
          <option value="">Choose a request</option>
          ${previous.map(r => html`<option value=${r.external} ?selected=${requestId === r.external}>${when(r.at)} · ${r.state}</option>`)}
        </select></label>` : nothing}
        <label>Training request ID<input name="request" .value=${requestId} ?disabled=${!!busy}
          @input=${e => reset(e.target.value)} /></label>
        <div class="oc-actions">
          <button type="submit" value="status" ?disabled=${!!busy || !requestId}>Check status</button>
          <button type="submit" value="cancel" ?disabled=${!!busy || !requestId || !!link}>Request cancellation</button>
          <button type="button" ?disabled=${!!busy || !requestId} @click=${() => reset('')}>Clear ID</button>
          <output>${busy || status.replaceAll('_', ' ')}</output>
        </div>
        ${messages.length ? html`<details><summary>Advanced · training log</summary><pre>${messages.join('\n')}</pre></details>` : nothing}
        ${link ? html`<a href=${link} rel="noreferrer" target="_blank">Download weights ↗</a>` : nothing}
        ${config ? html`<a href=${config} rel="noreferrer" target="_blank">Download configuration ↗</a>` : nothing}
      </form>
      ${link ? html`<form class="oc-panel oc-form" @submit=${tryModel}>
        <h3>Try the trained model</h3>
        <label>Image description<textarea name="prompt" maxlength="1500" required
          placeholder="Use your trigger word to describe a new scene"></textarea></label>
        <button class="oc-main" ?disabled=${!!busy}>Review paid image</button>
      </form>` : nothing}`)
  }
  if (signal.aborted) return
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true })
  document.querySelector('body > dialog')?.addEventListener('close', show, {signal})
  show()
}
