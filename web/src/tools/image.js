import { editSession } from './edit-session.js'
import { readyName } from '../model-choice.js'
import { framing, encoded, fileInfo } from './framing.js'
import { layout, fillOutside } from './fill.js'
import { processImage } from '../console/edit.js'
import { saveAsset } from '../console/store.js'

export const imageTool = { contract: 1, version: '1.0.0', mount }
export async function transform(src, op, options) {
  const image = new Image()
  image.src = src
  await image.decode()
  const iw = image.naturalWidth,
    ih = image.naturalHeight
  if (!iw || !ih || iw * ih > 24000000) throw Error('Choose an image under 24 megapixels.')
  if (op === 'background-remover' && options.subject === 'auto') {
    return (await import('./subject.js')).subject(image, options)
  }
  if (op === 'image-upscaler' && options.factor === 'AI 3×') {
    return (await import('./super-resolution.js')).enhance(image, options)
  }
  if (op === 'image-upscaler' && options.factor === 'GPU 2×') {
    if (!options.runner?.status?.comfy) {
      options.runner?.open()
      throw Error('Pair a local runner with ComfyUI first.')
    }
    if (iw * ih > 2500000 || Math.max(iw, ih) > 4096)
      throw Error('Use an image up to 2.5 MP and 4096 pixels per side.')
    const data = src.startsWith('data:')
      ? src
      : await (async () => {
          const canvas = document.createElement('canvas')
          canvas.width = iw
          canvas.height = ih
          canvas.getContext('2d').drawImage(image, 0, 0)
          return canvas.toDataURL('image/jpeg', 0.97)
        })()
    const { signal, runner } = options
    const info = await runner.setupUpscaler('inspect', signal)
    if (!info.ready) {
      if (info.bytes !== 67061725) throw Error('Update the local app, then try again.')
      if (!confirm('Download and verify Real-ESRGAN (67 MB) on this computer before upscaling?'))
        throw Error('Download skipped. Choose a browser option or press Apply to try again.')
      options.status?.('Downloading and checking Real-ESRGAN…')
      await runner.setupUpscaler('install', signal)
    }
    signal?.throwIfAborted()
    options.status?.('Enhancing on this computer…')
    const result = (await runner.upscale(data, signal)).image
    if (data.startsWith('data:image/jpeg;')) return result
    // Most upscalers return RGB. Restore the source opacity at the new size.
    const output = new Image()
    output.src = result
    await output.decode()
    const canvas = document.createElement('canvas')
    canvas.width = output.naturalWidth
    canvas.height = output.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(output, 0, 0)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  }
  if (op === 'background-remover' || op === 'image-upscaler') {
    const scale = op === 'image-upscaler' ? Number(options.factor) : 1
    const width = Math.round(iw * scale)
    if (width > 8192 || width * ih * scale > 20000000) throw Error('Use a smaller source or scale.')
    return processImage(src, { width, contrast: 100, cutout: op === 'background-remover' })
  }
  const w = Number(options.width),
    h = Number(options.height)
  if (!(w >= 16 && w <= 8192 && h >= 16 && h <= 8192 && w * h <= 20000000))
    throw Error('Choose a size under 20 megapixels.')
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const cover = Math.max(w / iw, h / ih)
  const extend = op === 'image-extender'
  if (extend && ['Blur', 'Generate'].includes(options.fill)) {
    ctx.filter = 'blur(30px)'
    const scale = cover * 1.3 + 60 / Math.min(iw, ih)
    ctx.drawImage(image, (w - scale * iw) / 2, (h - scale * ih) / 2, scale * iw, scale * ih)
    ctx.filter = 'none'
  } else if (extend && options.fill === 'Color') {
    ctx.fillStyle = options.color
    ctx.fillRect(0, 0, w, h)
  }
  const rect = layout(w, h, iw, ih, options.x, options.y, extend, options.zoom)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, ...rect)
  if (extend && options.fill === 'Generate') await fillOutside(canvas, rect, options)
  return encoded(canvas, options)
}
function mount(host, tool, runner, signal) {
  const op = tool.slug
  const trial = op === 'image-upscaler' ? 'Resize sample 2×' : 'Try the sample'
  const size = op === 'image-extender' || op === 'resize-image'
  host.innerHTML = `<div class="ft-work">
    <div class="ft-photo"><img src="./studio-art/headshot.jpg" alt="Original"><img hidden alt="Processed"><span>Original</span><span hidden class="ft-right">Upscaled</span><i hidden aria-hidden="true">◂　▸</i>
    <input hidden type="range" min="0" max="100" value="50" aria-label="Compare with original"><button hidden type="button" class="ft-pause">Pause demo</button></div>
    <form>
      <input hidden type="file" accept="image/png,image/webp,image/jpeg" aria-label="Upload image">
      <button type="button" class="ft-pick"><b>↑</b><strong>${op === 'image-upscaler' ? 'Drop an image to upscale it' : 'Drop an image or click to browse'}</strong><small>Or click to browse · JPEG · PNG · WebP</small><small>☑　Free to use　　 ☑　No card required</small></button>
      <div class="ft-settings" hidden>
      ${
        size
          ? `<label>Preset<select name="preset"><option>1080×1080</option><option>1080×1350</option><option>1920×1080</option><option>1080×1920</option><option value="1280×720">Video thumbnail · 1280×720</option><option value="1500×500">Wide header · 1500×500</option><option value="1000×1500">Pin · 1000×1500</option><option value="1200×630">Link preview · 1200×630</option><option>Custom</option></select></label>
      <label>Width<input type="number" min="16" max="8192" name="width" required value="1080"></label>
      <label>Height<input type="number" min="16" max="8192" name="height" required value="1080"></label>
      <label>Horizontal position<input name="x" type="range" value="50"></label><label>Vertical position<input name="y" type="range" value="50"></label>`
          : ''
      }
      ${op === 'resize-image' ? '<label>Zoom<input type="range" min="100" max="400" name="zoom" value="100"></label>' : ''}
      ${size ? '<label>File type<select name="format"><option value="png">PNG</option><option value="jpeg">JPEG</option><option value="webp">WebP</option></select></label><label hidden>Quality<input type="range" name="quality" min="1" max="100" value="92"></label><span class="ft-readout"></span>' : ''}
      ${op === 'background-remover' ? '<label>Subject<select name="subject"><option value="auto">People &amp; objects · 4.6 MB</option><option value="portrait">Portrait · MediaPipe</option></select></label><label>Edge trim<input type="range" name="trim" min="-40" max="40" value="0"></label>' : ''}
      ${op === 'image-extender' ? '<label>Fill<select name="fill"><option>Blur</option><option>Color</option><option>Transparent</option><option value="Generate">Generate on my computer</option></select></label><label hidden>Background<input name="color" type="color" value="#155aed"></label><label hidden class="ft-expansion">Describe the new surroundings<input type="text" name="prompt" maxlength="2000" placeholder="Distant hills in hazy afternoon light"></label>' : ''}
      ${op === 'image-upscaler' ? '<label>Scale and engine<select name="factor"><option value="2">2× · Browser resize</option><option value="AI 3×">3× · Browser AI</option><option value="GPU 2×">2× · Real-ESRGAN on local GPU</option><option value="3">3× · Browser resize</option><option value="4">4× · Browser resize</option></select></label>' : ''}
      </div>
      <div class="ft-options"><button class="ft-go">${trial}</button><button type="button" class="ft-stop" hidden>Cancel</button><button type="button" class="ft-adjust">Adjust</button><button type="reset" hidden>Reset</button>
      <a download="openfal.png" class="button" hidden>Download PNG</a><button class="ft-save" hidden type="button">Save to Assets</button><button type="button" class="ft-again" hidden>Back to editing</button></div>
      <p role="status">Use the sample or choose an image. Processing stays in your browser.</p>
    </form></div>`
  const $ = (s) => host.querySelector(s)
  const form = $('form'),
    file = $('input[type=file]'),
    pick = $('.ft-pick'),
    note = $('[role=status]'),
    [before, after] = host.querySelectorAll('.ft-photo img'),
    photo = $('.ft-photo'),
    handle = $('.ft-photo i'),
    right = $('.ft-right'),
    wipe = $('.ft-photo input'),
    save = $('.ft-save'),
    download = $('a[download]'),
    settings = $('.ft-settings'),
    adjust = $('.ft-adjust'),
    reset = $('button[type=reset]'),
    stop = $('.ft-stop'),
    play = $('.ft-pause'),
    label = $('.ft-photo span')
  const frame = op === 'resize-image' ? framing(photo, form.elements, signal) : null
  const again = $('.ft-again')
  const displayFrame = () => {
    if (!size || settings.hidden) return
    const { width, height, quality, format, zoom } = form.elements
    const readout = $('span.ft-readout')
    quality.parentElement.hidden = format.value === 'png'
    readout.textContent =
      width.value +
      ' × ' +
      height.value +
      ' px' +
      (zoom ? ' · ' + zoom.value + '% zoom' : '') +
      (format.value === 'png' ? '' : ' · Quality ' + quality.value)
    frame?.show(source).catch(() => {
      if (!signal?.aborted) note.textContent = 'Choose an image the browser can open.'
    })
  }
  again.onclick = () => {
    clear()
    session.capture()
    displayFrame()
  }
  let source = before.src,
    version = 0,
    current,
    output,
    opening = false
  const controlsFor = () => Object.fromEntries([...settings.querySelectorAll('[name]')].map((el) => [el.name, el.value]))
  const session = editSession({
    key: op, host: form, form,
    notice: (message) => { note.textContent = message },
    busy: () => !!current || opening,
    changed: (bar, saved) => {
      const [undo, redo, save] = bar.children
      bar.hidden = settings.hidden && !saved && undo.disabled && redo.disabled
      save.hidden = settings.hidden
    },
    read: () => ({
      ...controlsFor(), source, output, position: output ? wipe.value : '', editing: !settings.hidden,
    }),
    restore: (data) => {
      source = data.source
      clear()
      for (const key of Object.keys(controlsFor())) form.elements[key].value = data[key]
      controls(data.editing)
      visibility()
      if (data.output) present(data.output, data.position)
      else if (data.editing) displayFrame()
      else preview()
    },
  })
  form.addEventListener('change', (e) => {
    if (settings.contains(e.target)) session.capture()
  })
  signal?.addEventListener('abort', () => {
    version++
    current?.abort()
  }, { once: true })
  stop.onclick = () => {
    const local = form.elements.factor?.value === 'GPU 2×' || form.elements.fill?.value === 'Generate'
    clear()
    displayFrame()
    note.textContent = local
      ? 'Stop requested. Check the local queue before starting again.'
      : 'Edit cancelled.'
  }
  function visibility() {
    if (form.elements.trim) form.elements.trim.disabled = form.elements.subject.value !== 'auto'
    if (form.elements.fill) {
      form.elements.color.parentElement.hidden = form.elements.fill.value !== 'Color'
      form.elements.prompt.parentElement.hidden = form.elements.fill.value !== 'Generate'
    }
    if (size) form.elements.quality.parentElement.hidden = form.elements.format.value === 'png'
  }
  function controls(enabled) {
    settings.hidden = reset.hidden = !enabled
    adjust.hidden = enabled
    session.refresh()
    $('.ft-go').textContent = enabled ? 'Apply' : trial
  }
  adjust.onclick = () => {
    clear()
    controls(true)
    session.capture()
    displayFrame()
    settings.querySelector('input,select')?.focus()
  }
  function animate(running) {
    photo.classList.toggle('ft-animating', running)
    play.textContent = running ? 'Pause demo' : 'Play demo'
  }
  play.onclick = () => animate(!photo.classList.contains('ft-animating'))
  function clear() {
    current?.abort()
    current = undefined
    output = undefined
    stop.hidden = true
    opening = false
    frame?.hide()
    again.hidden = true
    play.hidden = true
    animate(false)
    version++
    $('.ft-go').disabled = false
    after.hidden = save.hidden = download.hidden = wipe.hidden = right.hidden = handle.hidden = true
    photo.classList.remove('ft-sample')
    before.src = source
    label.textContent = 'Original'
    download.removeAttribute('href')
    after.removeAttribute('src')
    note.textContent = 'Press Apply to preview.'
  }
  const upload = async (f) => {
    if (!f) return
    clear()
    const ticket = version
    opening = true
    $('.ft-go').disabled = true
    try {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 30000000)
        throw Error('Choose a PNG, JPEG or WebP under 30 MB.')
      const data = await new Promise((resolve, reject) => {
        const r = new FileReader()
        r.onload = () => resolve(r.result)
        r.onerror = () => reject(Error('Cannot load file.'))
        r.readAsDataURL(f)
      })
      const image = new Image()
      image.src = data
      await image.decode()
      if (ticket !== version) return
      if (image.width * image.height > 24000000) throw Error('Choose an image under 24 megapixels.')
      controls(true)
      source = data
      before.src = source
      session.capture()
      displayFrame()
      note.textContent = f.name + ' · ' + image.width + ' × ' + image.height
    } catch (e) {
      if (ticket === version) note.textContent = e.message
    } finally {
      if (ticket === version) {
        opening = false
        $('.ft-go').disabled = false
      }
    }
  }
  file.onchange = () => {
    upload(file.files[0])
    file.value = ''
  }
  pick.onclick = () => file.click()
  pick.ondragover = (e) => {
    e.preventDefault()
    pick.classList.add('over')
  }
  pick.ondragleave = () => pick.classList.remove('over')
  pick.ondrop = (e) => {
    e.preventDefault()
    pick.ondragleave()
    upload(e.dataTransfer.files[0])
  }
  form.onreset = () => {
    clear()
    controls(false)
    if (form.elements.trim) form.elements.trim.disabled = false
    if (form.elements.fill) {
      form.elements.prompt.parentElement.hidden = true
      form.elements.color.parentElement.hidden = true
    }
    source = before.src = new URL('./studio-art/headshot.jpg', location.href).href
    queueMicrotask(() => {
      visibility()
      session.capture()
      preview()
    })
  }
  form.oninput = (e) => {
    if (e.target === file) return
    clear()
    visibility()
    if (form.elements.fill?.value === 'Generate')
      note.textContent =
        readyName(runner?.status)
          ? 'Apply sends this photo and description to your own computer. It can save them locally.'
          : 'This needs the local picture model. Press Apply to open setup.'
    if (e.target.name === 'factor')
      note.textContent =
        e.target.value === 'GPU 2×'
          ? runner?.status?.comfy
            ? 'Apply checks Real-ESRGAN (67 MB) first. Your computer may keep this photo. Up to 8 MiB.'
            : 'Connect the local app to use Real-ESRGAN (67 MB). Press Apply to open setup.'
          : e.target.value === 'AI 3×'
            ? 'Uses ONNX in this browser. Up to 2.2 MP.'
            : 'Press Apply to preview.'
    if (!size) return
    const { preset, width, height } = form.elements
    if (['width', 'height'].includes(e.target.name)) preset.value = 'Custom'
    if (e.target === preset && preset.value !== 'Custom')
      [width.value, height.value] = preset.value.split('×')
    displayFrame()
  }
  wipe.oninput = () => {
    animate(false)
    after.style.clipPath = 'inset(0 0 0 ' + wipe.value + '%)'
    handle.style.left = wipe.value + '%'
    wipe.setAttribute('aria-valuetext', wipe.value + '% original')
  }
  function compare(result, text, position = 50) {
    after.src = result
    right.textContent = text
    right.hidden = handle.hidden = wipe.hidden = after.hidden = false
    wipe.value = position
    wipe.oninput()
  }
  // A single local ONNX tile shows a real comparison without submitting a job.
  // Keep the full bundled portrait as the source for Apply.
  async function preview() {
    if (navigator.connection?.saveData) return
    const ticket = version
    const cancelled = () => version !== ticket || !host.isConnected
    try {
      await before.decode()
      if (cancelled()) return
      if (op === 'background-remover') {
        compare('./example-cuts/headshot.png', 'Cutout')
        photo.classList.add('ft-sample')
        play.hidden = false
        animate(!matchMedia('(prefers-reduced-motion: reduce)').matches)
        return
      }
      if (size) {
        const result = await transform(source, op, { width: 720, height: 720, x: 50, y: 50, fill: 'Blur' })
        if (cancelled()) return
        compare(result, op === 'resize-image' ? 'Square crop' : 'Expanded', op === 'resize-image' ? 0 : 50)
        return
      }
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 200
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      const width = before.naturalHeight * canvas.width / canvas.height
      ctx.drawImage(before, (before.naturalWidth - width) / 2, 0, width, before.naturalHeight, 0, 0, 160, 200)
      const small = canvas.toDataURL()
      const result = await transform(small, op, { factor: 'AI 3×', cancelled })
      if (cancelled()) return
      photo.classList.add('ft-sample')
      before.src = small
      compare(result, 'Upscaled · 3×')
      note.textContent = 'Preview · 3× Browser AI. Adjust to choose another scale.'
    } catch {
      if (!cancelled()) note.textContent = 'Choose an image or press Apply to use the full portrait.'
    }
  }
  function present(out, position = size ? 0 : 50) {
    output = out
    const { ext, bytes } = fileInfo(out)
    download.download = 'openfal.' + ext
    download.textContent = 'Download ' + ext.toUpperCase()
    if (size)
      $('.ft-readout').textContent =
        form.elements.width.value +
        ' × ' +
        form.elements.height.value +
        ' px · ' +
        bytes.toLocaleString('en-US') +
        ' bytes'
    again.hidden = false
    download.href = out
    save.hidden = download.hidden = false
    compare(out, op === 'image-upscaler' ? 'Upscaled' : 'Edited', position)
  }
  preview()
  form.onsubmit = async (e) => {
    e.preventDefault()
    controls(true)
    session.capture()
    clear()
    current = new AbortController()
    stop.hidden = false
    const ticket = version
    $('.ft-go').disabled = true
    note.textContent =
      form.elements.fill?.value === 'Generate'
        ? 'Drawing on your computer…'
        : op === 'background-remover'
          ? 'Separating your subject…'
          : 'Processing…'
    try {
      const out = await transform(source, op, {
        ...Object.fromEntries(new FormData(form)),
        runner,
        signal: current.signal,
        status: (s) => { if (ticket === version) note.textContent = s },
        cancelled: () => ticket !== version || !host.isConnected,
        progress: (n, total, stage) => {
          if (ticket === version)
            note.textContent = stage
              ? /^(Downloading|Reading)/.test(stage) ? stage + ' · ' + n + '%' : stage
              : 'Enhancing · ' + n + ' / ' + total
        },
      })
      if (!host.isConnected) return
      if (ticket !== version) return
      present(out)
      session.capture()
      note.textContent = 'Ready. Move the slider to compare.'
    } catch (e) {
      if (ticket === version) note.textContent = e.message
    } finally {
      if (ticket === version) {
        $('.ft-go').disabled = false
        stop.hidden = true
        current = undefined
      }
    }
  }
  save.onclick = async () => {
    try {
      const id = await saveAsset(after.src, tool.name, 'Edits')
      if (host.isConnected) location.hash = 'assets/' + id
    } catch (e) {
      note.textContent = e.message
    }
  }
  return {
    async load(path) {
      try {
        const photo = await fetch(path, { signal })
        if (!photo.ok) throw Error('Picture unavailable.')
        const blob = await photo.blob()
        await upload(new File([blob], path.split('/').pop(), { type: blob.type }))
      } catch {
        if (!signal?.aborted)
          note.textContent = 'This example is unavailable. Choose a picture from your device.'
      }
    },
  }
}
