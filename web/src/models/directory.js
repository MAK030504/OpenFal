import { queryRows, searches } from './directory-search.js'
import { usageKind, usageNote } from './listing.js'
import { modes } from '../sandbox/engine.js'
import { labs, sections, shortcuts, archivedRows, collectionRows } from './collections.js'
import { html, render, nothing } from 'lit-html'
import { repeat } from 'lit-html/directives/repeat.js'
import { live } from 'lit-html/directives/live.js'
import './directory.css'

import { catalogFooter, modelCard, route, symbol } from './cards.js'
import { pageOf, paging } from './pages.js'
import {
  Search,
  List,
  LayoutGrid,
  SlidersHorizontal,
  Image,
  Video,
  Volume2,
  Box,
  Text as TextIcon,
  Braces,
  Globe,
  Layers,
  Workflow,
  ChevronRight,
} from 'lucide'
const key = 'openfal.favorites.v1'
function readFavorites() {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'))
  } catch {
    return new Set()
  }
}
const saved = readFavorites()
const selected = new Set()
const choices = (rows, prop) => [...new Set(rows.map((item) => item[prop]).filter(Boolean))].sort()
let transient = false
export function favorite(id, node, change = () => {}) {
  const refresh = () => {
    node.textContent = saved.has(id) ? '★ Saved' : '☆ Save'
    node.setAttribute('aria-pressed', String(saved.has(id)))
    node.title = transient ? 'Favorites are only available in this tab.' : (saved.has(id) ? 'Remove from favorites' : 'Add to favorites')
  }
  node.onclick = () => {
    saved.has(id) ? saved.delete(id) : saved.add(id)
    try {
      localStorage.setItem(key, JSON.stringify([...saved]))
      transient = false
    } catch {
      transient = true
    }
    refresh()
    change()
  }
  refresh()
}
export function createDirectory(catalog, schema) {
  let cached,
    generation = 0
  function index() {
    if (!cached)
      cached = (catalog.index?.() || Promise.resolve(catalog.initial)).catch((e) => {
        cached = undefined
        throw e
      })
    return cached
  }
  async function show(root, encoded) {
    const seq = ++generation
    let rows
    if (!cached) render(html`<p role="status">Opening the catalog…</p>`, root)
    try {
      rows = await index()
    } catch {
      if (seq !== generation) return
      render(html`<p role="alert">The model list didn’t load. Check your connection and try again.</p>
        <button @click=${() => show(root, encoded)}>Retry</button>
        <a href="#explore">Explore saved models</a>`, root)
      return
    }
    if (seq !== generation) return
    const params = new URLSearchParams(encoded)
    const defaults = {
      q: '',
      category: '',
      license: '',
      kind: '',
      sort: 'Catalog',
      saved: '',
      capability: '',
      tag: '',
      team: '',
      shelf: '',
      view: 'grid',
      size: '24',
      page: '1',
      archived: '',
    }
    const state = {
      ...defaults,
      ...Object.fromEntries([...params].filter(([k]) => Object.hasOwn(defaults, k))),
    }
    // Older bookmarks use provider, lab or collection. Keep the query editable.
    state.team ||= params.get('provider') || params.get('lab') || ''
    state.shelf ||= params.get('collection') || ''
    const footer = catalogFooter()
    const archives = archivedRows(rows)
    const data = [...rows, ...archives]
    const options = ['12', '24', '48', '96']
    const sorts = ['Catalog', 'Newest', 'Name']
    if (!sorts.includes(state.sort)) state.sort = defaults.sort
    if (state.saved !== '1') state.saved = ''
    const archiveOnly = () => state.kind === 'archive' || state.category === 'Archived'
    if (state.archived !== '1' && !(state.shelf && state.archived === '0' && !archiveOnly())) state.archived = ''
    if (!options.includes(state.size)) state.size = '24'
    if (!['list', 'grid'].includes(state.view)) state.view = 'grid'
    const href = () => {
      const query = new URLSearchParams(
        Object.entries(state).filter(([key, value]) => value && value !== defaults[key]),
      )
      return '#models' + (query.size ? '/' + query : '')
    }
    const change = (k, v) => {
      if (k === 'archived' && v !== '1') {
        if (state.kind === 'archive') state.kind = ''
        if (state.category === 'Archived') state.category = ''
      }
      if (k === 'shelf' && state.archived === '0') state.archived = ''
      if (!['page', 'view'].includes(k)) state.page = '1'
      state[k] = v
      if (state.archived === '0' && archiveOnly()) state.archived = ''
      draw()
      history.replaceState(null, '', href())
    }
    const toPage = (page) => {
      change('page', String(page))
      const first = root.querySelector('.result-grid a')
      first?.focus({ preventScroll: true })
      root.scrollIntoView({ block: 'start' })
    }
    const filter = (label, k, items, format = (v) => v) =>
      html`<select aria-label=${label} @change=${(e) => change(k, e.target.value)}>
        ${items.map((v) => html`<option value=${v} .selected=${live(state[k] === v)}>${v ? format(v) : label}</option>`)}
      </select>`
    const capabilities = {
      Image,
      Video,
      Audio: Volume2,
      '3D': Box,
      Text: TextIcon,
      JSON: Braces,
      Worlds: Globe,
      Training: Layers,
      Workflows: Workflow,
    }
    const providers = new Map(labs.map(([name, key]) => [key, name]))
    const shelves = new Map(sections.map((section) => [section.slug, section]))
    if (state.team === 'all') state.team = ''
    if ((state.team && !providers.has(state.team)) || (state.shelf && !shelves.has(state.shelf))) {
      render(html`<div class="labs-index">
        <h1>This list is unavailable</h1>
        <p>The link may be out of date.</p><a href="#models">Browse all models</a>
      </div>${footer}`, root)
      return
    }
    const tags = [...new Set(rows.flatMap((r) => r.tags || []))].sort()
    const filters = {
      team: [...providers.keys()].sort(),
      shelf: [...shelves.keys()],
      category: choices(data, 'category'),
      license: choices(data, 'license'),
      kind: choices(data, 'kind'),
      capability: Object.keys(capabilities),
      tag: tags,
    }
    for (const [key, values] of Object.entries(filters)) if (!values.includes(state[key])) state[key] = ''
    let expanded = false
    const closeFilters = () => {
      expanded = false
      draw()
      root.querySelector('.filter-trigger')?.focus()
    }
    const resetFilters = () => {
      Object.assign(state, defaults, { view: state.view, size: state.size, sort: state.sort })
      history.replaceState(null, '', href())
      expanded = false
      draw()
      root.querySelector('.finder input')?.focus()
    }
    const clear = (k) => state[k]
      ? html`<button class="filter-clear" aria-label=${'Clear ' + k} @click=${() => change(k, '')}>Clear</button>`
      : nothing
    const sidebar = (counts, includeArchives) =>
      html`<aside class="directory-search" id="directory-search" data-open=${expanded}
        @keydown=${(e) => { if (expanded && e.key === 'Escape') closeFilters() }}>
        <button
          class="favorite-switch"
          aria-pressed=${!!state.saved}
          @click=${() => change('saved', state.saved ? '' : '1')}
        >
          <i></i>Favorites only
        </button>
        <div class="directory-caps">
          <div class="filter-label"><h2>Capability</h2>${clear('capability')}</div>
          ${Object.entries(capabilities).map(
            ([name, icon]) =>
              html`<button
                data-cap=${name}
                aria-pressed=${name === state.capability}
                @click=${() => change('capability', state.capability === name ? '' : name)}
              >
                ${symbol(icon)}
                ${name}<small>${counts[name]}</small>${symbol(ChevronRight)}
              </button>`,
          )}
        </div>
        <div class="directory-tags">
          <div class="filter-label"><strong>Tags</strong>${clear('tag')}</div>
          ${filter('All tags', 'tag', ['', ...tags])}
        </div>
        ${filter('All providers', 'team', ['', ...filters.team], (key) => providers.get(key))}
        ${filter('All collections', 'shelf', ['', ...filters.shelf], (key) => shelves.get(key).label)}
        ${archives.length ? html`<button class="archive-switch" aria-pressed=${includeArchives} @click=${() => change('archived', includeArchives ? (state.shelf ? '0' : '') : '1')}><i></i>Include archived listings</button>` : nothing}
        <details ?open=${!!(state.kind || state.category || state.license)}>
          <summary>More filters</summary>
          ${filter('All categories', 'category', ['', ...filters.category])}
          ${filter('All licenses', 'license', ['', ...filters.license])}
          ${filter('All types', 'kind', ['', ...filters.kind], (kind) => usageKind({ kind }))}
        </details>
        <div class="filter-actions">
          <button @click=${resetFilters}>Reset</button
          ><a href="#explore">Explore</a>
        </div>
        <button
          class="close-filters"
          @click=${closeFilters}
        >
          Show results
        </button>
      </aside>`
    const finder = () =>
      html`<div class="finder">
        ${symbol(Search)}<input
          aria-label="Search all models"
          placeholder="Search by model or task"
          type="search"
          .value=${live(state.q)}
          @input=${(e) => change('q', e.target.value)}
        />
      </div>`
    const compareButton = () =>
      selected.size
        ? html`<div class="compare-selection"><button
            class="black directory-compare"
            ?disabled=${selected.size < 2}
            @click=${() => compare(root, rows)}
          >
            Compare (${selected.size}/4)
          </button>
          <button @click=${() => { selected.clear(); draw() }}>Clear comparison</button></div>`
        : nothing
    const actions = (r) =>
      r.kind === 'archive'
        ? nothing
        : html`<div class="catalog-actions">
            <button class="model-save" data-id=${r.id}></button>
            <button
              aria-pressed=${selected.has(r.id)}
              ?disabled=${selected.size >= 4 && !selected.has(r.id)}
              @click=${() => {
                selected.has(r.id) ? selected.delete(r.id) : selected.add(r.id)
                draw()
              }}
            >
              ${selected.has(r.id) ? '✓ Selected' : '+ Compare'}
            </button>
          </div>`
    const draw = () => {
      const group = shelves.get(state.shelf)
      const includeArchives = state.archived === '1' || archiveOnly() || (!!group && state.archived !== '0')
      const pool = group ? collectionRows(group, rows) : data
      const { matches, counts } = queryRows(pool, {
        ...state,
        provider: state.team,
        archived: includeArchives,
      }, saved, filters.capability)
      const page = pageOf(matches, state.page, Number(state.size))
      state.page = String(page.current)
      const size = filter('Per page', 'size', options, (n) => n + ' / page')
      const controls = html`<div class="directory-tools">
        <div class="view-mode">
          <button
            aria-label="List"
            aria-pressed=${state.view === 'list'}
            @click=${() => change('view', 'list')}
          >
            ${symbol(List)}
          </button>
          <button
            aria-label="Grid"
            aria-pressed=${state.view !== 'list'}
            @click=${() => change('view', 'grid')}
          >
            ${symbol(LayoutGrid)}
          </button>
        </div>
        ${compareButton()}
        <span role="status">${matches.length
          ? (page.start + 1) + '–' + (page.start + page.shown.length) + ' of ' + matches.length.toLocaleString('en-US')
          : 0} results</span>
        ${size}${filter('Sort by', 'sort', sorts)}
        <button
          class="filter-trigger"
          aria-label="Filters"
          aria-controls="directory-search"
          aria-expanded=${expanded}
          @click=${() => {
            expanded = !expanded
            draw()
            if (expanded) root.querySelector('[data-cap]')?.focus()
          }}
        >
          ${symbol(SlidersHorizontal)}
        </button>
      </div>`
      const activeFilters = Object.keys(filters).concat('saved', 'archived').filter((k) => state[k])
      const labels = {
        saved: 'Favorites only', archived: state.archived === '0' ? 'Hide archived' : 'Include archived', team: providers.get(state.team),
        shelf: group?.label, kind: usageKind(state),
      }
      const results = html`
        ${activeFilters.length ? html`<div class="directory-context">
          ${activeFilters.map((k) => html`<button @click=${() => change(k, '')}
            aria-label=${'Remove ' + (labels[k] || state[k]) + ' filter'}>${labels[k] || state[k]} ×</button>`)}
          ${group && searches[group.slug] ? html`<a href=${'#models/' + searches[group.slug]}>See related models</a>` : nothing}
          <a href="#models">Clear filters and reset view</a>
        </div>` : nothing}
        ${transient ? html`<p role="alert">Storage is unavailable. Favorites will disappear when you leave this tab.</p>` : nothing}
        <div class="result-grid" data-view=${state.view}>
          ${repeat(page.shown, (r) => r.id, (r) => modelCard(r, actions(r)))}
        </div>
        ${matches.length ? nothing : html`<p>
          ${state.saved && !saved.size
            ? 'No favorites yet. Choose Save on a model to find it here.'
            : 'No models match. Try another search or clear the filters.'}
          <button @click=${resetFilters}>Show all models</button>
        </p>`}
        ${paging(page, toPage)}`
      const content = html`<div class="model-search">
            ${finder()}
            <div class="model-shortcuts">${shortcuts()}</div>
            <p class="catalog-guide">Search and compare the saved catalog for free. To run a hosted model, <a href="#keys">set up a provider key</a>. Charges may apply.</p>
            <div class="directory-grid">
              ${sidebar(counts, includeArchives)}
              <div>${controls}${results}</div>
            </div>
          </div>`
      render(
        html`${content}
          <dialog aria-label="Compare models" class="schema-compare"></dialog>
          ${footer}`,
        root,
      )
      for (const b of root.querySelectorAll('.model-save')) favorite(b.dataset.id, b, draw)
    }
    draw()
  }
  function compare(root, rows) {
    const dialog = root.querySelector('dialog')
    const entries = [...selected].map((id) => rows.find((r) => r.id === id)).filter(Boolean)
    const category = entries[0]?.category
    const compatible =
      Object.hasOwn(modes, category) && entries.every((x) => x.category === category && x.kind === 'inference')
    function openSandbox() {
      dialog.close()
      document.getElementById('sandbox').handoff = { category, ids: entries.map((x) => x.id) }
      location.hash = 'sandbox'
    }
    render(
      html`<div class="line">
          <h2>Compare models</h2>
          <button @click=${() => dialog.close()}>Close</button>
        </div>
        ${
          compatible
            ? html`<button class="primary" @click=${openSandbox}>Compare in Sandbox →</button>`
            : html`<p>To run these together, choose models marked for inference that share an image or video task.</p>`
        }
        <div class="compare-columns">
          ${entries.map(
            (r) =>
              html`<section>
                <h3>${r.title}</h3>
                <code>${r.id}</code>
                <p>${r.category} · ${usageKind(r)} · ${r.license}</p>
                ${usageNote(r) ? html`<p class="listing-note">${usageNote(r)}</p>` : nothing}
                <div class="compare-schema" role="status"></div>
                <a class="button black" @click=${() => dialog.close()} href=${route(r.id)}>Playground ↗</a>
              </section>`,
          )}
        </div>`,
      dialog,
    )
    dialog.showModal()
    ;[...dialog.querySelectorAll('.compare-schema')].forEach(async (box, i) => {
      const ticket = Symbol()
      box.ticket = ticket
      render('Checking inputs and outputs…', box)
      try {
        const { input, output } = await schema.load(entries[i].id)
        if (box.ticket !== ticket) return
        const names = (obj) => Object.keys(obj?.properties || {}).join(', ') || '—'
        render(
          html`<h4>Required</h4>
            ${input.required?.join(', ') || '—'}
            <h4>All inputs</h4>
            ${names(input)}
            <h4>Outputs</h4>
            ${names(output)}`,
          box,
        )
      } catch {
        if (box.ticket === ticket)
          render('Couldn’t load the model details. Check the connection and reopen Compare.', box)
      }
    })
  }
  return { contract: 1, version: '1.0.0', index, show }
}
