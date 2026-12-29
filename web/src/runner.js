import { setupChooser } from './chooser'
const sessionInfo =
  globalThis.location?.protocol === 'http:' && globalThis.location?.hostname === '127.0.0.1'
    ? globalThis.__OPEN_STUDIO__
    : null
const local = !!sessionInfo?.token && /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(sessionInfo.origin)
if (local) Reflect.deleteProperty(globalThis, '__OPEN_STUDIO__')
const origin = local ? sessionInfo.origin : 'http://127.0.0.1:8789'
export const generateUrl = origin + '/generate'
export async function request(token, path, body) {
  const response = await fetch(origin + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + token, ...(body && { 'Content-Type': 'application/json' }) },
    mode: 'cors',
    redirect: 'error',
    cache: 'no-store',
    body: body && JSON.stringify(body),
  }).catch(() => {
    throw new Error(
      'Cannot reach the local runner. Check the terminal and browser permissions before trying again. A submitted job may still finish.',
    )
  })
  const result = await response.json()
  if (!response.ok || (result.error && path !== '/status' && path !== '/control'))
    throw new Error(result.error || 'Runner error ' + response.status)
  return result
}

export function setupRunner(onStatus) {
  const $ = (selector) => document.querySelector(selector)
  const choice = setupChooser($)
  let token,
    status,
    timer,
    session = 0
  const showError = (e) => {
    $('#setupError').hidden = !e
    $('#setupError').textContent = e?.message || ''
  }
  const button = (text, handler) => {
    const b = document.createElement('button')
    b.textContent = text
    b.className = 'primary'
    b.onclick = handler
    return b
  }
  function draw(next) {
    status = next
    $('#hardware').hidden = !next
    $('#pair').hidden = local || !!next
    if (local) $('#reconnect').hidden = !!next
    $('#connection').textContent = next ? 'Connected' : 'Choose model'
    $('#connect').classList.toggle('active', !!next)
    choice.update(next)
    onStatus(next)
    if (!next) return
    const r = next.recommendation
    const target = $('#recommend')
    target.replaceChildren()
    $('#machine').textContent = [
      next.gpu || 'CPU',
      next.memoryGB + ' GB memory',
      next.unified || !next.vramGB ? '' : next.vramGB + ' GB VRAM',
      next.diskGB != null ? next.diskGB + ' GB free' : '',
      next.comfy ? 'ComfyUI online' : 'ComfyUI offline',
      'Provider keys · ' + (next.providers.filter((id) => id !== 'comfyui').join(', ') || 'none'),
    ]
      .filter(Boolean)
      .join('  /  ')
    const name = document.createElement('strong')
    name.textContent = r
      ? (r.id === 'sdxl' ? 'Stable Diffusion XL' : 'Stable Diffusion 1.5') + ' · ' + r.gb + ' GB'
      : 'No model recommended'
    const reason = document.createElement('p')
    reason.textContent = next.reason
    target.append(name, reason)
    if (next.error) showError(new Error(next.error))
    if (next.installing) {
      const progress = document.createElement('progress')
      progress.max = 100
      progress.value = next.progress || 0
      target.append(progress, ' Downloading · ' + Math.round(progress.value) + '%')
    } else if (r?.installed || (next.comfy && next.models.length)) {
      if (r?.installed) target.append('Installed. ')
      if (next.comfy && next.models.length)
        target.append(
          button('Open ComfyUI model', () => {
            $('body > dialog').close()
            location.hash = 'playground/comfyui'
          }),
        )
      else target.append('Start or refresh ComfyUI and check again.')
    }
    if (!r || r.installed || next.installing || next.diskGB === null) return
    const link = document.createElement('a')
    if (!/^https:\/\//.test(r.url)) return
    link.href = r.url
    link.target = '_blank'
    link.rel = 'noopener'
    link.textContent = 'Review model · ' + r.license
    const accept = document.createElement('input')
    accept.type = 'checkbox'
    const label = document.createElement('label')
    label.append(accept, ' I accept the model license and download size.')
    const install = button('Download model', async () => {
      const active = session
      install.disabled = true
      showError(null)
      try {
        await request(token, '/install', { id: r.id, acceptLicense: true })
        if (active === session) await refresh()
      } catch (e) {
        if (active === session) {
          showError(e)
          install.disabled = !accept.checked
        }
      }
    })
    install.disabled = true
    accept.onchange = () => (install.disabled = !accept.checked)
    target.append(link, label, install)
  }
  async function refresh(candidate = token) {
    clearTimeout(timer)
    const active = ++session
    showError(null)
    $('#pair button').disabled = $('#refresh').disabled = true
    try {
      const next = await request(candidate, '/status')
      if (active !== session) return
      token = candidate
      $('#token').value = ''
      draw(next)
      if (next.installing) timer = setTimeout(() => refresh(), 1500)
    } catch (e) {
      if (active === session) showError(e)
    } finally {
      $('#pair button').disabled = $('#refresh').disabled = false
    }
  }
  function open(manual = false) {
    choice.select(manual === true)
    $('body > dialog').showModal()
    if (token) refresh()
  }
  $('#connect').onclick = open
  $('#close').onclick = () => $('body > dialog').close()
  $('#pair').onsubmit = (e) => {
    e.preventDefault()
    refresh($('#token').value.trim())
  }
  $('#refresh').onclick = $('#checkAgain').onclick = () => refresh()
  if (local) {
    $('#pair').hidden = true
    const reconnect = button('Reconnect this computer', () => refresh(sessionInfo.token))
    reconnect.id = 'reconnect'
    $('#pair').before(reconnect)
    refresh(sessionInfo.token)
  }
  $('#disconnect').onclick = () => {
    clearTimeout(timer)
    session++
    token = undefined
    draw(null)
    showError(null)
  }
  return {
    open,
    get status() {
      return status
    },
    media: (body) => request(token, '/media', body),
    agent: (body) => request(token, '/agent', body),
    localVideo: (body) => request(token, '/local-video', body),
    upscale: (image) => request(token, '/upscale', { image }),
    checkComfy: () => request(token, '/check-comfy', {}),
    estimate: (body) => request(token, '/estimate', body),
    control: (body) => request(token, '/control', body),
    refresh,
    inference: (body) => request(token, '/inference', body),
    generate: (body) => request(token, '/generate', body),
  }
}
