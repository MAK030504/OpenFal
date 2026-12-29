import { html, render, nothing } from 'lit-html'
import { runWan, wanRequest } from './wan.js'
import { readReference } from './image-reference.js'
import { resultActions } from '../models/attachments.js'
import { openModel } from '../gallery.js'

// Only a launcher's opaque job handle is kept in the current tab. Never persist
// the source photo, prompt, provider key or pairing token in session storage.
const pendingKey = 'openfal:wan:pending'
function pendingClip() {
  try {
    return sessionStorage.getItem(pendingKey) || undefined
  } catch {
    return undefined
  }
}

export function mountWan(root, runner, signal, reference = () => undefined) {
  const target = root.querySelector('.ft-wan')
  const prompt = root.querySelector('[name=prompt]')
  const product = root.querySelector('.fm-reference input[type=file]')
  let checking = false,
    busy = false,
    stopped = false,
    pictureMode,
    percent,
    id = pendingClip(),
    status = id ? 'A clip was started in this tab. Resume to check it without starting another.' : '',
    photoName = '',
    output,
    controls,
    preview,
    canRecover = true
  function remember(value) {
    id = value
    try {
      if (id) sessionStorage.setItem(pendingKey, id)
      else sessionStorage.removeItem(pendingKey)
    } catch {
      canRecover = false
    }
  }
  function forget() {
    if (!confirm('Remove this clip from the tab? It may still finish in the local app.')) return
    remember()
    status = 'Clip removed from this tab. Check the local queue for any work still running.'
    draw()
  }
  function example() {
    if (prompt.value.trim() && !confirm('Replace the description above with an example?')) return
    prompt.value = 'Follow a red canoe gliding past a pine forest. Small ripples spread across the lake.'
    prompt.dispatchEvent(new Event('input', { bubbles: true }))
    prompt.dispatchEvent(new Event('change', { bubbles: true }))
    prompt.focus()
  }
  function draw() {
    if (signal?.aborted) return
    render(
      html`
        <strong>Make a video on this computer</strong>
        <p>Turn the description above into a silent MP4 with Wan 2.1. You need the local app and a one-time
          model download. Your files stay on this computer.</p>
        <form novalidate
          @submit=${(e) => {
            e.preventDefault()
            start()
          }}
        >
          <fieldset ?disabled=${busy || !!id || checking}>
            <button type="button" @click=${example}>Use an example prompt</button>
            <label>Shape
              <select name="shape">
                <option>16:9</option>
                <option>9:16</option>
                <option>1:1</option>
              </select>
            </label>
            <label>Length
              <select name="seconds">
                ${[3, 4, 5].map((n) => html`<option value=${n}>${n}s</option>`)}
              </select>
            </label>
            <label>${pictureMode === 'first-frame' ? 'First frame (optional)' : 'Optional picture'}
              <input name="picture" type="file" accept="image/png,image/jpeg,image/webp"
                @change=${(e) => {
                  photoName = e.target.files[0]?.name || ''
                  draw()
                }}
              />
            </label>
            ${photoName ? html`<button type="button" @click=${() => {
              target.querySelector('[name=picture]').value = ''
              photoName = ''
              draw()
            }}>Remove picture</button>` : nothing}
            ${!photoName && product?.files.length
              ? html`<small>Using the product photo above. Remove it above to use text alone.</small>`
              : !photoName && reference()
              ? html`<small>Using the picture above. Remove it above to use text alone.</small>`
              : nothing}
            <small>${pictureMode === 'none'
              ? 'Local video is text only. Update ComfyUI to use a picture.'
              : 'PNG, JPEG or WebP up to 4 MiB. A picture here takes priority over one above.'}</small>
            <details>
              <summary>Advanced</summary>
              <label>Seed (optional)
                <input type="number" name="seed" min="0" max="2147483647" step="1" placeholder="Random" />
              </label>
              <p>Use the same seed and settings to repeat a shot.</p>
            </details>
            <button type="button" @click=${check}>Check this computer</button>
            <button type="submit" class="black">Make video</button>
          </fieldset>
        </form>
        <div role="status">${status}</div>
        ${id && !canRecover ? html`<p>Keep this tab open. This browser cannot restore a clip after reloading.</p>` : nothing}
        ${percent !== undefined ? html`<progress aria-label="Video model download" value=${percent ?? nothing} max="100"></progress>` : nothing}
        ${busy
          ? html`<button type="button" ?disabled=${stopped} @click=${() => {
              stopped = true
              status = id ? 'Stopping this clip…' : 'Stopping…'
              draw()
            }}>Stop</button>`
          : id
            ? html`<button @click=${() => start()}>Resume clip</button>
                <button @click=${() => start({}, true)}>Cancel clip</button>
                <button @click=${forget}>Forget clip</button>`
            : nothing}
        ${output ? html`
          <video controls playsinline preload="metadata" src=${output}
            @loadedmetadata=${({ target: player }) => {
              preview = player.videoWidth + ' × ' + player.videoHeight + ' · ' + player.duration.toFixed(1) + 's · MP4'
              draw()
            }}
            @error=${() => {
              preview = 'This browser could not play the clip. Download the MP4 and try a different player.'
              draw()
            }}
          ></video>
          <small>${preview}</small>
          ${controls}` : nothing}
        <details>
          <summary>Use my fal key instead</summary>
          <p>Review the prompt and any picture in Playground with Wan 2.2. Running it sends them to fal and
            charges your account. Local model files are optional for this route.</p>
          <button type="button" ?disabled=${busy || !!id || checking}
            @click=${() => start({}, false, true)}>Review paid video</button>
          <button type="button" @click=${() => {
            runner.open(true)
            const choices = document.getElementById('chooseProvider')
            if (choices) {
              choices.open = true
              choices.scrollIntoView({ block: 'nearest' })
            }
          }}>Set up a provider key</button>
        </details>
      `,
      target,
    )
  }
  product?.addEventListener('change', draw, { signal })
  root.querySelector('.ft-local-video input[type=file]')?.addEventListener('change', draw, { signal })
  async function check() {
    if (checking || busy || id) return
    if (!runner.status?.comfy) {
      status = 'Open the local app, then choose Check this computer again.'
      draw()
      runner.open()
      return
    }
    status = 'Checking memory, storage and installed models…'
    checking = true
    draw()
    try {
      const info = await wanRequest(runner, 'inspect')
      pictureMode = info.supportsReference === false ? 'none' : info.referenceMode
      const name = info.variant === 'compact' ? 'Wan 2.1 Compact' : 'Wan 2.1'
      status = info.ready
        ? name + ' is ready. Describe your scene and choose Make video.'
        : info.canInstall && info.license === 'Apache-2.0' && Number.isFinite(info.gb)
          ? name + ' fits this computer. Choose Make video to review the ' + info.gb + ' GB download.'
          : info.reason || 'Open the latest local app and try again.'
    } catch (error) {
      status = error.message
    } finally {
      checking = false
      draw()
    }
  }
  async function start(options = {}, cancel = false, hosted = false) {
    if (busy || checking) return
    const form = target.querySelector('form')
    const settings = new FormData(form)
    const text = prompt.value.trim()
    if (!id && (!text || text.length > 2000)) {
      prompt.focus()
      status = !text ? 'Describe the scene above first.' : 'Shorten the description to 2,000 characters.'
      draw()
      return
    }
    if (!id && !form.checkValidity()) {
      form.querySelector('details').open = true
      form.reportValidity()
      return
    }
    if (!hosted && !runner.status?.comfy) {
      status = 'Open the local app to use this computer.'
      draw()
      runner.open()
      return
    }
    busy = true
    stopped = cancel
    status = 'Preparing…'
    draw()
    try {
      const photo = form.elements.picture.files[0] || product?.files[0]
      let image = options.image || reference()
      if (!id && photo) {
        if (!photo.size || photo.size > 4194304) throw Error('Choose a picture up to 4 MiB.')
        image = await readReference(photo).catch(() => {
          throw Error('Choose a readable PNG, JPEG or WebP picture up to 24 megapixels.')
        })
      }
      if (signal?.aborted || (stopped && !id)) {
        status = 'Clip stopped.'
        return
      }
      const ratio = options.ratio || settings.get('shape')
      const seconds = Number(settings.get('seconds'))
      const seed = settings.get('seed') ? Number(settings.get('seed')) : crypto.getRandomValues(new Uint32Array(1))[0] >>> 1
      if (hosted) {
        openModel(image ? 'fal-ai/wan/v2.2-5b/image-to-video' : 'fal-ai/wan/v2.2-a14b/text-to-video', {
          prompt: text, aspect_ratio: ratio, seed, num_frames: seconds * 16 + 1, frames_per_second: 16,
          ...(image && { image_url: image }),
        })
        return
      }
      if (!id && image && pictureMode === 'none')
        throw Error('Check this computer again after updating ComfyUI, or remove the picture.')
      if (!id && image && !confirm('Use this reference on your computer? A copy stays in the local input folder.')) {
        status = 'Picture kept in the browser.'
        return
      }
      const result = await runWan(
        runner,
        { prompt: text, images: image ? [image] : [], ratio, seconds, seed },
        {
          progress: (message, value) => {
            status = message
            percent = value
            draw()
          },
          allowInstall: ({ gb }) =>
            confirm('Download Wan 2.1 (' + gb + ' GB, Apache 2.0) and make this clip? This is a one-time download.'),
          stopped: () => stopped,
          detached: () => signal?.aborted,
          resume: id,
          onId: (value) => {
            remember(value)
            if (value) {
              form.elements.seed.value = String(seed)
              output = controls = undefined
            }
            draw()
          },
        },
      )
      if (result) {
        output = result
        controls = resultActions(result, 'video')
        preview = 'Reading the MP4…'
      }
      status = result
        ? 'Your clip is ready.'
        : percent !== undefined
          ? 'Clip stopped. The download continues on this computer.'
          : 'Clip stopped.'
    } catch (error) {
      status = error.message
    } finally {
      busy = false
      percent = undefined
      draw()
    }
  }
  draw()
  return start
}
