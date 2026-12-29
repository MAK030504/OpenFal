import { settings } from './controls.js'
import { editorHistory } from '../workflows/edits.js'
import { photoTask } from './photos.js'
import { fileData } from '../console/file-data.js'
import { download } from '../console/store.js'
import { readyName } from '../model-choice'
import { html, render, nothing } from 'lit-html'
import { comparisonEngine, choicesFor, isPaid, modes, ratios } from './engine.js'
import { history, restoreEdits } from './history.js'
import { saveAsset, usd, exportJSON } from '../console/store.js'
import './sandbox.css'
const modelName = (item) => (item.provider === 'fal' ? item.id : item.title)
const readImage = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(Error('Image could not be read.'))
    r.readAsDataURL(file)
  })
export function mountSandbox(
  root,
  {
    runner,
    modules,
    samples,
    remember,
    defaults,
    store = history,
    engine = comparisonEngine({ runner, ...modules, cancelSubmitted: true }),
  },
) {
  root.innerHTML = `
  <div class="sb-top"><h1>Sandbox</h1><label>Show Metadata <input id="meta" type="checkbox" checked></label></div>
  <div class="sb-notice"><span>Compare one prompt across models, or pick Color and crop to edit your photo on this device.</span> <a href="#compute">Check GPU</a> <a href="#colab">Google Colab</a> <a href="#spending">Spending controls</a><button aria-label="Dismiss breakdown" type="button">×</button></div>
  <div id="comparison"></div>
  <div class="sb-panel">
  <div class="sb-collapse"><button type="button" aria-expanded="true" aria-label="Toggle composer">⌄</button>
    <div class="sb-project">
      <button type="button" data-undo title="Undo (Ctrl or ⌘ Z)">Undo</button>
      <button type="button" data-redo title="Redo (Ctrl or ⌘ Shift Z)">Redo</button>
      <button type="button" data-save title="Save this draft in this browser (Ctrl or ⌘ S)">Save draft</button>
      <button type="button" data-open hidden>Open draft</button>
      <button type="button" id="sb-options">Model settings</button>
    </div>
  </div>
  <form id="composer">
    <div class="sb-input">
    <textarea required aria-label="Shared prompt" placeholder="Write one prompt for the selected models" rows="2" maxlength="2000"></textarea>
    <div id="sb-images"></div>
    <div class="sb-line"><select aria-label="Task" id="sb-mode"></select>
    <label class="sb-attach" hidden>＋ Images<input hidden multiple type="file" accept="image/jpeg,image/png,image/webp" aria-label="Input images"></label>
    <select id="sb-ratio" aria-label="Aspect ratio"></select></div></div>
    <div class="sb-line sb-picks"><details><summary>Models</summary><div class="sb-menu"><input aria-label="Find model" type="search" placeholder="Search models and providers"><div id="compareModels"></div></div></details>
    <label>Seed<input type="number" aria-label="Seed" min="0" max="2147483644" value="42" required></label>
    </div>
    <div class="sb-line sb-submit"><span id="charges"></span><select aria-label="Runs per model" id="sb-count"><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option><option value="4">4×</option></select><button class="primary">Run　⌘ ↵</button></div>
  </form>
  <div class="sb-feedback"><button type="button" id="sb-price" hidden>Estimate cost</button><button type="button" id="sb-stop" hidden>Stop runs</button><span role="status"></span></div>
  </div>`
  const $ = (s) => root.querySelector(s)
  $('.sb-notice button').onclick = () => ($('.sb-notice').hidden = true)
  const mode = $('#sb-mode'),
    ratio = $('#sb-ratio'),
    count = $('#sb-count'),
    seed = $('[type=number]'),
    prompt = $('textarea'),
    find = $('[type=search]'),
    panel = $('.sb-panel')
  const addOptions = (node, items) => {
    for (const [key, label] of Object.entries(items)) node.add(new Option(label, key))
  }
  addOptions(mode, modes)
  addOptions(ratio, Object.fromEntries(Object.keys(ratios).map((k) => [k, k])))
  const notice = (message) => {
    $('[role=status]').textContent = message
  }
  const sample = {
    prompt: defaults,
    mode: 'text-to-image',
    ratio: '16:9',
    demo: true,
    seed: 42,
    results: samples.map((url, i) => ({
      label: 'Landscape Studio · Sample ' + (i + 1),
      url,
      seed: 42 + i,
      price: 0,
      state: 'Seed ' + (42 + i),
    })),
  }
  let catalog = [],
    endpoints = [],
    adjustments = {},
    selected = new Set(['browser']),
    images = [],
    rounds = [],
    busy = false,
    stopped = false,
    reading = false,
    quote
  const all = () => [
    ...choicesFor(mode.value, runner.status, catalog),
    ...(runner.status && mode.value === 'text-to-image' ? endpoints : []),
  ]
  let lookup = 0
  async function localOptions() {
    const ticket = ++lookup
    if (!runner.status || !runner.control || mode.value !== 'text-to-image') return
    try {
      const { apps } = await runner.control({ action: 'summary' })
      if (ticket !== lookup || !runner.status) return
      endpoints = apps
        .filter((app) => !app.paused)
        .map((app) => ({
          id: 'deployment:' + app.name,
          title: app.name + ' · v' + app.rev,
          provider: 'deployment',
          model: app.name,
          category: 'text-to-image',
        }))
      showChoices()
    } catch {
      if (ticket === lookup) {
        endpoints = []
        showChoices()
        notice('Could not load your local models. Reconnect your computer and reopen the model list.')
      }
    }
  }
  const picks = () => all().filter((x) => selected.has(x.id))
  let revision = 0, saving = false, draft
  const snapshot = () => ({
    prompt: prompt.value, mode: mode.value, ratio: ratio.value, seed: seed.value,
    repeat: Number(count.value), images: [...images], ids: [...selected],
    settings: structuredClone(adjustments), metadata: $('#meta').checked,
  })
  const edits = editorHistory(root, {
    read: snapshot,
    apply: (state) => reuse(state, true),
    changed: () => revision++,
    // Compare references directly. Serializing several MB on each keystroke stalls typing.
    equal({ images: a, ...left }, { images: b, ...right }) {
      return a.length === b.length && a.every((url, i) => url === b[i]) &&
        JSON.stringify(left) === JSON.stringify(right)
    },
  })
  $('[data-save]').onclick = async () => {
    const state = snapshot()
    saving = true
    update()
    try {
      await store.saveDraft(state, edits.journal())
      draft = state
      notice('Draft saved in this browser. It will reopen next time.')
    } catch {
      notice('Could not save the draft. Free up space or allow browser storage, then try again.')
    } finally {
      saving = false
      update()
    }
  }
  $('[data-open]').onclick = () => {
    if (draft) reuse(draft)
  }
  const clearPrice = () => {
    quote = undefined
    notice('')
  }
  function update() {
    const photos = mode.value === photoTask
    if (photos) count.value = '1'
    count.hidden = photos
    prompt.required = !photos
    prompt.placeholder = photos ? 'Optional caption for this comparison' : 'Write one prompt for the selected models'
    prompt.setAttribute('aria-label', photos ? 'Comparison caption' : 'Shared prompt')
    find.placeholder = photos ? 'Search color treatments' : 'Search models and providers'
    $('#sb-options').textContent = photos ? 'Crop settings' : 'Model settings'
    $('[data-open]').hidden = !draft
    $('[data-open]').disabled = $('[data-save]').disabled = busy || reading || saving
    edits.lock(busy || reading)
    const chosen = picks(),
      q = selected.size,
      missing = q - chosen.length,
      n = q * Number(count.value)
    $('summary').textContent = q + (photos ? ' look' : ' model') + (q === 1 ? '' : 's') + '　⌄'
    const paid = chosen.filter(isPaid).length * Number(count.value)
    $('summary').title = chosen.map(modelName).join(', ')
    $('#sb-price').hidden = !!missing || !chosen.some((x) => x.provider === 'fal') || busy
    $('#charges').textContent = missing
      ? 'Reconnect or remove ' + missing + ' unavailable choice' + (missing === 1 ? '' : 's')
      : photos
        ? !q ? 'Choose a look' : images.length === 1 ? 'Local processing' : 'Add one picture'
        : q
        ? count.value +
          '× on ' +
          q +
          ' model' +
          (q === 1 ? '' : 's') +
          ' · ' +
          (paid ? paid + ' paid request' + (paid === 1 ? '' : 's') : 'Local processing')
        : 'Choose models'
    const needsKey = chosen.some((item) => isPaid(item) && !runner.status?.providers?.includes(item.provider))
    const needsModel = chosen.some((item) => item.provider === 'comfyui' && !item.model)
    if (needsKey || needsModel) $('#charges').textContent += needsKey ? ' · Key needed' : ' · Model needed'
    $('#composer button').textContent = needsKey || needsModel ? 'Set up to run' : photos ? 'Apply edits' : 'Run　⌘ ↵'
    $('#composer button').disabled = busy || reading || !q || !!missing || n > 16
    $('.sb-attach').hidden = !mode.value.startsWith('image-')
    upload.multiple = !photos
    $('#sb-options').disabled = busy || reading || !q || !!missing
    $('.sb-picks > label').hidden = photos || !chosen.some((x) => !['imagineart', 'replicate'].includes(x.provider))
    $('#sb-stop').hidden = !busy
    for (const input of $('#composer').querySelectorAll('textarea,input,select')) input.disabled = busy || reading
    seed.disabled = busy || reading || photos
    $('#meta').disabled = busy || reading
  }
  function showChoices() {
    if (selected.has('comfyui:') && runner.status?.models.length) {
      selected.delete('comfyui:')
      const model = readyName(runner.status)
      if (model) selected.add('comfyui:' + model)
    }
    const q = find.value.trim().toLowerCase()
    const options = all()
    for (const id of selected) {
      if (!options.some((x) => x.id === id)) {
        options.push({ id, title: id.replace(/^deployment:|^comfyui:/, ''), provider: 'unavailable' })
      }
    }
    const items = options.filter((x) => [x.title, x.id, x.provider].join(' ').toLowerCase().includes(q))
    items.sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id)))
    if (!$('details').open) {
      update()
      return
    }
    render(
      html`${
        items.length
          ? items.map(
              (x) =>
                html`<label>
                  <input
                    type="checkbox"
                    value=${x.id}
                    .checked=${selected.has(x.id)}
                    @change=${(e) => {
                      if (e.target.checked && selected.size >= 4) {
                        e.target.checked = false
                        notice('Compare up to four models at a time.')
                        return
                      }
                      e.target.checked ? selected.add(x.id) : selected.delete(x.id)
                      edits.record()
                      clearPrice()
                      if (x.provider === 'unavailable') showChoices()
                      else update()
                    }}
                  />
                  <span
                    >${x.title}<small
                      >${x.provider === 'fal' ? x.id : x.provider === 'deployment' ? 'On this computer' : x.provider}</small
                    ></span
                  >
                  <small
                    >${x.provider === 'unavailable' ? 'Remove' : isPaid(x) ? 'Paid' : x.provider === 'browser' ? 'Browser' : x.provider === 'deployment' ? 'My endpoint' : 'GPU'}</small
                  ></label
                >`,
            )
          : 'No matching models.'
      }`,
      $('#compareModels'),
    )
    update()
  }
  function showImages() {
    render(
      html`${images.map(
        (url, i) =>
          html`<div>
            <img alt="Input ${i + 1}" src=${url} /><span
              tabindex="0"
              role="button"
              aria-label="Remove input ${i + 1}"
              @click=${() => remove(i)}
              @keydown=${(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  remove(i)
                }
              }}
              >×</span
            >
          </div>`,
      )}`,
      $('#sb-images'),
    )
    function remove(i) {
      if (busy || reading) return
      images.splice(i, 1)
      clearPrice()
      showImages()
      edits.record()
      update()
    }
  }
  function toggle(open) {
    panel.classList.toggle('folded', !open)
    $('.sb-collapse button').setAttribute('aria-expanded', String(open))
    $('.sb-collapse button').textContent = open ? '⌄' : 'Open composer　⌃'
  }
  $('.sb-collapse button').onclick = () => toggle(panel.classList.contains('folded'))
  mode.onchange = () => {
    find.value = ''
    if (!mode.value.startsWith('image-')) images = []
    if (mode.value === photoTask && prompt.value === defaults) prompt.value = ''
    showImages()
    adjustments = {}
    selected = new Set(
      all()
        .filter((x) => x.provider === 'browser' || x.provider === 'fal')
        .slice(0, mode.value === photoTask ? 2 : 1)
        .map((x) => x.id),
    )
    clearPrice()
    showChoices()
    edits.record()
  }
  find.oninput = showChoices
  $('details').ontoggle = () => {
    if ($('details').open) {
      void localOptions()
      showChoices()
      find.focus()
    }
  }
  root.addEventListener('click', (e) => {
    if (!e.target.closest('details')) $('details').open = false
  })
  $('#composer').addEventListener('input', (e) => {
    if (e.target !== find) {
      clearPrice()
      if (e.target !== mode) update()
      if ([prompt, seed, ratio, count].includes(e.target))
        edits.record([prompt, seed].includes(e.target) ? e.target : undefined)
    }
  })
  $('#meta').onchange = () => {
    root.classList.toggle('sb-clean', !$('#meta').checked)
    edits.record()
  }
  $('#sb-options').onclick = () => {
    const items = picks()
    if (busy || !items.length) return
    settings(root, {
      items,
      schema: modules.schema,
      mode: mode.value,
      values: adjustments,
      apply: (next) => {
        adjustments = next
        edits.record()
        clearPrice()
        notice('Model settings updated.')
      },
    }).catch(() => notice('Could not open settings. Reopen Sandbox.'))
  }
  $('#sb-stop').onclick = () => {
    stopped = true
    notice('Stopping. Already submitted work may finish and incur charges. Check Queue.')
  }
  const upload = $('.sb-attach input')
  upload.onchange = async () => {
    const files = [...upload.files]
    upload.value = ''
    if (!files.length) return
    clearPrice()
    const startMode = mode.value
    try {
      reading = true
      update()
      const existing = startMode === photoTask ? [] : images
      if (files.some((f) => !/^image\/(png|jpeg|webp)$/.test(f.type)) || files.length + existing.length > 4)
        throw Error('Choose up to four JPG, PNG or WebP images.')
      if (
        files.reduce((n, f) => n + f.size, 0) + existing.reduce((n, v) => n + Math.floor(v.length * 0.75), 0) >
        10 * 1024 * 1024
      )
        throw Error('Use at most 10 MiB of input images.')
      if (startMode === photoTask && files.length !== 1) throw Error('Choose one picture to compare edits.')
      const data = await Promise.all(files.map((file) => fileData(file, 10)))
      if (startMode === photoTask && mode.value === startMode) images = []
      if (mode.value === startMode) images.push(...data)
      showImages()
    } catch (e) {
      notice(e.message)
    } finally {
      reading = false
      update()
      edits.record()
    }
  }
  function reuse(round, restoring = false) {
    if (busy || reading) return
    if (typeof round.metadata === 'boolean') {
      $('#meta').checked = round.metadata
      root.classList.toggle('sb-clean', !round.metadata)
    }
    prompt.value = round.prompt
    mode.value = round.mode
    ratio.value = round.ratio
    seed.value = round.seed ?? 42
    images = [...(round.images || [])]
    count.value = String(round.repeat || 1)
    adjustments = structuredClone(round.settings || {})
    selected = new Set(round.ids || ['browser'])
    if ([...selected].some((id) => id.startsWith('deployment:'))) void localOptions()
    find.value = ''
    clearPrice()
    showImages()
    showChoices()
    toggle(true)
    prompt.focus()
    if (!restoring) edits.record()
  }
  async function useInput(tile) {
    if (reading || busy) return
    reading = true
    update()
    try {
      const { readResult } = await import('./gallery.js')
      const blob = await readResult(tile.url, 8 * 1024 * 1024)
      if (!blob.type.startsWith('image/')) throw Error('Choose a picture for image editing.')
      const src = await readImage(blob)
      mode.value = 'image-to-image'
      images = [src]
      adjustments = {}
      find.value = ''
      const local = readyName(runner.status)
      selected = new Set(local ? ['comfyui:' + local] : [])
      clearPrice()
      showImages()
      showChoices()
      toggle(true)
      prompt.focus()
      notice(
        local
          ? 'Describe the change and run the image edit.'
          : 'Choose an editing model and describe your change.',
      )
    } catch (e) {
      notice(e.message)
    } finally {
      reading = false
      update()
      edits.record()
    }
  }
  async function gallery(round) {
    if (
      !confirm(
        'Save input pictures, finished media, prompts and settings to a ZIP on this device? Review these files before sharing.',
      )
    )
      return
    try {
      const { packageGallery } = await import('./gallery.js')
      download(await packageGallery(round), 'openfal-comparison.zip')
      notice('Extract the ZIP and open index.html to view your comparison.')
    } catch (e) {
      notice(e.message)
    }
  }
  async function edit(tile) {
    try {
      let src = tile.url
      if (!src.startsWith('data:')) {
        const r = await fetch(src, { credentials: 'omit', referrerPolicy: 'no-referrer' })
        if (!r.ok) throw Error('Cannot fetch image.')
        const blob = await r.blob()
        if (blob.size > 32 * 1024 * 1024) throw Error('Image exceeds 32 MiB.')
        src = await readImage(blob)
      }
      const id = await saveAsset(src, tile.label, 'Sandbox')
      location.hash = 'editor/' + id
    } catch {
      notice('Cannot edit that result directly. Open the image link and import it in Assets.')
    }
  }
  function draw() {
    const tileView = (tile, round) =>
      html`<article class="sb-tile">
        <div class="sb-frame" style=${'aspect-ratio:' + round.ratio.replace(':', '/')}>
          ${tile.url ? (round.mode.endsWith('video') ? html`<video controls preload="metadata" src=${tile.url}></video>` : html`<img alt=${tile.label} src=${tile.url} />`) : html`<p>${tile.state}</p>`}
          <b>${tile.label}</b>
          ${
            tile.url
              ? html`<div class="sb-quick">
                  ${!round.mode.endsWith('video') ? html`<button title="Use as input" aria-label="Use as input" ?disabled=${busy} @click=${() => useInput(tile)}>↙</button>` : nothing}
                  <button
                    aria-label="Download original"
                    title="Download original"
                    @click=${async () => {
                      try {
                        const { saveResult } = await import('./gallery.js')
                        await saveResult(tile)
                      } catch (e) {
                        notice(e.message)
                      }
                    }}
                  >
                    ↓
                  </button>
                </div>`
              : nothing
          }
        </div>
        <div class="sb-details">
          <span
            >${tile.requestId ? html`<a href="#jobs" title=${tile.requestId}># ${tile.requestId.slice(0, 8)}</a>` : tile.elapsed == null || tile.seed == null ? tile.state : 'Seed ' + tile.seed}</span
          >
          <span>${tile.elapsed == null ? '' : tile.elapsed.toFixed(1) + 's'}</span>
          <span
            >${tile.price == null ? 'Unpriced' : tile.price === 0 ? 'Local' : 'Est. ' + usd.format(tile.price)}</span
          >
          ${
            tile.url
              ? html`<a
                    href=${tile.url}
                    target="_blank"
                    rel="noreferrer"
                    download=${tile.url.startsWith('data:') ? 'result.' + tile.url.slice(5, tile.url.indexOf(';')).split('/').pop().replace('jpeg', 'jpg') : nothing}
                    >${tile.url.startsWith('data:') ? 'Download' : 'Open ↗'}</a
                  >
                  ${!round.mode.endsWith('video') ? html`<button @click=${() => edit(tile)}>Edit</button>` : nothing}`
              : nothing
          }
        </div>
        ${tile.warnings?.length ? html`<small>${tile.warnings.join(' · ')}</small>` : nothing}
      </article>`
    render(
      html`${(rounds.length ? rounds : [sample]).map(
        (round) =>
          html` <section class="sb-round">
            <aside>
              <strong>${modes[round.mode]}</strong>
              <p>
                ${round.demo ? 'Browser examples' : round.results.length + ' runs · ' + new Date(round.at).toLocaleString()}
              </p>
              <small>${round.mode === photoTask ? 'Caption' : 'Prompt'}</small>
              <p class="sb-prompt">${round.prompt}</p>
              ${
                round.images?.length
                  ? html`<small>Input Images</small>
                      <div>${round.images.map((image) => html`<img src=${image} alt="Reference" />`)}</div>`
                  : nothing
              }
              <p>Aspect ratio　<b>${round.ratio}</b></p>
              <p>
                Estimated cost　<mark
                  >${round.results.some((x) => x.price == null) ? 'Unknown' : usd.format(round.results.reduce((n, x) => n + x.price, 0))}</mark
                >
              </p>
              <div class="sb-actions">
                <button @click=${() => reuse(round)}>Reuse</button>
                <button ?disabled=${busy || !round.results.some((x) => x.url)} @click=${() => gallery(round)}>
                  Save gallery
                </button>
                <button
                  @click=${() => exportJSON({ prompt: round.prompt, mode: round.mode, ratio: round.ratio, seed: round.seed, repeat: round.repeat || 1, settings: round.settings || {}, models: round.ids || ['browser'], results: round.results.map(({ url, ...entry }) => entry) }, 'comparison')}
                >
                  Export JSON
                </button>
                ${
                  round.demo
                    ? nothing
                    : html`<button
                        ?disabled=${busy}
                        @click=${async () => {
                          try {
                            await store.remove(round.id)
                            rounds = rounds.filter((r) => r !== round)
                            draw()
                          } catch (e) {
                            notice(e.message)
                          }
                        }}
                      >
                        Remove
                      </button>`
                }
              </div>
            </aside>
            <div class="sb-grid">${round.results.map((r) => tileView(r, round))}</div>
          </section>`,
      )}`,
      $('#comparison'),
    )
  }
  const restored = store
    .load()
    .then((entries) => {
      rounds = entries
      draw()
    })
    .catch(() => notice('Browser history is unavailable.'))
  draw()
  async function run(estimate = false) {
    if (busy || reading) return
    const chosen = picks()
    if (!chosen.length || (!prompt.value.trim() && mode.value !== photoTask))
      return notice('Enter a prompt and choose a model.')
    if (!$('#composer').reportValidity()) return
    if (chosen.length !== selected.size)
      return notice('A selected model is unavailable. Choose models again.')
    const repeat = Number(count.value),
      paid = chosen.filter(isPaid)
    if (
      chosen.some(
        (x) =>
          (x.provider === 'comfyui' && !x.model) ||
          (isPaid(x) && !runner.status?.providers?.includes(x.provider)),
      )
    ) {
      notice('Connect your computer or choose a service before running.')
      return runner.open()
    }
    const round = {
      id: crypto.randomUUID(),
      at: Date.now(),
      mode: mode.value,
      prompt: prompt.value.trim(),
      seed: mode.value === photoTask ? undefined : seed.valueAsNumber,
      ratio: ratio.value,
      repeat,
      images: [...images],
      settings: Object.fromEntries(
        chosen
          .filter((item) => adjustments[item.id])
          .map((item) => [item.id, structuredClone(adjustments[item.id])]),
      ),
      ids: chosen.map((x) => x.id),
      results: [],
    }
    if (round.mode.startsWith('image-') && !images.length) return notice('Attach an input picture first.')
    const fees = paid.length * repeat
    if (
      estimate &&
      !confirm(
        'Send the prompt and any references to fal for a price estimate? No generation will be submitted.',
      )
    )
      return
    if (
      !estimate &&
      fees &&
      !confirm(
        'Submit ' +
          fees +
          ' paid requests to ' +
          paid.map(modelName).join(', ') +
          '? Your prompt and attached images will be sent.',
      )
    )
      return
    busy = true
    stopped = false
    update()
    $('details').open = false
    try {
      await restored
      const work = []
      for (let i = 0; i < repeat; i++)
        for (const item of chosen) {
          const tile = {
            label: modelName(item),
            state: 'Waiting',
            seed: round.seed == null ? undefined : round.seed + i,
            price: isPaid(item) ? (quote?.[item.id] ?? null) : 0,
          }
          work.push({ item, tile })
          round.results.push(tile)
        }
      if (!estimate) {
        rounds = [round, ...rounds].slice(0, 12)
        draw()
        window.scrollTo(0, 0)
      }
      const prices = {}
      for (const { item, tile } of work) {
        if (stopped) {
          tile.state = 'Skipped'
          continue
        }
        if (estimate && Object.hasOwn(prices, item.id)) continue
        const started = performance.now()
        const updateTile = (patch) => {
          Object.assign(tile, patch)
          if (!estimate) draw()
        }
        try {
          notice((estimate ? 'Checking price · ' : 'Preparing · ') + tile.label)
          const prepared = await engine.prepare(item, { ...round, seed: tile.seed ?? 0 })
          if (stopped) {
            tile.state = 'Skipped'
            continue
          }
          if (estimate) {
            prices[item.id] = await engine.estimate(prepared)
            continue
          }
          updateTile({ state: 'Running…', warnings: prepared.warnings })
          const url = await engine.execute(prepared, updateTile, () => stopped)
          if (
            (item.provider === 'browser' && round.mode !== photoTask) ||
            item.provider === 'comfyui' ||
            item.provider === 'replicate' ||
            item.provider === 'imagineart'
          )
            remember({
              image: url,
              body: prepared.input,
              info: 'Sandbox · ' + tile.label,
              ratio:
                round.ratio === '1:1'
                  ? 'square'
                  : round.ratio.split(':').map(Number)[0] > round.ratio.split(':').map(Number)[1]
                    ? 'wide'
                    : 'tall',
            })
          updateTile({ url, state: 'Completed', elapsed: (performance.now() - started) / 1000 })
        } catch (e) {
          prices[item.id] = null
          updateTile({ state: e.message })
        }
      }
      if (estimate) {
        quote = prices
        const total = chosen.every((x) => prices[x.id] != null)
          ? usd.format(Object.values(prices).reduce((a, b) => a + b, 0) * repeat)
          : 'Unknown'
        return notice(
          'Estimate · ' +
            total +
            ' · ' +
            chosen
              .map(
                (x) =>
                  modelName(x) +
                  ' ' +
                  (prices[x.id] == null ? 'unpriced' : usd.format(prices[x.id]) + ' each'),
              )
              .join(' · '),
        )
      }
      notice(
        (stopped ? 'Stopped · ' : '') +
          round.results.filter((x) => x.url).length +
          ' of ' +
          work.length +
          ' completed',
      )
      try {
        await store.save(round)
      } catch {
        notice('Results are visible in this tab. Storage is full or unavailable.')
      }
    } finally {
      busy = false
      update()
      draw()
    }
  }
  $('#composer').onsubmit = (e) => {
    e.preventDefault()
    run().catch((e) => notice(e.message))
  }
  $('#sb-price').onclick = () => run(true).catch((e) => notice(e.message))
  prompt.onkeydown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault()
      $('#composer').requestSubmit()
    }
  }
  prompt.value = defaults
  edits.reset()
  let opening = 0
  return {
    contract: 1,
    version: '1.0.0',
    refresh: () => {
      if (!runner.status) {
        endpoints = []
        lookup++
      }
      showChoices()
      if (!root.hidden && ($('details').open || [...selected].some((id) => id.startsWith('deployment:'))))
        void localOptions()
    },
    async open(handoff) {
      $('details').open = false
      const ticket = ++opening
      if (ticket === 1 && store.draft) {
        try {
          const stored = await store.draft()
          if (!draft && stored && !saving) {
            draft = stored
            if (ticket === opening && !revision && !handoff && !busy && !reading) {
              reuse(draft, true)
              edits.reset(restoreEdits(draft))
            }
          }
        } catch {
          notice('Could not reopen your saved draft. Check browser storage.')
        }
      }
      if (!catalog.length)
        try {
          catalog = await modules.catalog.index()
        } catch {
          notice('Using built-in models.')
        }
      if (ticket !== opening || busy) return
      if ([...selected].some((id) => id.startsWith('deployment:'))) void localOptions()
      if (handoff) {
        adjustments = {}
        if (typeof handoff.prompt === 'string') prompt.value = handoff.prompt
        if (Object.hasOwn(modes, handoff.category)) {
          selected = new Set(handoff.ids || [handoff.id])
          mode.value = handoff.category
          images = handoff.images || []
          showImages()
          if (handoff.ratio && Object.hasOwn(ratios, handoff.ratio)) ratio.value = handoff.ratio
          if (Number.isInteger(handoff.seed) && handoff.seed >= 0 && handoff.seed <= 2147483644)
            seed.value = handoff.seed
          clearPrice()
          find.value = ''
          toggle(true)
          notice('Selected · ' + [...selected].join(' · '))
        } else notice('The Sandbox accepts image and video tasks. Only the prompt was copied.')
      }
      showChoices()
      if (handoff) edits.record()
    },
  }
}
