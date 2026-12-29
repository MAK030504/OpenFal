import { modes } from '../sandbox/engine.js'
import {
  sections,
  labs,
  byLab,
  shortcuts,
  collectionRows,
  archivedRows,
} from './collections.js'
import { html, render, nothing } from 'lit-html'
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
const choices = (rows, prop) => [...new Set(rows.map((item) => item[prop]))].sort()
export function favorite(id, node, change = () => {}) {
  const refresh = () => {
    node.textContent = saved.has(id) ? '★ Saved' : '☆ Save'
    node.setAttribute('aria-pressed', String(saved.has(id)))
  }
  node.onclick = () => {
    saved.has(id) ? saved.delete(id) : saved.add(id)
    try {
      localStorage.setItem(key, JSON.stringify([...saved]))
    } catch {
      node.title = 'Saved in this tab only'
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
    try {
      rows = await index()
    } catch (e) {
      root.textContent = 'Cannot load this catalog. ' + e.message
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
    // Old bookmarks open the corresponding filters in the directory.
    state.team ||= params.get('lab') || ''
    state.shelf ||= params.get('collection') || ''
    const footer = catalogFooter()
    const archives = archivedRows(rows)
    const data = [...rows, ...archives]
    if (!labs.some(([, slug]) => slug === state.team)) state.team = ''
    if (!sections.some((s) => s.slug === state.shelf)) state.shelf = ''
    if (!['Catalog', 'Newest', 'Name'].includes(state.sort)) state.sort = 'Catalog'
    const options = ['12', '24', '48', '96']
    if (!options.includes(state.size)) state.size = '24'
    if (!['list', 'grid'].includes(state.view)) state.view = 'grid'
    const href = () => {
      const query = new URLSearchParams(
        Object.entries(state).filter(([key, value]) => value && value !== defaults[key]),
      )
      return '#models' + (query.size ? '/' + query : '')
    }
    const change = (k, v) => {
      if (!['page', 'view'].includes(k)) state.page = '1'
      state[k] = v
      history.replaceState(null, '', href())
      draw()
    }
    const toPage = (page) => {
      change('page', String(page))
      const first = root.querySelector('.result-grid a')
      first?.focus({ preventScroll: true })
      root.scrollIntoView({ block: 'start' })
    }
    const filter = (label, k, items, prefix = '', names = {}) =>
      html`<select aria-label=${label} @change=${(e) => change(k, e.target.value)}>
        ${items.map((v) => html`<option value=${v} ?selected=${state[k] === v}>${v ? prefix + (Object.hasOwn(names, v) ? names[v] : v) : label}</option>`)}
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
    function isCap(r, name) {
      const type = r.category.toLowerCase()
      if (name === 'Audio') return /audio|speech/.test(type.split('-to-').at(-1))
      if (name === 'Text') return ['llm', 'vision', 'speech-to-text'].includes(type) || type.endsWith('text')
      if (name === 'Workflows') return type === 'workflow'
      if (name === 'Training') return r.kind === 'training'
      return type.endsWith(name.toLowerCase())
    }
    const tags = [...new Set(data.flatMap((r) => r.tags || []))].sort()
    const filters = {
      category: choices(data, 'category'),
      license: choices(data, 'license'),
      kind: choices(data, 'kind'),
    }
    let expanded = false
    const sidebar = (pool) =>
      html`<aside class="directory-search" id="directory-search" data-open=${expanded}>
        <button
          class="favorite-switch"
          aria-pressed=${!!state.saved}
          @click=${() => change('saved', state.saved ? '' : '1')}
        >
          <i></i>Favorites only
        </button>
        <div class="directory-caps">
          <h2>Capability</h2>
          ${Object.entries(capabilities).map(
            ([name, icon]) =>
              html`<button
                data-cap=${name}
                aria-pressed=${name === state.capability}
                @click=${() => change('capability', state.capability === name ? '' : name)}
              >
                ${symbol(icon)}
                ${name}<small>${pool.filter((r) => isCap(r, name)).length}</small>${symbol(ChevronRight)}
              </button>`,
          )}
        </div>
        <div class="directory-tags"><strong>Tags</strong>${filter('All tags', 'tag', ['', ...tags])}</div>
        ${filter('All labs', 'team', ['', ...labs.map(([, slug]) => slug)], '', Object.fromEntries(labs.map(([label, slug]) => [slug, label])))}
        ${filter('All collections', 'shelf', ['', ...sections.map((s) => s.slug)], '', Object.fromEntries(sections.map((s) => [s.slug, s.label])))}
        <button class="archive-switch" aria-pressed=${!!state.archived} @click=${() => change('archived', state.archived ? '' : '1')}><i></i>Include archived listings</button>
        <details ?open=${!!(state.kind || state.category || state.license)}>
          <summary>More filters</summary>
          ${filter('All categories', 'category', ['', ...filters.category])}
          ${filter('All licenses', 'license', ['', ...filters.license])}
          ${filter('All types', 'kind', ['', ...filters.kind], '', { unspecified: 'Unclassified' })}
        </details>
        <div class="filter-actions">
          <button
            @click=${() => {
              history.replaceState(null, '', '#models')
              show(root)
            }}
          >
            Reset</button
          ><a href="#explore">Explore</a>
        </div>
        <button
          class="close-filters"
          @click=${() => {
            expanded = false
            draw()
            root.querySelector('.filter-trigger')?.focus()
          }}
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
          .value=${state.q}
          @input=${(e) => change('q', e.target.value)}
        />
      </div>`
    const compareButton = () =>
      selected.size
        ? html`<button
            class="black directory-compare"
            ?disabled=${selected.size < 2}
            @click=${() => compare(root, rows)}
          >
            Compare (${selected.size}/4)
          </button>`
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
      const terms = state.q.toLowerCase().trim().split(/\s+/)
      const group = sections.find((s) => s.slug === state.shelf)
      const pool = (group ? collectionRows(group, rows) : data).filter((r) =>
        (!state.team || byLab(r.id, state.team)) &&
        (state.archived || state.kind === 'archive' || state.category === 'Archived' || r.kind !== 'archive'))
      const matches = pool.filter(
        (r) =>
          (!state.saved || saved.has(r.id)) &&
          (!state.capability || isCap(r, state.capability)) &&
          (!state.tag || r.tags?.includes(state.tag)) &&
          ['kind', 'license', 'category'].every((k) => !state[k] || state[k] === r[k]) &&
          terms.every((t) =>
            [r.title, r.id, r.category, ...(r.tags || [])].join(' ').toLowerCase().includes(t),
          ),
      )
      if (state.sort === 'Newest') matches.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      if (state.sort === 'Name') matches.sort((a, b) => a.title.localeCompare(b.title))
      const page = pageOf(matches, state.page, Number(state.size))
      const size = filter('Per page', 'size', options, 'Per page　')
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
        <span role="status"
          >Showing ${page.shown.length} of ${matches.length.toLocaleString('en-US')} results</span
        >
        ${size}${filter('Sort by', 'sort', ['Catalog', 'Newest', 'Name'], 'Sort　')}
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
      const results = html`<div class="result-grid" data-view=${state.view}>
          ${page.shown.map((r) => modelCard(r, actions(r)))}
        </div>
        ${matches.length ? nothing : html`<p>No matches. Change the search or <a href="#models">clear filters</a>.</p>`}
        ${paging(page, toPage)}`
      const content = html`<div class="model-search">
        ${finder()}
        <div class="model-shortcuts">${shortcuts()}</div>
        <div class="directory-grid">
          ${sidebar(pool)}
          <div>
            ${controls}
            <div class="directory-context">
              ${state.team ? html`<button @click=${() => change('team', '')}>${labs.find(([, slug]) => slug === state.team)[0]} ×</button>` : nothing}
              ${group ? html`<button @click=${() => change('shelf', '')}>${group.label} ×</button>` : nothing}
              ${selected.size ? html`<button @click=${() => { selected.clear(); draw() }}>Clear comparison</button>` : nothing}
              <span>Saved catalog · Hosted runs need your own key and may cost money.</span>
            </div>
            ${results}
          </div>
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
    const entries = rows.filter((r) => selected.has(r.id))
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
                <p>${r.category} · ${r.kind === 'unspecified' ? 'Unclassified' : r.kind} · ${r.license}</p>
                <div class="compare-schema">Loading schema…</div>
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
      } catch (e) {
        if (box.ticket === ticket) render('Schema unavailable. ' + e.message, box)
      }
    })
  }
  return { contract: 1, version: '1.0.0', index, show }
}
