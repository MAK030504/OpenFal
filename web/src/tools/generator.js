import { readyName } from '../model-choice'
import { html, render, nothing } from 'lit-html'
import { falOperations, falSchema } from '../models/fal.js'
import { resultActions, validateUpload } from '../models/attachments.js'
import { comparisonEngine, choicesFor, isPaid } from '../sandbox/engine.js'
import { endpointFor, samples, quickDefaults } from './generator-catalog.js'
import { mountWan } from './wan-panel.js'
import { mountVideo } from './video.js'
import { mountClip } from './film-editor.js'
import { imageHeader, imageGuide, gallery, initGallery } from './generator-guide.js'
import './generator-layout.css'
import { storyPreview } from './generator-tour.js'
import { videoGuide } from './generator-video.js'
import { readReference as read } from './image-reference.js'
export function generator(root, tool, runner, openModel, signal, tools) {
  const { video, name, slug } = tool
  const schema = falSchema(),
    ops = falOperations(runner)
  // This screen has separate controls for stopping updates and cancelling a job.
  const engine = comparisonEngine({ runner, schema, operations: ops, cancelSubmitted: false })
  const aspects = video ? ['16:9', '9:16', '1:1'] : ['1:1', '4:3', '3:4']
  let startWan,
    explicit = false,
    inputFile,
    source,
    reading = 0,
    loading = false,
    working = false,
    requestId,
    stop = false
  const endpoint = () => endpointFor(tool, source)
  const $ = (selector) => root.querySelector(selector)
  const promptExamples = html`<div class="fg-examples">
    ${tool.examples.map(
      (example, i) =>
        html`<button
          type="button"
          @click=${() => {
            if (working) return
            prompt.value = samples[example]
            prompt.dispatchEvent(new Event('input', { bubbles: true }))
            prompt.dispatchEvent(new Event('change', { bubbles: true }))
            prompt.focus()
            notice('')
          }}
        >
          ${video ? ['A paper boat drifting through sunlight', 'Blue dye suspended in clear water', 'Clouds racing over a quiet orchard'][i] : example}
        </button>`,
    )}
  </div>`
  const upload = html`<div class="fg-attachment">
    <label tabindex="0"
      ><input type="file" hidden accept="image/png,image/jpeg,image/webp" aria-label="Reference image" /><b
        >+</b
      ><span>Attach a sample photo</span></label
    ><button type="button" hidden>Remove image</button>
  </div>`
  const colab = html`<a
    href="#colab"
    @click=${(e) => {
      if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey)
        document.getElementById('colab').job = {
          prompt: prompt.value,
          kind: video ? 'video' : 'image',
          start: video && !!source,
        }
    }}
    >Prepare Colab notebook ↗</a
  >`
  const variants = tool.slug === 'ai-image-generator'
  function usePrompt(text) {
    if (working || signal.aborted) return false
    prompt.value = text
    prompt.dispatchEvent(new Event('input', { bubbles: true }))
    prompt.dispatchEvent(new Event('change', { bubbles: true }))
    prompt.focus({ preventScroll: true })
    prompt.scrollIntoView({ block: 'center' })
    notice(
      video
        ? 'Prompt ready. Review the model and cost before generating.'
        : 'Prompt ready. Review the engine and picture shape before generating.',
    )
  }
  document.title = tool.title + ' · OpenFal'
  render(
    html`<div class="fg ${video ? 'fg-video' : 'fg-photo'}" data-generator=${slug}>
      ${
        video
          ? html`<div class="fg-heading">
              <h1>${name} <em>video generator</em></h1>
              <p>${tool.description} ${tool.seconds}s at ${tool.resolution}. Paid runs need your key.</p>
            </div>`
          : imageHeader(tool)
      }
      <div class="fg-desk">
        <form class="fg-compose">
          <fieldset>
            ${video ? nothing : html`<div class="fg-model">Model<a href=${'#detail/' + encodeURIComponent(tool.endpoint)}>${name} ↗</a></div>`}
            <div class="fg-input">
              ${video && tool.needsImage ? upload : nothing}
              <label
                >${video ? nothing : 'Prompt'}<textarea
                  name="prompt"
                  maxlength="2000"
                  required
                  aria-label=${video ? 'Video prompt' : 'Image prompt'}
                  placeholder=${video ? 'Describe the shot, motion, camera and mood' : 'What should appear in the frame? Add a few details about light and color.'}
                ></textarea>
              </label>
            </div>
            ${video ? nothing : promptExamples}
            ${
              !video
                ? html`<div class="fg-ref">Reference image <small>Optional</small></div>
                    ${upload}`
                : nothing
            }
            <div class="fg-row">
              ${video ? nothing : html`<strong>Aspect ratio</strong>`}
              <div class="fg-ratios">
                ${aspects.map((r, i) => html`<label><input type="radio" name="ratio" value=${r} ?checked=${!i} />${video ? html`<i style=${'aspect-ratio:' + r.replace(':', '/')}></i>` : ['Square', 'Wide', 'Tall'][i]}<span>${r}</span></label>`)}
              </div>
              <button class="fg-generate" type="submit">Generate ${video ? 'video' : 'image'}</button>
            </div>
            ${video ? promptExamples : nothing}
            <div class="fg-engine">
              <label class="fg-target"
                >Run with<select name="engine" aria-label="Generation engine">
                  <option value="fal">fal · ${name} · paid</option>
                  ${
                    !video
                      ? html`<option value="comfyui">My ComfyUI checkpoint</option>
                          <option value="browser">Browser · procedural landscape</option>
                          <option value="replicate">Replicate · FLUX.1 Schnell · paid</option>
                          <option value="imagineart">ImagineArt 1.5 · paid</option>`
                      : html`<option value="wan">This computer · Wan 2.1</option>`
                  }
                </select></label
              >
              <button type="button" data-estimate>Estimate cost</button>
            </div>
            <label class="fg-checkpoint" hidden>Installed checkpoint<select name="model"></select></label>
            ${
              video && !tool.needsImage
                ? html`<details>
                    <summary>Optional first frame</summary>
                    ${upload}
                  </details>`
                : nothing
            }
            <div class="fg-options">
              <button type="button" data-advanced>Review in Playground</button>${colab}
            </div>
          </fieldset>
          <p role="status" aria-live="polite"></p>
          <div class="fg-job" hidden>
            <code></code><a href="#jobs">Open Queue</a><button type="button">Stop tracking</button>
            <button data-cancel-request type="button" hidden>Cancel request</button>
          </div>
        </form>
        ${variants ? gallery() : nothing}
        <div class="fg-output" ?hidden=${variants}>
          ${
            video
              ? storyPreview()
              : html`<div>
                  <b aria-hidden="true"></b><strong>Start with an idea.</strong>
                  <p>Describe a scene or start with a picture. Your result will appear here.</p>
                </div>`
          }
        </div>
      </div>
      ${video ? videoGuide(tool, tools, usePrompt) : imageGuide(tool, tools, usePrompt)}
    </div>`,
    root,
  )
  const form = $('.fg-compose'),
    prompt = form.elements.prompt,
    provider = form.elements.engine,
    checkpoint = form.elements.model,
    file = $('.fg-attachment input'),
    attach = $('.fg-attachment label'),
    remove = $('.fg-attachment button'),
    status = $('[role=status]'),
    job = $('.fg-job')
  const notice = (s) => (status.textContent = s)
  let disposeGallery
  if (!video) {
    const settings = document.createElement('fieldset')
    settings.className = 'fg-settings'
    form.append(settings)
    settings.append($('.fg-engine'), $('.fg-checkpoint'), $('.fg-options'))
    form.querySelector('fieldset').append(status)
    if (variants) disposeGallery = initGallery(root, signal, usePrompt)
  }
  function refresh() {
    if (!explicit && !working && runner.status?.comfy) {
      if (video) provider.value = 'wan'
      else if (readyName(runner.status) && !source) provider.value = 'comfyui'
    }
    if (video && tool.needsImage) $('.fg-ratios').hidden = true
    const selected = checkpoint.value
    const models = runner.status?.models || []
    checkpoint.replaceChildren(
      ...(models.length ? models.map((v) => new Option(v, v)) : [new Option('Connect a model', '')]),
    )
    if (models.includes(selected)) checkpoint.value = selected
    else if (readyName(runner.status)) checkpoint.value = readyName(runner.status)
    else if (models.length)
      checkpoint.insertBefore(new Option('Choose a model', '', true, true), checkpoint.firstChild)
    $('.fg-checkpoint').hidden = provider.value !== 'comfyui'
    $('[data-estimate]').hidden = $('[data-advanced]').hidden = provider.value !== 'fal'
    if ($('.fg-model a')) $('.fg-model a').href = '#detail/' + encodeURIComponent(endpoint())
    $('.fg-doc').href = '#detail/' + encodeURIComponent(endpoint()) + '/api'
    if (provider.value === 'wan') return notice('Wan 2.1 · Local video · 3–5 seconds')
    if (!working)
      notice(
        provider.value === 'browser'
          ? 'Procedural preview. No AI or uploads.'
          : provider.value === 'comfyui'
            ? 'Uses your own installed checkpoint.'
            : 'Provider fees apply. Confirm before sending any input.',
      )
  }
  function syncFile() {
    remove.hidden = !inputFile
    attach.querySelector('span').textContent = inputFile?.name || 'Attach a sample photo'
    const graphic = attach.querySelector('b')
    graphic.textContent = source ? '' : '+'
    graphic.style.backgroundImage = source ? 'url("' + source + '")' : ''
    if (video) {
      for (const target of [$('.ft-local-video input[type=file]'), $('.ft-clip [name=photos]')]) {
        if (!target) continue
        // A separately edited film keeps its own pictures when a model reference changes.
        if (target.name === 'photos' && target.files.length && target.files[0] !== linkedPhoto) continue
        if (target.name === 'photos') linkedPhoto = inputFile
        const data = new DataTransfer()
        if (inputFile) data.items.add(inputFile)
        target.files = data.files
        target.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }
    refresh()
  }
  let linkedPhoto
  async function change(next) {
    if (working) return
    const version = ++reading
    source = inputFile = undefined
    file.value = ''
    syncFile()
    loading = !!next
    if (!next) return
    notice('Reading reference…')
    try {
      const data = await read(next)
      if (version !== reading || signal.aborted) return
      source = data
      inputFile = next
      syncFile()
    } catch (e) {
      if (version === reading) notice(e.message)
    } finally {
      if (version === reading) loading = false
    }
  }
  file.onchange = () => change(file.files[0])
  attach.onkeydown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      file.click()
    }
  }
  attach.ondragover = (e) => e.preventDefault()
  attach.ondrop = (e) => {
    e.preventDefault()
    change(e.dataTransfer.files[0])
  }
  remove.onclick = () => change()
  provider.onchange = () => {
    explicit = true
    refresh()
  }
  form.oninput = () => {
    if (!working) notice('')
  }
  document.querySelector('body > dialog')?.addEventListener('close', refresh, { signal })
  if (video) {
    const samples = $('.fg-examples')
    form.querySelector('fieldset').after(samples)
    const viewers = Array.from(root.querySelectorAll('.fv-pair video'))
    signal.addEventListener(
      'abort',
      () => {
        for (const player of viewers) {
          player.pause()
          if (player.src.startsWith('blob:')) URL.revokeObjectURL(player.src)
        }
      },
      { once: true },
    )
    mountClip(root, signal)
    mountVideo(root, runner, signal)
    startWan = mountWan(root, runner, signal, () => source)
    const extra = document.createElement('details')
    extra.className = 'fg-more'
    const heading = document.createElement('summary')
    heading.textContent = 'Model options and cost estimate'
    extra.append(heading)
    const bar = $('.fg-engine')
    bar.before(extra)
    extra.append(bar)
    const ref = form.querySelector('fieldset > details:not(.fg-more)')
    if (ref) extra.append(ref)
    extra.append($('.fg-options'))
    form.querySelector('fieldset').after(extra)
    const extraField = document.createElement('fieldset')
    extra.append(extraField)
    for (const child of Array.from(extra.children))
      if (child !== heading && child !== extraField) extraField.append(child)
  }
  refresh()
  const trackButton = job.querySelector('button')
  const cancelButton = job.querySelector('[data-cancel-request]')
  function stopTracking() {
    stop = true
    trackButton.hidden = cancelButton.hidden = true
  }
  trackButton.onclick = () => {
    stopTracking()
    notice('Tracking stopped. Your provider can still finish this job.')
  }
  cancelButton.onclick = async () => {
    if (!requestId || stop || !confirm('Ask fal to cancel this request? A job already running may still finish and incur charges.')) return
    const id = requestId
    stopTracking()
    notice('Requesting cancellation…')
    try {
      await ops.cancel(itemEndpoint, id)
      if (requestId === id) notice('Cancellation requested. Check Queue for the final status.')
    } catch {
      if (requestId === id) notice('The cancellation could not be confirmed. Check Queue before retrying.')
    }
  }
  let itemEndpoint
  async function run(action) {
    if (working) return
    if (loading) return notice('Please wait for the picture to load.')
    const text = prompt.value.trim(),
      mode = (source ? 'image' : 'text') + '-to-' + (video ? 'video' : 'image'),
      dest = provider.value
    if (!text) return notice('Enter a prompt first.')
    if (!source && tool.needsImage) return notice('Choose a starting image before you run this model.')
    if (dest === 'wan') {
      $('.ft-wan').scrollIntoView({ block: 'center' })
      return startWan({ image: source, ratio: form.elements.ratio.value })
    }
    if (source && !['fal', 'comfyui'].includes(dest))
      return notice('This engine only accepts text. Remove the reference or switch engines.')
    if (action !== 'advanced' && dest !== 'browser' && !runner.status?.providers?.includes(dest)) {
      runner.open()
      return
    }
    const item =
      dest === 'fal'
        ? { id: endpoint(), provider: 'fal', category: mode }
        : choicesFor(mode, runner.status, []).find(
            (i) => i.provider === dest && (dest !== 'comfyui' || i.model === checkpoint.value),
          )
    if (!item) return notice('Select an installed model first.')
    const data = {
      mode,
      prompt: text,
      images: source ? [source] : [],
      ratio: form.elements.ratio.value,
      seed: crypto.getRandomValues(new Uint32Array(1))[0] >>> 1,
    }
    working = true
    stop = false
    requestId = undefined
    form.querySelectorAll('fieldset').forEach((f) => (f.disabled = true))
    notice('Preparing inputs…')
    try {
      let definition
      const service =
        dest === 'fal'
          ? comparisonEngine({
              runner,
              operations: ops,
              cancelSubmitted: false,
              schema: { load: async (id) => (definition = await schema.load(id)) },
            })
          : engine
      const config = await service.prepare(item, data)
      if (signal.aborted) return
      if (definition) Object.assign(config.input, quickDefaults(tool, definition.input, data.ratio))
      validateUpload(form, config.input)
      if (action === 'advanced') return openModel(item.id, config.input)
      const warnings = config.warnings.join(' · ')
      if (
        isPaid(item) &&
        !confirm(
          (action === 'quote' ? 'Send inputs for a quote to ' : 'Send inputs for paid generation to ') +
            dest +
            ' · ' +
            item.id +
            '? ' +
            (source ? 'Includes your photo. ' : '') +
            warnings,
        )
      )
        return notice('Cancelled before sending inputs.')
      if (action === 'quote') {
        const n = await service.estimate(config)
        return notice(n === null ? 'No complete quote available.' : 'Estimated cost · $' + n.toFixed(6))
      }
      if (
        dest === 'comfyui' &&
        source &&
        !confirm('Send this picture to your local ComfyUI? The file can remain in its input folder.')
      )
        return notice('Cancelled.')
      job.hidden = true
      requestId = undefined
      notice('Generating…')
      const url = await service.execute(
        config,
        (update) => {
          if (signal.aborted || stop) return
          if (update.requestId) {
            itemEndpoint = item.id
            requestId = update.requestId
            job.hidden = false
            job.querySelector('code').textContent = requestId
            trackButton.hidden = cancelButton.hidden = false
          }
          notice(update.state)
        },
        () => signal.aborted || stop,
      )
      if (signal.aborted || stop) return
      const media = document.createElement(video ? 'video' : 'img')
      if (video) {
        media.controls = true
        media.playsInline = true
      } else media.alt = 'Generated result'
      media.src = url
      const current = $('.fg-output')
      disposeGallery?.()
      current.hidden = false
      current.replaceChildren(media, resultActions(url, video ? 'video' : 'img'))
      notice('Ready. ' + warnings)
    } catch (e) {
      if (!stop) notice(e.message + (requestId ? ' Check the request in Queue before trying again.' : ''))
    } finally {
      working = false
      form.querySelectorAll('fieldset').forEach((f) => (f.disabled = false))
      trackButton.hidden = cancelButton.hidden = true
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault()
    run('generate')
  }
  $('[data-advanced]').onclick = () => run('advanced')
  $('[data-estimate]').onclick = () => run('quote')
}
