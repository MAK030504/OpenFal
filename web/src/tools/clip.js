import { mediaSession } from './edit-session.js'
import { html, render } from 'lit-html'
const dimensions = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] }
function linesFor(text, ctx, width) {
  const lines = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? line + ' ' + word : word
    if (ctx.measureText(next).width > width && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  lines.push(line)
  return lines
}
function draw(ctx, caption, image, t, theme) {
  const { width: w, height: h } = ctx.canvas
  const color = theme === 'Blue' ? '#134fff' : theme === 'Lime' ? '#cdf567' : '#131313'
  const ink = theme === 'Lime' && !image ? '#121311' : '#ffffff'
  ctx.save()
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
  if (image) {
    const scale = Math.max(w / image.width, h / image.height) * (1 + t * 0.07)
    const [iw, ih] = [image.width * scale, image.height * scale]
    ctx.drawImage(image, (w - iw) / 2, (h - ih) / 2, iw, ih)
    const shade = ctx.createLinearGradient(0, h * 0.1, 0, h)
    shade.addColorStop(0, 'rgba(0,0,0,0)')
    shade.addColorStop(1, 'rgba(0,0,0,.84)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  } else {
    ctx.fillStyle = theme === 'Lime' ? '#14291819' : '#ffffff1c'
    ctx.translate(w * 0.78, h * 0.24)
    ctx.rotate((t - 0.5) * 0.45)
    const v = Math.min(w, h) * 0.08
    for (let i = -3; i <= 3; i++)
      for (let j = -3; j <= 3; j++) {
        ctx.beginPath()
        ctx.arc(v * i, v * j, v * (0.22 + 0.09 * Math.cos(t * 3 + i + j)), 0, Math.PI * 2)
        ctx.fill()
      }
    ctx.restore()
    ctx.save()
  }
  ctx.fillStyle = ink
  ctx.globalAlpha = Math.max(0.12, Math.min(t * 10, (1 - t) * 10, 1))
  let size = Math.round(Math.min(w * 0.074, h * 0.113)),
    lines
  do {
    ctx.font = '650 ' + size + 'px "Inter Variable", sans-serif'
    lines = linesFor(caption, ctx, w * 0.84)
    if (lines.length * size * 1.13 <= h * 0.6) break
    size -= 2
  } while (size > 18)
  const baseline = h * 0.84 + Math.max(0, 1 - t * 7) * h * 0.04
  lines.forEach((line, i) =>
    ctx.fillText(line, w * 0.08, baseline - (lines.length - 1 - i) * size * 1.13, w * 0.84),
  )
  ctx.restore()
}
export async function encode({ script, files, voice, seconds, ratio, theme, format, signal, onFrame }) {
  const scenes = script
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (!scenes.length || scenes.length > 12 || scenes.some((s) => s.length > 160))
    throw Error('Write one to twelve lines above, up to 160 characters each.')
  if (
    files.length > scenes.length ||
    files.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type) || f.size > 8388608)
  )
    throw Error('Use at most one JPEG, PNG or WebP per line, up to 8 MiB each.')
  const [{ encodeFrames }, { narration }] = await Promise.all([
    import('./media-export.js'),
    import('./narration.js'),
  ])
  const [width, height] = dimensions[ratio]
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const ctx = canvas.getContext('2d', { alpha: false })
  const audio = await narration(voice, signal)
  const total = Math.max(scenes.length * seconds, audio?.duration || 0)
  const perScene = total / scenes.length
  await document.fonts.ready
  let image,
    current = -1
  try {
    return await encodeFrames({
      canvas,
      audio,
      signal,
      format,
      progress: onFrame,
      total,
      async draw(time) {
        const index = Math.min(scenes.length - 1, Math.floor(time / perScene))
        if (index !== current) {
          current = index
          image?.close()
          image = files.length ? await createImageBitmap(files[index % files.length]) : null
          if (image && image.width * image.height > 24e6)
            throw Error('Choose images no larger than 24 megapixels.')
        }
        draw(ctx, scenes[index], image, (time - index * perScene) / perScene, theme)
      },
    })
  } finally {
    image?.close()
  }
}
export function mountClip(root, signal) {
  const host = root.querySelector('.ft-clip')
  const prompt = root.querySelector('[name=prompt]')
  let url, job, rendered
  render(
    html`<details>
      <summary>Make a caption video in your browser</summary>
      <p>
        Write a line above for each scene. Add optional photos in sequence, or use a graphic background.
        Photos repeat to fill the script. Add a WAV from Speech or export a silent clip. The scenes stretch to
        fit a longer recording. Files stay in this tab.
      </p>
      <form>
        <fieldset>
          <label
            >Make a video<select name="mode">
              <option value="clip">From captions and photos</option>
              <option value="dub">Replace a video's soundtrack</option>
            </select></label
          >
          <label hidden data-dub
            >Source video<input type="file" name="movie" accept="video/webm,video/mp4"
          /></label>
          <label data-scene
            >Scene photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple name="photos"
          /></label>
          <label
            ><span data-voice>Optional narration</span
            ><input name="narration" accept=".wav,audio/wav" type="file"
          /></label>
          <label data-scene
            >Frame shape<select name="shape">
              ${Object.keys(dimensions).map((r) => html`<option>${r}</option>`)}
            </select></label
          >
          <label data-scene
            >Seconds per line<select name="seconds">
              ${[2, 3, 4, 5].map((t) => html`<option>${t}</option>`)}
            </select></label
          >
          <label data-scene
            >Backdrop<select name="theme">
              <option>Blue</option>
              <option>Lime</option>
              <option>Ink</option>
            </select></label
          >
          <label
            >Format<select name="format">
              <option value="mp4">MP4</option>
              <option value="webm">WebM</option>
            </select></label
          >
          <button class="black">Create clip</button>
        </fieldset>
      </form>
      <button hidden type="button" @click=${() => job?.abort()}>Cancel export</button>
      <p role="status"></p>
      <video hidden controls playsinline></video><a hidden class="button"></a>
    </details>`,
    host,
  )
  const form = host.querySelector('form'),
    fieldset = form.querySelector('fieldset'),
    cancel = host.querySelector('button[type=button]'),
    status = host.querySelector('[role=status]'),
    player = host.querySelector('video'),
    link = host.querySelector('a')
  const clear = () => {
    job?.abort()
    if (url) URL.revokeObjectURL(url)
    url = rendered = undefined
    player.removeAttribute('src')
    link.removeAttribute('href')
    player.hidden = link.hidden = true
  }
  signal?.addEventListener('abort', clear, { once: true })
  const intro = host.querySelector('details > p')
  const description = intro.textContent
  const mode = form.elements.mode
  mode.onchange = () => {
    const replace = mode.value === 'dub'
    for (const row of form.querySelectorAll('[data-scene]')) row.hidden = replace
    form.querySelector('[data-dub]').hidden = !replace
    form.querySelector('[data-voice]').textContent = replace ? 'New soundtrack (WAV)' : 'Optional narration'
    intro.textContent = replace
      ? 'Add your own video and a WAV recording, each up to one minute. The new audio replaces all sound. A longer track holds the last frame. The video stays on this device.'
      : description
  }
  function showResult(blob, format) {
    rendered = blob
    url = URL.createObjectURL(blob)
    player.src = link.href = url
    player.hidden = link.hidden = false
    link.textContent = 'Download ' + format.toUpperCase()
    link.download = 'openfal-clip.' + format
  }
  const invalidate = () => {
    if (!job && rendered) {
      clear()
      status.textContent = 'Create the clip again to include your changes.'
    }
  }
  form.addEventListener('change', invalidate)
  prompt.addEventListener('input', invalidate)
  const history = mediaSession({
    host, prompt, panel: 'clip',
    busy: () => !!job,
    notice: (text) => { status.textContent = text },
    read: () => ({ rendered }),
    restore: (state) => {
      clear()
      mode.onchange()
      if (state.rendered) showResult(state.rendered, state.format)
      status.textContent = state.rendered ? 'Saved clip ready.' : 'Review your changes before exporting.'
    },
  })
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (job) return
    history.capture()
    clear()
    const data = new FormData(form),
      format = data.get('format')
    job = new AbortController()
    fieldset.disabled = prompt.readOnly = true
    cancel.hidden = false
    status.textContent = 'Preparing export…'
    try {
      const settings = {
        voice: form.elements.narration.files[0],
        format,
        signal: job.signal,
        onFrame: (n) => (status.textContent = 'Encoding ' + n + '%'),
      }
      const blob =
        mode.value === 'dub'
          ? await (await import('./narration.js')).dub({ ...settings, file: form.elements.movie.files[0] })
          : await encode({
              ...settings,
              script: prompt.value,
              files: Array.from(form.elements.photos.files),
              seconds: Number(data.get('seconds')),
              ratio: data.get('shape'),
              theme: data.get('theme'),
            })
      job.signal.throwIfAborted()
      showResult(blob, format)
      history.capture()
      status.textContent = 'Ready. Save the clip before you leave this page.'
    } catch (error) {
      status.textContent = job.signal.aborted ? 'Export cancelled.' : error.message
    } finally {
      job = undefined
      fieldset.disabled = prompt.readOnly = false
      cancel.hidden = true
    }
  }
}
