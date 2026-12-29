import { mediaSession } from './edit-session.js'
import { html, render, nothing } from 'lit-html'
import { readReference } from './image-reference.js'

async function read(file) {
  if (file.size > 4 * 1024 * 1024) throw Error('Choose PNG, JPEG or WebP frames up to 4 MiB each.')
  return readReference(file).catch(() => {
    throw Error('Choose a readable PNG, JPEG or WebP up to 24 megapixels.')
  })
}

export function mountVideo(root, runner, signal) {
  const host = root.querySelector('.ft-local-video')
  const prompt = root.querySelector('[name=prompt]')
  const storageKey = 'openfal.local-video.' + location.hash
  const legacyKey = 'openfal.ltx.request'
  let storageWarning = ''
  let report,
    message = '',
    busy = false,
    id,
    video,
    tracking = false,
    revision = 0
  try {
    id = sessionStorage.getItem(storageKey)
    if (!id && (id = sessionStorage.getItem(legacyKey))) {
      sessionStorage.setItem(storageKey, id)
      sessionStorage.removeItem(legacyKey)
    }
    if (id) message = 'You have a previous request. Resume tracking to check the result.'
  } catch {
    storageWarning = 'Keep this tab open. This browser cannot remember the request after a refresh.'
  }
  // Remember only the runner-owned job number. Frames and prompts stay out of storage.
  function remember(next) {
    const previous = id
    id = next
    try {
      if (next) sessionStorage.setItem(storageKey, next)
      else if (sessionStorage.getItem(storageKey) === previous) sessionStorage.removeItem(storageKey)
    } catch {
      storageWarning = 'Keep this tab open. Browser storage is unavailable.'
    }
  }
  signal?.addEventListener('abort', () => {
    revision++
    tracking = false
  }, { once: true })
  const settings = () => new FormData(host.querySelector('form'))
  const frames = () => Array.from(host.querySelectorAll('input[type=file]'), (el) => el.files[0])
  function stop() {
    revision++
    tracking = false
    message = 'Tracking stopped. The render may continue in ComfyUI.'
    draw()
  }
  async function cancel() {
    if (!id || busy || signal.aborted) return
    if (!runner?.status?.comfy) return runner?.open()
    revision++
    tracking = false
    busy = true
    message = 'Stopping this video…'
    draw()
    try {
      const result = await runner.localVideo({ action: 'cancel', id })
      if (result.state === 'cancelled') {
        message = 'Cancellation sent to your computer.'
        remember()
      } else message = 'The job may have finished. Resume tracking to check the result.'
    } catch (error) {
      message = error.message
      if (/Unknown local video/.test(message)) remember()
    } finally {
      busy = false
      draw()
    }
  }
  const track = async () => {
    if (tracking || !id || signal?.aborted) return
    if (!runner?.status?.comfy) return runner?.open()
    tracking = true
    draw()
    const job = id,
      session = ++revision
    try {
      for (let i = 0; i < 900 && host.isConnected && tracking && revision === session; i++) {
        const result = await runner.localVideo({ action: 'status', id: job })
        if (session !== revision || !tracking || !host.isConnected) return
        if (result.state === 'completed') {
          if (!/^data:video\/mp4;base64,[A-Za-z0-9+/]+=*$/.test(result.video))
            throw Error('This video could not be read. Check the saved file on your computer.')
          video = result.video
          message = 'Ready. Your MP4 is also in ComfyUI output.'
          remember()
          history.capture()
          return
        }
        if (result.state !== 'pending')
          throw Error(result.reason || 'Check the local queue before submitting another request.')
        message = 'Waiting for the video in ComfyUI…'
        draw()
        await new Promise((r) => setTimeout(r, 2000))
      }
      if (tracking && session === revision) message = 'Check the ComfyUI queue before submitting again.'
    } catch (e) {
      if (session === revision) {
        message = e.message
        if (/Unknown local video|generation failed|No MP4/.test(message)) remember()
      }
    } finally {
      if (session === revision) {
        tracking = false
        draw()
      }
    }
  }
  const submit = async (run) => {
    if (busy || tracking || (run && id)) return
    if (!runner?.status?.comfy) {
      runner?.open()
      message = 'Connect to the OpenFal runner with ComfyUI enabled.'
      draw()
      return
    }
    const [a, b] = frames(),
      text = prompt.value.trim(),
      data = settings()
    if (b && !a) {
      message = 'Select a starting frame before the end frame.'
      draw()
      return
    }
    if (run && (!text || text.length > 2000 || !host.querySelector('form').reportValidity())) {
      message = 'Check the seed and enter a prompt up to 2,000 characters above.'
      draw()
      return
    }
    const chosen = [a, b].filter(Boolean)
    history.capture()
    report = undefined
    busy = true
    message = 'Checking local nodes and model files…'
    draw()
    try {
      report = await runner.localVideo({ action: 'inspect', count: chosen.length })
      message = report.ready
        ? 'All required ComfyUI nodes and files were found.'
        : 'Install the missing items listed below. Nothing was uploaded.'
      if (!run || !report.ready || !host.isConnected || signal?.aborted) return
      if (
        !confirm(
          'Send this prompt and ' +
            chosen.length +
            ' frames to your local ComfyUI? Files can remain in ComfyUI storage.',
        )
      )
        return
      const images = await Promise.all(chosen.map(read))
      if (!host.isConnected || signal?.aborted) return
      message = 'Sending job to ComfyUI…'
      draw()
      const result = await runner.localVideo({
        action: 'submit',
        prompt: text,
        ratio: data.get('ratio'),
        seconds: Number(data.get('duration')),
        seed: Number(data.get('seed')),
        images,
      })
      if (!result.id) throw Error('Check the queue before trying again. No job number was returned.')
      video = undefined
      message = 'Job submitted.'
      remember(result.id)
      void track()
    } catch (e) {
      message = e.message
    } finally {
      busy = false
      draw()
    }
  }
  function draw() {
    if (signal?.aborted) return
    render(
      html`<details>
        <summary>Advanced · LTX 2.5 · Manual setup and model terms</summary>
        <p>
          Use the prompt above with local ComfyUI. Add a first frame, or both a first and last frame. PNG,
          JPEG and WebP up to 4 MiB each.
        </p>
        <form
          @change=${(e) => {
            if (e.target.type === 'file') {
              report = undefined
              message = ''
              draw()
            }
          }}
          @submit=${(e) => {
            e.preventDefault()
            submit(true)
          }}
        >
          <fieldset ?disabled=${busy || tracking}>
            <label
              >Aspect ratio<select name="ratio">
                ${['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'].map((v) => html`<option>${v}</option>`)}
              </select></label
            >
            <label
              >Duration<select name="duration">
                ${[3, 4, 5, 6, 8, 10].map((s) => html`<option value=${s} ?selected=${s === 5}>${s}s</option>`)}
              </select></label
            >
            <label
              >Seed<input type="number" required min="0" max="2147483647" value="42" name="seed"
            /></label>
            <label>Start frame<input type="file" name="start" accept="image/jpeg,image/png,image/webp" /></label>
            <label>End frame<input type="file" name="end" accept="image/jpeg,image/png,image/webp" /></label>
            <button
              type="button"
              @click=${() => {
                host.querySelector('form').reset()
                report = undefined
                invalidate()
                message = ''
                history.capture()
                draw()
              }}
            >
              Reset
            </button>
            <button type="button" @click=${() => submit(false)}>Check ComfyUI files</button>
            <button ?disabled=${!!id} class="black">Generate locally</button>
          </fieldset>
        </form>
        <p>
          Review
          <a href="https://huggingface.co/Lightricks/LTX-2.5" rel="noreferrer" target="_blank"
            ><u>LTX model terms ↗</u></a
          >. The four weights total about 38.7 GB. Check reads the node inventory only. No automatic downloads.
        </p>
        <p role="status">${message}</p>
        ${storageWarning ? html`<p>${storageWarning}</p>` : nothing}
        ${
          report
            ? html`<ul>
                ${report.nodes.map((x) => html`<li>Missing node · ${x}</li>`)}
                ${report.files.map((f) => html`<li>${f.installed ? 'Found' : 'Missing'} · models/${f.folder}/${f.file}</li>`)}
              </ul>`
            : nothing
        }
        ${id ? html`<p>Job · ${id}</p>` : nothing}
        ${tracking ? html`<button @click=${stop}>Stop tracking</button>` : id ? html`<button ?disabled=${busy} @click=${track}>Resume tracking</button>` : nothing}
        ${id ? html`<button ?disabled=${busy} @click=${cancel}>Cancel render</button>
          ${!tracking ? html`<button ?disabled=${busy} @click=${() => {
            if (!confirm('Forget this request? The job can still finish in ComfyUI.')) return
            message = 'Request forgotten. Check ComfyUI before starting another video.'
            remember()
            draw()
          }}>Forget request</button>` : nothing}` : nothing}
        ${video ? html`<video controls playsinline src=${video}
          @error=${() => {
            message = 'This browser cannot play the clip. Download the MP4 and try another player.'
            draw()
          }}></video><a class="button" href=${video} download="openfal-ltx.mp4">Download MP4</a>` : nothing}
      </details>`,
      host,
    )
  }
  draw()
  const invalidate = () => {
    if (!video || busy || tracking) return
    video = undefined
    message = 'The settings changed. Generate a new clip or undo the change.'
    draw()
  }
  host.querySelector('form').addEventListener('change', invalidate)
  prompt.addEventListener('input', invalidate, { signal })
  prompt.addEventListener('film-restore', invalidate, { signal })
  const history = mediaSession({
    host, prompt, signal, panel: 'ltx',
    busy: () => busy || tracking || !!id,
    notice: (text) => { message = text; draw() },
    read: () => ({ video }),
    restore: (state) => {
      report = undefined
      video = state.video
      message = video ? 'Saved clip ready.' : 'Review the settings before generating.'
      draw()
    },
  })
}
