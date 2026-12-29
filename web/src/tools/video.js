import { html, render, nothing } from 'lit-html'
const read = (file) =>
  new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024 || !/^image\/(png|jpeg|webp)$/.test(file.type))
      return reject(Error('Choose PNG, JPEG or WebP frames up to 4 MiB each.'))
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(Error('Could not read the frame.'))
    reader.readAsDataURL(file)
  })

export function mountVideo(root, runner) {
  const host = root.querySelector('.ft-local-video')
  const prompt = root.querySelector('[name=prompt]')
  let report,
    message = '',
    busy = false,
    id,
    video,
    tracking = false,
    revision = 0
  const settings = () => new FormData(host.querySelector('form'))
  const frames = () => Array.from(host.querySelectorAll('input[type=file]'), (el) => el.files[0])
  function stop() {
    revision++
    tracking = false
    message = 'Tracking stopped. The render may continue in ComfyUI.'
    draw()
  }
  const track = async () => {
    if (tracking || !id) return
    tracking = true
    draw()
    const job = id,
      session = ++revision
    try {
      for (let i = 0; i < 900 && host.isConnected && tracking && revision === session; i++) {
        const result = await runner.localVideo({ action: 'status', id: job })
        if (session !== revision || !tracking || !host.isConnected) return
        if (result.state === 'completed') {
          video = result.video
          message = 'Ready. Your MP4 is also in ComfyUI output.'
          return
        }
        message = 'Rendering in ComfyUI…'
        draw()
        await new Promise((r) => setTimeout(r, 2000))
      }
      if (tracking && session === revision) message = 'Check the ComfyUI queue before submitting again.'
    } catch (e) {
      if (session === revision) message = e.message
    } finally {
      if (session === revision) {
        tracking = false
        draw()
      }
    }
  }
  const submit = async (run) => {
    if (busy || tracking) return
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
    report = undefined
    busy = true
    message = 'Checking local nodes and model files…'
    draw()
    try {
      report = await runner.localVideo({ action: 'inspect', count: chosen.length })
      message = report.ready
        ? 'All required ComfyUI nodes and files were found.'
        : 'Install the missing items listed below. Nothing was uploaded.'
      if (!run || !report.ready || !host.isConnected) return
      if (
        !confirm(
          'Send this prompt and ' +
            chosen.length +
            ' frames to your local ComfyUI? Files can remain in ComfyUI storage.',
        )
      )
        return
      const images = await Promise.all(chosen.map(read))
      if (!host.isConnected) return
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
      id = result.id
      video = undefined
      message = 'Job submitted.'
      void track()
    } catch (e) {
      message = e.message
    } finally {
      busy = false
      draw()
    }
  }
  function draw() {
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
            <label>Start frame<input type="file" accept="image/jpeg,image/png,image/webp" /></label>
            <label>End frame<input type="file" accept="image/jpeg,image/png,image/webp" /></label>
            <button
              type="button"
              @click=${() => {
                host.querySelector('form').reset()
                report = undefined
                message = ''
                draw()
              }}
            >
              Reset
            </button>
            <button type="button" @click=${() => submit(false)}>Check ComfyUI files</button>
            <button class="black">Generate locally</button>
          </fieldset>
        </form>
        <p>
          Review
          <a href="https://huggingface.co/Lightricks/LTX-2.5" rel="noreferrer" target="_blank"
            ><u>LTX model terms ↗</u></a
          >. The four weights total about 38.7 GB. Check reads the node inventory only. No automatic downloads.
        </p>
        <p role="status">${message}</p>
        ${
          report
            ? html`<ul>
                ${report.nodes.map((x) => html`<li>Missing node · ${x}</li>`)}
                ${report.files.map((f) => html`<li>${f.installed ? 'Found' : 'Missing'} · models/${f.folder}/${f.file}</li>`)}
              </ul>`
            : nothing
        }
        ${id ? html`<p>Job · ${id}</p>` : nothing}
        ${tracking ? html`<button @click=${stop}>Stop tracking</button>` : id && !video ? html`<button ?disabled=${busy} @click=${track}>Resume tracking</button>` : nothing}
        ${video ? html`<video controls src=${video}></video><a class="button" href=${video} download="openfal-ltx.mp4">Download MP4</a>` : nothing}
      </details>`,
      host,
    )
  }
  draw()
}
