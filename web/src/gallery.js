import { isArtwork } from './models/art.js'
import { handOff, resultKind } from './media/bridge.js'
import { addOverview, addEstimate } from './models/playground.js'
import { render } from 'lit-html'
import { shortcuts, collections } from './models/collections.js'
import { attachField, resultActions, validateUpload } from './models/attachments.js'
import { list } from './console/store.js'
import { createDirectory, favorite } from './models/directory.js'
import { createModelModules } from './models/index.js'
import { fieldSpec, parseField, compatibleFields, validateInput } from './models/schema.js'
const $ = (s) => document.querySelector(s)
const text = (tag, value, cls = '') => {
  const el = document.createElement(tag)
  el.className = cls
  el.textContent = value
  return el
}
const button = (label, fn) => {
  const b = text('button', label)
  b.type = 'button'
  b.onclick = fn
  return b
}
const link = (id) => '#detail/' + encodeURIComponent(id)
let runner,
  directory,
  slides,
  catalog,
  schemaSource,
  operations,
  reference,
  models,
  cursor,
  active,
  browseTicket,
  retained
let loaded
export async function browseCollections() {
  if (!catalog.index || loaded) return
  loaded = true
  try {
    collections($('#collections'), await directory.index())
  } catch {
    loaded = false
    $('#quick-models').open = true
    $('#catalogMsg').textContent = 'Could not load collections. Try searching the saved models below.'
  }
}
export function directoryView(query) {
  return directory.show($('#models'), query)
}
const jobs = new Map(),
  drafts = new Map(),
  latest = new Map()
export async function priorRequests() {
  const host = $('#priorRequests')
  host.replaceChildren()
  try {
    const runs = (await list('runs'))
      .filter(
        (row) =>
          row.provider === 'fal' &&
          row.external &&
          !jobs.has(row.endpoint + ' ' + row.external) &&
          row.endpoint !== 'fal-ai/flux-lora-fast-training',
      )
      .slice(0, 50)
    if (!runs.length) return
    host.append(text('h2', 'Recent requests'))
    for (const row of runs) {
      const resume = button(
        row.endpoint + ' · ' + row.state + ' · ' + new Date(row.at).toLocaleString(),
        () => {
          if (!operations.ready()) return operations.connect()
          track(row.endpoint, row.external)
          resume.remove()
        },
      )
      resume.title = row.external
      host.append(resume)
    }
  } catch {
    host.textContent = 'Browser history unavailable. Enter the endpoint and ID above.'
  }
}
function selectSlide(i) {
  const { id, category: type, title: name, image: img, tags = [] } = slides[i]
  $('#hero').style.backgroundImage =
    'linear-gradient(180deg,#201819a0,#251c2680,#190d18c9),url("' + img + '"),var(--fallback)'
  $('#hero h1').textContent = name
  $('#hero p').textContent = name + ' · Explore the model and try it in the playground.'
  $('#tags').replaceChildren(text('b', type), ...tags.slice(0, 3).map((t) => text('span', t)))
  $('#try').href = link(id)
  $('#see').href = link(id) + '/api'
  for (const el of $('#slides').children) {
    el.classList.toggle('current', Number(el.value) === i)
    el.setAttribute('aria-pressed', String(Number(el.value) === i))
  }
}
export function init(client, fallback, overrides) {
  $('#hero').style.setProperty('--fallback', 'url("' + fallback + '")')

  runner = client
  const modules = createModelModules(client, overrides)
  catalog = modules.catalog
  schemaSource = modules.schema
  operations = modules.operations
  reference = modules.reference
  models = new Map(catalog.initial.map((m) => [m.id, m]))
  $('#dismiss').onclick = () => ($('.news').hidden = true)
  $('#check').onclick = operations.connect
  directory = createDirectory(catalog, schemaSource)
  slides = catalog.slides || catalog.featured?.map((i) => catalog.initial[i]) || catalog.initial.slice(0, 8)
  for (const i of slides.keys()) {
    const b = button('', () => selectSlide(i))
    b.value = i
    b.setAttribute('aria-label', slides[i].title)
    $('#slides').append(b)
  }
  if (slides.length) selectSlide(0)
  else $('#hero').hidden = true
  render(shortcuts(), $('#shortcuts'))

  $('#source').onchange = () => $('#search').dispatchEvent(new Event('input'))
  $('#all').onclick = () => {
    const q = $('#search').value.trim()
    location.hash = 'models' + (q ? '/' + new URLSearchParams({ q }) : '')
  }
  $('#search').onkeydown = (e) => {
    if (e.key === 'Enter') $('#all').click()
  }
  $('#more').onclick = async () => {
    $('#more').disabled = true
    try {
      const query = $('#search').value.trim()
      const ticket = browseTicket
      const { items, nextCursor } = await catalog.page({ query, cursor })
      if (ticket !== browseTicket) return
      for (const item of items) models.set(item.id, item)
      cursor = nextCursor
      renderCatalog(query)
      $('#more').hidden = !cursor
    } catch {
      $('#catalogMsg').textContent = 'Catalog service unavailable. Showing saved results.'
    } finally {
      $('#more').disabled = false
    }
  }
  $('#recover').onsubmit = (e) => {
    e.preventDefault()
    const [id, req] = $('#recover').elements
    track(id.value.trim(), req.value.trim())
  }
  return modules
}
export function renderCatalog(query, reset = false, entries) {
  if (reset) {
    browseTicket = Symbol()
    cursor = query ? '' : catalog.initialCursor
    if (query) {
      const ticket = browseTicket
      directory
        .index()
        .then((items) => {
          if (ticket === browseTicket) renderCatalog(query, false, items)
        })
        .catch(() => {})
    }
  }
  const only = $('#source').value
  $('#collections').hidden = !!query || !!only
  $('#quick-models').open = !!query || !!only
  $('#catalog').hidden = false
  $('#group').textContent = query ? 'Search results' : 'Quick start'
  $('#public').replaceChildren()
  if (only !== 'local')
    for (const { id, category: type, title, image: img } of entries || models.values()) {
      if (entries && $('#public').childElementCount >= 48) break
      if (![id, type, title].join(' ').toLowerCase().includes(query.toLowerCase())) continue
      const tile = text('a', '', 'modelcard')
      tile.href = link(id)
      const cover = new Image()
      cover.loading = 'lazy'
      cover.alt = ''
      if (isArtwork(img)) cover.src = img
      cover.onerror = () => (cover.style.visibility = 'hidden')
      tile.append(cover, text('small', type + ' · ' + catalog.name), text('strong', title), text('span', id))
      $('#public').append(tile)
    }
  $('#catalogMsg').textContent = $('#public').childElementCount + ' hosted endpoints shown'
  if (entries) {
    const all = text('a', 'View all results ↗', 'button')
    all.href = '#models/' + new URLSearchParams({ q: query })
    if (only !== 'local') $('#catalogMsg').append(' ', all)
  }
  $('#more').hidden = only === 'local'
  $('#more').textContent = (query ? 'Search more on ' : 'Load more from ') + catalog.name
}
function output(data, box) {
  const seen = new Set()
  const visit = (v, key = '', mime = '') => {
    if (box.childElementCount >= 30) return
    if (typeof v === 'object' && v) {
      for (const [k, val] of Object.entries(v))
        visit(val, k, k === 'url' && typeof v.content_type === 'string' ? v.content_type : '')
      return
    }
    if (typeof v !== 'string' || !/^https:\/\//.test(v) || seen.has(v) || seen.size >= 10) return
    seen.add(v)
    const a = text('a', 'Open result ↗', 'button')
    a.href = v
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    const kind = resultKind(v, mime)
    if (['img', 'video', 'audio'].includes(kind)) {
      const media = document.createElement(kind)
      media.controls = true
      media.src = v
      box.append(media)
    }
    if (kind === 'mesh' || kind === 'audio')
      box.append(
        button(kind === 'mesh' ? 'Inspect 3D model' : 'Edit waveform', () => handOff(kind, { url: v })),
      )
    box.append(a, resultActions(v, kind))
  }
  box.replaceChildren()
  visit(data)
  if (!box.childElementCount) box.append(text('pre', JSON.stringify(data, null, 2)))
}
function track(endpoint, requestId) {
  const key = endpoint + ' ' + requestId
  latest.set(endpoint, key)
  if (jobs.has(key)) {
    jobs.get(key).poll()
    return
  }
  const row = text('article', '', 'job'),
    status = text('p', 'Waiting…'),
    box = text('div', '', 'outputs')
  const cancel = button('Cancel request', async () => {
    try {
      await operations.cancel(endpoint, requestId)
      status.textContent = 'Cancel requested'
    } catch (e) {
      status.textContent = e.message
    }
  })
  let lastResult
  const display = () => {
    if (latest.get(endpoint) === key && active === endpoint && $('#detail #remoteStatus')) {
      $('#remoteStatus').textContent = status.textContent + ' · ' + requestId
      if (lastResult !== undefined) output(lastResult, $('#remoteOutput'))
      else $('#remoteOutput').replaceChildren()
      $('#remoteJSON').textContent = row.dataset.json || status.textContent
    }
  }
  let timer,
    running = false
  const poll = async () => {
    if (running) return
    running = true
    clearTimeout(timer)
    try {
      const state = await operations.status(endpoint, requestId)
      status.textContent = state.label
      row.dataset.json = JSON.stringify(state.data, null, 2)
      cancel.hidden = !state.pending
      if (state.complete) {
        const result = await operations.result(endpoint, requestId)
        lastResult = result
        output(result, box)
        row.dataset.json = JSON.stringify(result, null, 2)
      } else if (state.pending) timer = setTimeout(poll, 2500)
    } catch (e) {
      status.textContent = e.message
    } finally {
      running = false
      display()
    }
  }
  jobs.set(key, { poll, display })
  row.append(text('strong', endpoint), text('code', requestId), status, button('Refresh', poll), cancel, box)
  $('#records').prepend(row)
  poll()
}
export function openModel(id, data) {
  retained = { id, data }
  location.hash = link(id) + '/playground'
}
export async function detail(encoded, tab) {
  const root = $('#detail')
  root.textContent = 'Loading model…'
  const ticket = Symbol()
  root.ticket = ticket
  try {
    const id = decodeURIComponent(encoded || '')
    active = id
    const [model, allModels] = await Promise.all([schemaSource.load(id), directory.index().catch(() => [])])
    if (root.ticket !== ticket) return
    const { url, input: schema, examples = [] } = model
    const info = reference.describe(id)
    const variants = catalog.variants(id, allModels.length ? allModels : Array.from(models.values()))
    const draft = retained?.id === id ? compatibleFields(schema, retained.data) : drafts.get(id) || {}
    retained = undefined
    let readDraft = () => ({})
    root.innerHTML =
      '<div class="endpoint"><h1></h1><button id="endpointCopy">⧉</button><span></span><a class="button" id="schema" target="_blank">Schema ↗</a></div><p></p><small></small><div class="tabs"></div><div id="remoteBody"></div>'
    $('#detail h1').textContent = id
    $('#detail .endpoint span').textContent = model.category || ''
    if (variants.length) {
      const select = document.createElement('select')
      select.setAttribute('aria-label', 'Operation')
      select.style.maxWidth = '100%'
      select.add(new Option(model.category || id, id))
      for (const item of variants) select.add(new Option(item.category + ' · ' + item.id, item.id))
      select.onchange = () => {
        retained = { id: select.value, data: readDraft() }
        location.hash = link(select.value) + '/' + (tab || 'playground')
      }
      $('#detail .endpoint span').replaceWith(select)
    }
    $('#endpointCopy').onclick = () =>
      navigator.clipboard.writeText(id).then(() => ($('#endpointCopy').textContent = 'Copied'))
    $('#schema').href = url
    const save = button('', () => {})
    favorite(id, save)
    $('#schema').after(save)
    $('#detail p').textContent = model.description || ''
    $('#detail small').textContent =
      (allModels.find((r) => r.id === id)?.kind === 'training' ? 'Training' : 'Inference') +
      ' · ' +
      (model.license || operations.name)
    const meta = $('#detail > small')
    meta.className = 'pg-license'
    $('#schema').before(meta)
    const tabs = $('#detail .tabs')
    for (const name of ['Playground', 'API', 'Examples', 'MCP']) {
      const a = text('a', name, name.toLowerCase() === (tab || 'playground') ? 'current' : '')
      a.href = link(id) + '/' + name.toLowerCase()
      tabs.append(a)
    }
    const queue = text('a', 'Open Queue', 'button black')
    queue.href = '#jobs'
    queue.className = 'button'
    const sandbox = text('a', 'Open in Sandbox', 'button black')
    sandbox.href = '#sandbox'
    sandbox.onclick = () => {
      const data = { ...drafts.get(id), ...readDraft() }
      const images = [data.image_url, data.start_image_url, data.image_urls, data.reference_image_urls]
        .flat()
        .filter((v) => typeof v === 'string' && /^data:image\/(png|webp|jpeg);base64,/.test(v))
      $('#sandbox').handoff = {
        id,
        category: model.category,
        prompt: data.prompt,
        seed: data.seed,
        ratio: data.aspect_ratio,
        images,
      }
    }
    tabs.append(queue, sandbox)
    let localTool
    const addMedia = (control) => {
      localTool = control
      tabs.append(control)
    }
    const kokoro = /^fal-ai\/kokoro\/(american|british)-english$/.exec(id)
    if (kokoro) {
      const route = kokoro[1] === 'british' ? 'speech/british' : 'speech'
      addMedia(button('Run in browser', () => handOff(route, readDraft())))
    } else if (/3d/.test(model.category) || /audio|speech/.test(model.category)) {
      const route = /3d/.test(model.category) ? 'mesh' : 'audio'
      addMedia(
        button(route === 'mesh' ? '3D viewer' : 'Audio editor', async () => {
          const data = readDraft()
          const file = route === 'mesh' ? data.model_url || data.image_url : data.audio_url
          if (typeof file === 'string' && /^data:(?:image|audio|model)\//.test(file)) {
            const blob = await (await fetch(file)).blob()
            if (root.ticket === ticket) handOff(route, { blob })
          } else handOff(route, {})
        }),
      )
    }
    const body = $('#remoteBody')
    if (tab === 'mcp') {
      body.append(
        text('h2', 'Connect your agent'),
        text(
          'p',
          'Use the hosted ' +
            catalog.name +
            ' MCP server to access this endpoint. Authentication and provider rates apply.',
        ),
        text('pre', id),
      )
      const a = text('a', 'MCP setup ↗', 'button')
      a.href = info.mcp
      body.append(a)
      return
    }
    const payload = Object.create(null)
    const fields = []
    const form = document.createElement('form')
    form.className = 'remoteForm'
    form.innerHTML =
      '<div class="line"><h2>Input</h2><select id="mode"><option>Form</option><option>JSON</option></select></div><div id="fields"><details><summary>Additional Settings <span>More ⌄</span></summary></details></div><textarea hidden rows="15" aria-label="Model input JSON"></textarea><div class="actions"><button type="reset">Reset</button><button class="primary">Run</button></div><small></small><p role="alert" hidden></p>'
    form.querySelector('small').textContent =
      'Runs on ' + operations.name + ' using your provider key. Provider fees apply.'
    for (const language of reference.languages)
      form.querySelector('#mode').add(new Option(language, language))
    const right = text('div', '', 'remoteResult')
    right.innerHTML =
      '<div class="line"><h2>Result <small id="remoteStatus">Idle</small></h2><div class="seg"><button aria-pressed="true">Preview</button><button>JSON</button></div></div><div class="outputs" id="remoteOutput"></div><pre hidden id="remoteJSON">{}</pre>'
    const additional = form.querySelector('details')
    for (const [k, raw] of Object.entries(schema.properties || {})) {
      const v = fieldSpec(raw)
      const required = schema.required?.includes(k)
      const spec = v
      const el = document.createElement(
        spec.enum || v.type === 'boolean'
          ? 'select'
          : v.type === 'string' && k !== 'seed'
            ? 'textarea'
            : 'input',
      )
      const label = text('label', (v.title || k) + (required ? ' *' : ''))
      label.title = v.description || k
      const list = spec.enum || (v.type === 'boolean' ? [true, false] : null)
      if (list) {
        el.add(new Option('Default', ''))
        for (const opt of list) el.add(new Option(opt, opt))
      }
      if (el.tagName === 'INPUT' && ['integer', 'number'].includes(v.type)) {
        el.type = 'number'
        el.step = v.type === 'integer' ? 1 : 'any'
        if (v.minimum != null) el.min = v.minimum
        if (v.maximum != null) el.max = v.maximum
      }
      const complex = ['array', 'object', 'json'].includes(v.type)
      el.placeholder = complex ? 'Enter JSON' : k
      const sample = examples[0]?.[k] ?? v.examples?.[0] ?? v.example
      if (sample != null) payload[k] = sample
      const init = v.default ?? (required ? sample : undefined)
      const display = (val) => (val == null ? '' : complex ? JSON.stringify(val) : String(val))
      el.value = display(Object.hasOwn(draft, k) ? draft[k] : init)
      label.append(el)
      if (el.tagName === 'TEXTAREA') el.rows = 4
      if (required || k === 'prompt') additional.before(label)
      else form.querySelector('details').append(label)
      const field = { el, k, spec, display, init: display(init) }
      field.redraw = attachField(field, label)
      fields.push(field)
    }
    let extra = {}
    const values = () => {
      const data = Object.create(null)
      for (const { el, k, spec } of fields) {
        if (el.value === '') continue
        try {
          data[k] = parseField(spec, el.value)
        } catch {
          throw Error('Enter valid JSON for ' + k)
        }
      }
      return { ...extra, ...data }
    }
    const sampleInput = { ...values(), ...payload }
    if (tab === 'api') {
      const { mountApiGuide } = await import('./models/api-guide.js')
      if (root.ticket !== ticket) return
      mountApiGuide(body, { id, model, title: allModels.find((m) => m.id === id)?.title, info, reference })
      return
    }
    if (tab === 'examples') {
      body.append(text('h2', 'Input examples'))
      for (const data of examples.length ? examples : [sampleInput]) {
        body.append(
          text('pre', JSON.stringify(data, null, 2)),
          button('Try in Playground', () => {
            retained = { id, data }
            location.hash = link(id) + '/playground'
          }),
        )
      }
      const a = text('a', 'More examples on ' + catalog.name + ' ↗', 'button')
      a.href = info.examples
      body.append(a)
      return
    }
    body.className = 'workspace'
    body.append(form, right)
    if (localTool) {
      localTool.className = 'pg-media'
      form.querySelector('.actions').before(localTool)
    }
    const mode = $('#mode'),
      editor = form.querySelector(':scope > textarea'),
      error = form.querySelector('[role=alert]')
    const readInput = () => (!editor.hidden && !editor.readOnly ? JSON.parse(editor.value) : values())
    readDraft = () => {
      try {
        return readInput() || {}
      } catch {
        return {}
      }
    }
    form.oninput = () => {
      try {
        const data = readInput()
        if (!data || Array.isArray(data) || typeof data !== 'object') return
        drafts.delete(id)
        if (drafts.size >= 4) drafts.delete(drafts.keys().next().value)
        drafts.set(id, data)
      } catch {}
    }
    mode.onchange = () => {
      try {
        const from = readInput()
        if (!editor.hidden && !editor.readOnly) {
          validateInput(schema, from)
          extra = Object.fromEntries(
            Object.entries(from).filter(([k]) => !Object.hasOwn(schema.properties || {}, k)),
          )
        }
        for (const { el, k, display } of fields)
          el.value = display(Object.hasOwn(from, k) ? from[k] : undefined)
        for (const field of fields) field.redraw?.()
        editor.hidden = mode.value === 'Form'
        editor.readOnly = mode.value !== 'JSON'
        editor.value = editor.hidden
          ? ''
          : editor.readOnly
            ? reference.snippet(id, from, mode.value)
            : JSON.stringify(from, null, 2)
        $('#fields').hidden = !editor.hidden
        error.hidden = true
      } catch (e) {
        mode.value = editor.hidden ? 'Form' : 'JSON'
        error.textContent = e.message
        error.hidden = false
      }
    }
    form.onreset = (e) => {
      e.preventDefault()
      extra = {}
      drafts.delete(id)
      for (const f of fields) {
        f.el.value = f.init
        f.el.dispatchEvent(new Event('input'))
      }
      editor.hidden = true
      mode.value = 'Form'
      mode.onchange()
    }
    for (const b of right.querySelectorAll('button'))
      b.onclick = () => {
        for (const n of right.querySelectorAll('button')) n.setAttribute('aria-pressed', n === b)
        $('#remoteOutput').hidden = b.textContent === 'JSON'
        $('#remoteJSON').hidden = !$('#remoteOutput').hidden
      }
    const expand = button('Focus result', () => {
      const state = body.classList.toggle('focus-result')
      expand.setAttribute('aria-pressed', String(state))
      expand.textContent = state ? 'Show input' : 'Focus result'
    })
    expand.className = 'pg-toggle'
    expand.setAttribute('aria-pressed', 'false')
    tabs.append(expand)
    addEstimate({
      runner,
      endpoint: id,
      form,
      getInput: () => {
        const input = validateInput(schema, readInput())
        validateUpload(form, input)
        return input
      },
    })
    addOverview({ endpoint: id, model, all: allModels, right, draft: readDraft, open: openModel })
    jobs.get(latest.get(id))?.display()
    form.onsubmit = async (e) => {
      e.preventDefault()
      error.hidden = true
      if (!operations.ready()) return operations.connect()
      const submit = form.querySelector('.primary')
      try {
        const input = validateInput(schema, readInput())
        validateUpload(form, input)
        if (
          !confirm(
            'Upload any attached files and send this request to ' +
              id +
              ' using your paid ' +
              operations.name +
              ' key?',
          )
        )
          return
        submit.disabled = true
        track(id, await operations.submit(id, input))
      } catch (e) {
        error.textContent = e.message
        error.hidden = false
      } finally {
        submit.disabled = false
      }
    }
  } catch (e) {
    if (root.ticket === ticket) {
      const retry = button('Retry', () => detail(encoded, tab))
      const back = text('a', 'All models', 'button')
      back.href = '#models'
      root.replaceChildren(text('h2', 'Cannot load this public schema.'), text('p', e.message), retry, back)
    }
  }
}
