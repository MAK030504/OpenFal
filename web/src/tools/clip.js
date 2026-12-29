import { html, render } from 'lit-html'
const dimensions = { '16:9': [1280, 720], '9:16': [720, 1280], '1:1': [960, 960] }
const fps = 24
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
export async function encode({ script, files, seconds, ratio, theme, format, signal, onFrame }) {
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
  const { Output, BufferTarget, CanvasSource, WebMOutputFormat, Mp4OutputFormat, canEncodeVideo } =
    await import('mediabunny')
  const [width, height] = dimensions[ratio]
  const mp4 = format === 'mp4',
    codec = mp4 ? 'avc' : 'vp9'
  const bitrate = 3_000_000
  if (!(await canEncodeVideo(codec, { width, height, bitrate })))
    throw Error(
      'This browser cannot export ' + format.toUpperCase() + '. Try the other format or open Chrome.',
    )
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const ctx = canvas.getContext('2d', { alpha: false })
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat() : new WebMOutputFormat(),
    target: new BufferTarget(),
  })
  const source = new CanvasSource(canvas, { codec, bitrate })
  output.addVideoTrack(source, { frameRate: fps })
  const steps = fps * seconds
  await document.fonts.ready
  signal.throwIfAborted()
  await output.start()
  try {
    for (const [index, caption] of scenes.entries()) {
      const file = files.length ? files[index % files.length] : null
      const image = file ? await createImageBitmap(file) : null
      try {
        if (image && image.width * image.height > 24e6)
          throw Error('Choose images no larger than 24 megapixels.')
        for (let j = 0; j < steps; j++) {
          signal.throwIfAborted()
          draw(ctx, caption, image, (j + 0.5) / steps, theme)
          const n = index * steps + j
          await source.add(n / fps, 1 / fps, { keyFrame: j === 0 })
          if (j % 8 === 0) onFrame(Math.round((100 * (n + 1)) / (steps * scenes.length)))
        }
      } finally {
        image?.close()
      }
    }
    source.close()
    await output.finalize()
    return new Blob([output.target.buffer], { type: 'video/' + format })
  } catch (e) {
    await output.cancel().catch(() => {})
    throw e
  }
}
export function mountClip(root, signal) {
  const host = root.querySelector('.ft-clip')
  const prompt = root.querySelector('[name=prompt]')
  let url, job
  render(
    html`<details>
      <summary>Make a caption video in your browser</summary>
      <p>
        Write a line above for each scene. Add optional photos in sequence, or use a graphic background.
        Photos repeat to fill the script. Export a silent clip without AI or uploads.
      </p>
      <form>
        <fieldset>
          <label
            >Scene photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple name="photos"
          /></label>
          <label
            >Frame shape<select name="shape">
              ${Object.keys(dimensions).map((r) => html`<option>${r}</option>`)}
            </select></label
          >
          <label
            >Seconds per line<select name="seconds">
              ${[2, 3, 4, 5].map((t) => html`<option>${t}</option>`)}
            </select></label
          >
          <label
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
    url = undefined
    player.removeAttribute('src')
    link.removeAttribute('href')
    player.hidden = link.hidden = true
  }
  signal?.addEventListener('abort', clear, { once: true })
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (job) return
    clear()
    const data = new FormData(form),
      format = data.get('format')
    job = new AbortController()
    fieldset.disabled = true
    cancel.hidden = false
    status.textContent = 'Preparing export…'
    try {
      const blob = await encode({
        script: prompt.value,
        files: Array.from(form.elements.photos.files),
        seconds: Number(data.get('seconds')),
        ratio: data.get('shape'),
        theme: data.get('theme'),
        format,
        signal: job.signal,
        onFrame: (n) => (status.textContent = 'Encoding ' + n + '%'),
      })
      job.signal.throwIfAborted()
      url = URL.createObjectURL(blob)
      player.src = link.href = url
      player.hidden = link.hidden = false
      link.textContent = 'Download ' + format.toUpperCase()
      link.download = 'openfal-clip.' + format
      status.textContent = 'Ready. Save the clip before you leave this page.'
    } catch (error) {
      status.textContent = job.signal.aborted ? 'Export cancelled.' : error.message
    } finally {
      job = undefined
      fieldset.disabled = false
      cancel.hidden = true
    }
  }
}
