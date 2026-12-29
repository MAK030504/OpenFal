import { html, render, nothing } from 'lit-html'
import { runWan, wanRequest } from './wan.js'
import { resultActions } from '../models/attachments.js'

export function mountWan(root, runner, signal) {
  const target = root.querySelector('.ft-wan')
  const prompt = root.querySelector('[name=prompt]')
  let checking = false,
    busy = false,
    stopped = false,
    status = '',
    pictureMode,
    percent,
    id,
    output
  const draw = () =>
    render(
      html`
        <strong>Make a video on this computer</strong>
        <p>Use the prompt above with Wan 2.1. Your files stay on this computer. No API key needed.</p>
        <form
          @submit=${(e) => {
            e.preventDefault()
            start()
          }}
        >
          <fieldset ?disabled=${busy || !!id || checking}>
            <label
              >Shape<select name="shape">
                <option>16:9</option>
                <option>9:16</option>
                <option>1:1</option>
              </select></label
            >
            <label
              >Length<select name="seconds">
                ${[3, 4, 5].map((n) => html`<option value=${n}>${n}s</option>`)}
              </select></label
            >
            <label
              >${pictureMode === 'first-frame' ? 'First frame (optional)' : 'Optional picture'}<input
                name="picture" type="file" accept="image/png,image/jpeg,image/webp"
              /></label>
            ${pictureMode === 'none' ? html`<small>Text only. Update ComfyUI to use a starting picture.</small>` : nothing}
            <button type="button" @click=${check}>Check this computer</button>
            <button type="submit" class="black">Make video</button>
          </fieldset>
        </form>
        <div role="status">${status}</div>
        ${percent != null ? html`<progress aria-label="Video model download" value=${percent} max="100"></progress>` : nothing}
        ${
          busy
            ? html`<button
                type="button"
                ?disabled=${stopped}
                @click=${() => {
                  stopped = true
                  status = id ? 'Stopping this clip…' : 'Stopping…'
                  draw()
                }}
              >
                Stop
              </button>`
            : id
              ? html`<button @click=${() => start()}>Resume clip</button>
                  <button @click=${() => start({}, true)}>Cancel clip</button>`
              : nothing
        }
        ${output ? html`<video controls playsinline src=${output}></video>${resultActions(output, 'video')}` : nothing}
      `,
      target,
    )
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
      if (!signal?.aborted) draw()
    }
  }
  async function start(options = {}, cancel = false) {
    if (busy || checking) return
    const settings = new FormData(target.querySelector('form'))
    const text = prompt.value.trim()
    if (!id && !text) {
      prompt.focus()
      status = 'Describe the scene above first.'
      draw()
      return
    }
    if (!runner.status?.comfy) {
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
      const photo = target.querySelector('[name=picture]').files?.[0]
      if (!id && pictureMode === 'none' && (photo || options.image))
        throw Error('Check this computer again after updating ComfyUI, or remove the picture.')
      let image = options.image
      if (!id && !image && photo?.size) {
        if (photo.size > 4194304) throw Error('Choose a picture up to 4 MiB.')
        image = await new Promise((ok, fail) => {
          const reader = new FileReader()
          reader.onload = () => ok(reader.result)
          reader.onerror = () => fail(Error('Choose the picture again.'))
          reader.readAsDataURL(photo)
        })
      }
      if (
        !id &&
        image &&
        !confirm('Use this reference on your computer? A copy stays in the local input folder.')
      ) {
        status = 'Picture kept in the browser.'
        return
      }
      const result = await runWan(
        runner,
        {
          prompt: text,
          images: image ? [image] : [],
          ratio: options.ratio || settings.get('shape'),
          seconds: Number(settings.get('seconds')),
          seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1,
        },
        {
          progress: (message, value) => {
            status = message
            percent = value
            draw()
          },
          allowInstall: ({ gb }) =>
            confirm(
              'Download Wan 2.1 (' + gb + ' GB, Apache 2.0) and make this clip? This is a one-time download.',
            ),
          stopped: () => stopped || signal?.aborted,
          resume: id,
          onId: (value) => {
            id = value
            draw()
          },
        },
      )
      if (result) output = result
      status = result
        ? 'Your clip is ready.'
        : percent != null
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
