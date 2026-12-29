import { html, nothing, render } from 'lit-html'
import { handOff } from '../media/bridge.js'
import { loadRates, usd } from './catalog.js'
import './rates.css'

const kinds = {
  image: 'Images', edit: 'Image edits', video: 'Video', avatar: 'Talking avatars',
  enhance: 'Image enhancement', upscale: 'Video upscaling',
}
const official = p => p.provider === 'ImagineArt'
const terms = p => [p.unit, p.resolution.toLowerCase(), p.mode].join('|')
const label = p => [p.resolution, p.mode].filter(Boolean).join(' · ') || 'Standard'
const byPrice = (a, b) => a.usd - b.usd
const detail = (model, name) => model.inputs.find(i => i.name === name)
const target = id => '#imagineart/' + encodeURIComponent(id)
const link = (url, text) => html`<a href=${url} target="_blank" rel="noreferrer">${text} ↗</a>`

function schedule(model, length, reference) {
  const duration = detail(model, 'duration')
  const source = model.inputs.find(i => i.measure && i.required)
  const constraint = duration || source?.measure
  if (duration?.values && !duration.values.includes(String(length)))
    return { problem: 'Choose ' + duration.values.join(', ') + ' s' }
  if (constraint && (length < (constraint.min ?? 0) || length > (constraint.max ?? Infinity)))
    return { problem: 'Use ' + constraint.min + '–' + constraint.max + ' s' }
  const refs = detail(model, 'reference_video_urls')?.measure
  if (refs && reference > 0 && (reference < (refs.min ?? 0) || reference > (refs.max ?? Infinity)))
    return { problem: 'Use ' + refs.min + '–' + refs.max + ' s of reference video' }
  return { seconds: length + (refs ? reference : 0) }
}

function prepare(model, resolution, today) {
  const prices = model.providers.filter(p => (!p.expires || p.expires >= today) &&
    (!resolution || p.resolution.toLowerCase() === resolution))
  const providers = new Map()
  const matched = new Map()
  for (const p of prices) {
    if (!providers.has(p.provider)) providers.set(p.provider, [])
    providers.get(p.provider).push(p)
    if (p.approximate) continue
    const key = terms(p)
    if (!matched.has(key)) matched.set(key, [])
    matched.get(key).push(p)
  }
  const lowest = new Set()
  let savings = 0
  for (const group of matched.values()) {
    if (new Set(group.map(p => p.provider)).size < 2 || !group.some(official)) continue
    const sorted = group.sort(byPrice)
    for (const p of sorted) if (p.usd === sorted[0].usd) lowest.add(p)
    savings = Math.max(savings, sorted.at(-1).usd - sorted[0].usd)
  }
  const first = prices.filter(official).sort(byPrice)[0]
  if (!first) return
  const relevant = prices.filter(p => terms(p) === terms(first) && !p.approximate)
  const sorted = [...providers.values()].sort((a,b) =>
    Number(official(b[0])) - Number(official(a[0])) || byPrice(a[0], b[0]))
  return { model, providers: sorted, lowest, savings, first, price: Math.min(...relevant.map(p => p.usd)) }
}

export function mountRates(root, route, id) {
  const host = document.createElement('div')
  root.replaceChildren(host)
  let catalog, loading = false, closed = false
  let kind = Object.hasOwn(kinds, id) ? id : ''
  let resolution = '', order = 'price', query = ''
  let count = 10, length = 8, reference = 0
  const number = (min, max, n) => Number.isInteger(n) && n >= min && n <= max
  const valid = () => number(1, 100000, count) && number(1, 86400, length) && number(0, 86400, reference)
  const choose = fn => e => { fn(e.target.value); draw() }
  const change = fn => e => { fn(e.target.valueAsNumber); draw() }
  function open(model, p) {
    const settings = {}
    if (p.resolution) settings.resolution = p.resolution
    if (detail(model, 'scale')) settings.scale = p.mode.replace('×','')
    const duration = detail(model, 'duration')
    if (duration && valid() && !schedule(model, length, reference).problem)
      settings.duration = duration.kind === 'enum' ? String(length) : length
    if (p.mode === 'silent') settings.generate_audio = false
    if (p.mode.startsWith('16:9')) settings.aspect_ratio = '16:9'
    handOff(target(model.id).slice(1), settings)
  }
  function card({ model, providers, lowest, savings }) {
    const timing = schedule(model, length, reference)
    return html`<article class="rt-card">
      <div class="rt-title"><div>
        <span>${model.maker} · ${kinds[model.kind]}</span>
        <h3>${model.name}</h3>
        ${savings > 0 ? html`<small>Save up to ${usd(savings)} per ${model.unit} at matching settings</small>` : nothing}
      </div>
      <a class="rt-open" href=${target(model.id)}>Choose model →</a></div>
      <div class="rt-grid rt-head" aria-hidden="true"><span>Provider</span><span>Settings</span><span>Price</span><span>Batch total</span></div>
      ${providers.map(group => html`<div class="rt-vendor">
        ${group.map((p,i) => {
          const billed = p.unit === 'second'
          const total = billed && timing.problem ? timing.problem : !valid() ? '—'
            : (p.approximate ? '≈ ' : '') + usd(p.usd * count * (billed ? timing.seconds : 1))
          return html`<div class="rt-grid">
            <div class="rt-company">${i ? nothing : html`${link(p.link || p.source, p.provider)}
              ${official(p) ? html`<span class="rt-badge">Official</span>` : nothing}`}</div>
            <div>${official(p) ? html`<button class="rt-tier" title="Open these settings" @click=${() => open(model,p)}>${label(p)} ↗</button>` : label(p)}
              ${p.note ? html`<small>${p.note}</small>` : nothing}</div>
            <div>${p.approximate ? '≈ ' : ''}${usd(p.usd)} / ${p.unit}
              ${lowest.has(p) ? html`<span class="rt-badge rt-low">Cheapest</span>` : nothing}</div>
            <strong><span class="rt-mobile">Batch · </span>${total}</strong>
          </div>`
        })}
      </div>`)}
      ${model.id === 'z-image-turbo' ? html`<a class="rt-local" href="#setup">Free on your own computer · Check Z-Image Turbo setup →</a>` : nothing}
    </article>`
  }
  function draw() {
    if (closed) return
    if (!catalog) return render(html`<p role="status">Reading published rates…</p>`, host)
    const today = new Date().toISOString().slice(0,10)
    const active = catalog.models.filter(m => (!m.deprecated_at || Date.parse(m.deprecated_at) > Date.now()) && (!kind || kind === m.kind))
    const sizes = [...new Set(active.flatMap(m => m.providers.filter(official).map(p => p.resolution.toLowerCase())).filter(Boolean))]
    const groups = new Map()
    let visible = 0
    for (const model of active) {
      if (![model.name, model.maker, model.id, ...model.providers.map(p => p.provider)].join(' ').toLowerCase().includes(query.toLowerCase().trim())) continue
      const row = prepare(model, resolution, today)
      if (!row) continue
      const key = [kinds[model.kind], row.first.unit, label(row.first).toLowerCase()].join(' · ')
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key).push(row)
      visible++
    }
    const sections = [...groups.values()].sort((left, right) =>
      Object.keys(kinds).indexOf(left[0].model.kind) - Object.keys(kinds).indexOf(right[0].model.kind) ||
      right.length - left.length || label(left[0].first).localeCompare(label(right[0].first), 'en', {numeric:true}))
    const sort = (a,b) => (order === 'newest' ? Date.parse(b.model.since || b.model.created_at) - Date.parse(a.model.since || a.model.created_at)
      : order === 'savings' ? b.savings - a.savings : a.price - b.price) || a.model.name.localeCompare(b.model.name)
    render(html`<div class="rt-intro"><div>
      <h1>Models and rates</h1>
      <p>Compare providers and calculate the cost of a batch before you create it.</p>
      <p class="rt-date" role="status">${catalog.live ? 'Live ImagineArt rates' : 'Using saved ImagineArt rates'} · ${catalog.date}
        <button ?disabled=${loading} @click=${() => read(true)}>${loading ? 'Refreshing…' : 'Refresh'}</button></p>
    </div><a class="rt-open" href="#imagineart">Create with ImagineArt →</a></div>
    <div class="rt-controls">
      <label>Search<input type="search" placeholder="Model, maker or provider" @input=${choose(v => query = v)}></label>
      <label>Task<select @change=${choose(v => { kind = v; resolution = '' })}><option value="">All tasks</option>
        ${Object.entries(kinds).map(([key, value]) => html`<option value=${key} ?selected=${kind===key}>${value}</option>`)}</select></label>
      <label>Resolution<select @change=${choose(v => resolution = v)}><option value="" ?selected=${!resolution}>All sizes</option>
        ${sizes.map(s => html`<option value=${s} ?selected=${resolution === s}>${s.replace('k','K')}</option>`)}</select></label>
      <label>Sort within groups<select @change=${choose(v => order = v)}><option value="price">Lowest price</option>
        <option value="savings">Biggest savings</option><option value="newest">Newest models</option></select></label>
    </div>
    <div class="rt-calculator">
      <label>Batch size<input type="number" min="1" max="100000" value="10" @input=${change(v => count = v)}></label>
      <label>Seconds per clip<input type="number" min="1" max="86400" value="8" @input=${change(v => length = v)}></label>
      <label>Reference video seconds<input type="number" min="0" max="86400" value="0" @input=${change(v => reference = v)}></label>
      <p aria-live="polite">${valid() ? html`<strong>${count} images or ${count} clips of ${length} s</strong>
        <small>Only models that bill for reference footage add its length.</small>` :
        'Use whole numbers. Choose at least one item and one second, or zero seconds for unused references.'}</p>
    </div>
    <p class="rt-help">${visible} models · Groups use each model’s lowest ImagineArt tier. Choose a resolution to compare that size. “Cheapest” compares matching settings and units only. Estimated prices (≈) are excluded. Savings use the highest and lowest matching prices.</p>
    ${sections.map(rows => html`<section><h2>${kinds[rows[0].model.kind]} · ${label(rows[0].first)} / ${rows[0].first.unit}</h2>
      ${rows.sort(sort).map(card)}</section>`)}
    ${!visible ? html`<p role="status">No matching rates. Try a different name or choose all sizes.</p>` : nothing}
    <div class="rt-sources">
      <h2>Sources</h2>
      <p>ImagineArt makes OpenFal. Prices read from the providers’ public pages on ${catalog.comparisonDate}. ImagineArt rates use the ${catalog.date} catalogue and ${usd(catalog.usdPerCredit)} per credit.</p>
      <p>${catalog.sources.map(url => html`${link(url, new URL(url).hostname.replace('www.', '') + new URL(url).pathname)} `)}</p>
      <p>Provider terms and discounts may change. Confirm your settings and current price before running.</p>
    </div>`, host)
  }
  async function read(refresh = false) {
    loading = true
    draw()
    try { catalog = await loadRates({refresh}) }
    catch { if (!closed) host.textContent = 'Rates could not load. Check the connection and reload.' }
    finally { loading = false; if (catalog) draw() }
  }
  read()
  return () => { closed = true; render(nothing, host) }
}
