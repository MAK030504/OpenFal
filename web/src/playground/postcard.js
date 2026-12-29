import { fileData } from '../console/file-data.js'
import { editHistory, projectPicker } from '../media/projects.js'
import { landscape } from '../landscape.js'

// A photo belongs only to the local editor. Keep it out of provider inputs,
// request previews, and links to this playground.
export async function renderPostcard(body) {
  if (!body.photo) return landscape(body)
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(body.photo))
    throw Error('Add a JPEG, PNG or WebP from your device.')
  const photo = new Image()
  photo.src = body.photo
  await photo.decode().catch(() => { throw Error('This picture could not open. Choose a different photo.') })
  return landscape({ ...body, layer: photo })
}

export function postcardEditor({ examples, params, update, showResult, error, isBusy }) {
  const $ = (s) => document.querySelector(s)
  const form = $('#input')
  const panel = $('#postcard')
  const toolbar = $('#postcard-actions')
  const message = $('#postcard-message')
  const overlay = $('#postcard-photo')
  const opacity = $('#postcard-opacity')
  const scene = $('#postcard-scene')
  const active = () => $('#playground').dataset.engine === 'browser'
  let photo = null, history, events, ticket = 0, pending, timer, guided = false
  let suspended = false, interrupted = false
  const note = (text) => { message.textContent = text }
  const state = () => ({
    prompt: $('#prompt').value, seed: $('#seed').value, ratio: form.elements.ratio.value,
    photo, opacity: opacity.value,
  })
  const step = (made = false) => {
    $('#postcard-guide').textContent = made
      ? 'Your postcard is ready. Choose Download to keep it or Edit image to crop it.'
      : 'Pick a scene, then choose Make postcard. You can also add your own photo.'
  }
  function sync() {
    scene.value = String(examples.indexOf($('#prompt').value))
    $('#postcard-layer').hidden = !photo
    if (photo) $('#postcard-thumb').src = photo.data
    else $('#postcard-thumb').removeAttribute('src')
    $('#postcard-percent').textContent = opacity.value + '%'
  }
  function refresh() {
    if (!active()) return
    const version = ++ticket
    clearTimeout(timer)
    sync()
    step()
    $('#error').hidden = true
    update()
    $('#download').hidden = $('#pg-edit').hidden = true
    $('#status').textContent = 'Updating preview…'
    if (!form.checkValidity() || !$('#prompt').value.trim()) {
      $('#status').textContent = 'Enter a description and a whole number for the seed.'
      return
    }
    timer = setTimeout(async () => {
      const body = params()
      try {
        const image = await renderPostcard(body)
        if (version === ticket && active())
          showResult({ image, info: 'Preview · ' + body.width + ' × ' + body.height })
      } catch (e) {
        if (version === ticket && active()) {
          $('#status').textContent = 'Preview unavailable'
          error(e.message)
        }
      }
    }, 180)
  }
  function apply(value) {
    $('#prompt').value = value.prompt
    $('#seed').value = value.seed
    form.elements.ratio.value = value.ratio
    photo = value.photo
    opacity.value = value.opacity
    overlay.value = ''
    refresh()
  }
  function initialize(saved) {
    events?.abort()
    events = new AbortController()
    history = editHistory({ initial: state(), saved, apply, toolbar, signal: events.signal })
    sync()
  }
  function changed() {
    if (!active()) return
    history.commit(state())
    refresh()
  }
  function cancelPreview() {
    clearTimeout(timer)
    ++ticket
  }
  function controls(busy) {
    $('#pg-fields').inert = $('#reset').disabled = busy || isBusy()
    $('#run').disabled = busy || isBusy()
  }
  async function action(fn) {
    if (pending || isBusy()) return
    pending = new AbortController()
    const { signal } = pending
    controls(true)
    try {
      await fn(signal)
    } catch (e) {
      if (!signal.aborted) note(e.message)
    } finally {
      if (pending?.signal === signal) {
        pending = null
        controls(false)
      }
    }
  }
  const clearName = projectPicker({
    root: $('#postcard-projects'), tool: 'postcard', status: note, action,
    snapshot() {
      if (!form.reportValidity() || !$('#prompt').value.trim())
        throw Error('Enter a description and a whole number for the seed, then save again.')
      history.commit(state())
      return history.snapshot()
    },
    restore: (data) => initialize(data),
  })
  panel.querySelector('input[type=text]').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.isComposing) return
    event.preventDefault()
    event.stopPropagation()
    panel.querySelector('[data-save]').click()
  })
  overlay.onchange = () => {
    const file = overlay.files[0]
    overlay.value = ''
    if (!file) return
    action(async (signal) => {
      note('Opening photo…')
      const data = await fileData(file)
      if (signal.aborted) return
      photo = { data }
      note('Your photo stays on this device.')
      changed()
    })
  }
  $('#postcard-remove').onclick = () => {
    photo = null
    note('')
    changed()
  }
  scene.onchange = () => {
    $('#prompt').value = examples[Number(scene.value)]
    changed()
  }
  form.addEventListener('input', ({ target }) => {
    if (target.matches('#prompt,#seed,[name=ratio]')) changed()
    if (target === opacity) refresh()
  })
  opacity.onchange = changed
  function leave() {
    if (pending) {
      pending.abort()
      pending = null
      controls(false)
      note('Reopen the project to check the last save.')
    }
    cancelPreview()
    interrupted = $('#status').textContent === 'Updating preview…'
  }
  initialize()
  return {
    changed, cancelPreview, step, leave,
    get guided() { return guided },
    get pending() { return !!pending },
    get layer() { return photo ? { photo: photo.data, opacity: Number(opacity.value) } : {} },
    select(first) {
      if (!active()) {
        leave()
        suspended = true
      } else if (suspended) {
        suspended = false
        apply(history.snapshot().value)
      } else if (interrupted) {
        refresh()
      }
      interrupted = false
      guided = first && active()
      toolbar.hidden = panel.hidden = !active()
      $('#postcard-guide').hidden = !guided
      if (guided) {
        step()
        $('#pg-fields').scrollTop = 0
      }
      if (active()) sync()
    },
    reopen(body) {
      note('')
      interrupted = false
      photo = body.photo ? { data: body.photo } : null
      opacity.value = body.opacity ?? 40
      cancelPreview()
      clearName()
      initialize()
    },
    reset() {
      photo = null
      opacity.value = 40
      note('')
      changed()
    },
  }
}
