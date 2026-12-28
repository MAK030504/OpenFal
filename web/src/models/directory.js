import { modes } from '../sandbox/engine.js'
import { sections, labs, byLab, shortcuts, labLinks, collectionRows, cover } from './collections.js'
import { html, render, nothing } from 'lit-html'
import './directory.css'

const route = (id) => '#detail/' + encodeURIComponent(id)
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
      sort: 'Trending',
      saved: '',
      capability: '',
      tag: '',
      lab: '',
      collection: '',
      view: 'grid',
      size: '24',
    }
    const state = {
      ...defaults,
      ...Object.fromEntries([...params].filter(([k]) => Object.hasOwn(defaults, k))),
    }
    const group = sections.find((s) => s.slug === state.collection)
    const lab = labs.find(([, slug]) => slug === state.lab)
    const data = group ? collectionRows(group, rows) : lab ? rows.filter((r) => byLab(r.id, state.lab)) : rows
    const options = ['12', '24', '48', '96']
    if (!options.includes(state.size)) state.size = '24'
    let max = Number(state.size)
    const change = (k, v) => {
      state[k] = v
      max = Number(state.size)
      const query = new URLSearchParams(
        Object.entries(state).filter(([key, value]) => value && value !== defaults[key]),
      )
      history.replaceState(null, '', '#models' + (query.size ? '/' + query : ''))
      draw()
    }
    const filter = (label, k, items, prefix = '') =>
      html`<select aria-label=${label} @change=${(e) => change(k, e.target.value)}>
        ${items.map((v) => html`<option value=${v} ?selected=${state[k] === v}>${v ? prefix + v : label}</option>`)}
      </select>`
    const capabilities = ['Image', 'Video', 'Audio', '3D', 'Text', 'JSON', 'Worlds', 'Training', 'Workflows']
    function isCap(r, name) {
      const type = r.category.toLowerCase()
      if (name === 'Audio') return /audio|speech/.test(type.split('-to-').at(-1))
      if (name === 'Text') return ['llm', 'vision', 'speech-to-text'].includes(type) || type.endsWith('text')
      if (name === 'Workflows') return type === 'workflow'
      if (name === 'Training') return r.kind === 'training'
      return type.endsWith(name.toLowerCase())
    }
    const tags = [...new Set(data.flatMap((r) => r.tags || []))].sort()
    const controls = html`<h2>Capability</h2>
      ${capabilities.map(
        (name) =>
          html`<button
            data-cap=${name}
            @click=${() => change('capability', state.capability === name ? '' : name)}
          >
            <span>${name}</span><small>${data.filter((r) => isCap(r, name)).length}　›</small>
          </button>`,
      )}`
    const draw = () => {
      const terms = state.q.toLowerCase().trim().split(/\s+/)
      const matches = data.filter(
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
      const shown = matches.slice(0, max)
      render(
        html` <div class="finder">
            <span aria-hidden="true">⚲</span
            ><input
              aria-label="Search all models"
              placeholder="Search by model, task, category and more"
              type="search"
              .value=${state.q}
              @input=${(e) => change('q', e.target.value)}
            />
          </div>
          <div class="model-shortcuts">${shortcuts}</div>
          ${
            state.lab === 'all'
              ? html`<h1>Model Labs</h1>
                  ${labLinks()}`
              : nothing
          }
          ${group || lab ? html`<h1>${group?.label || lab[0]}</h1>` : nothing}
          <div class="directory-grid">
            <aside class="directory-search">
              <button aria-pressed=${!!state.saved} @click=${() => change('saved', state.saved ? '' : '1')}>
                ★ Favorites only
              </button>
              ${controls} ${filter('All tags', 'tag', ['', ...tags])}
              ${filter('All categories', 'category', ['', ...choices(data, 'category')])}
              ${filter('All licenses', 'license', ['', ...choices(data, 'license')])}
              ${filter('All types', 'kind', ['', ...choices(data, 'kind')])}
              <button
                @click=${() => {
                  history.replaceState(null, '', '#models')
                  show(root)
                }}
              >
                Reset
              </button>
              <a href="#explore">← Explore</a>
            </aside>
            <div>
              <div class="directory-tools">
                <button
                  aria-label="List"
                  aria-pressed=${state.view === 'list'}
                  @click=${() => change('view', 'list')}
                >
                  ☷
                </button>
                <button
                  aria-label="Grid"
                  aria-pressed=${state.view !== 'list'}
                  @click=${() => change('view', 'grid')}
                >
                  ⊞
                </button>
                ${selected.size ? html`<button class="black" ?disabled=${selected.size < 2} @click=${() => compare(root, rows)}>Compare (${selected.size}/4)</button>` : nothing}
                <span role="status"
                  >Showing ${shown.length} of ${matches.length.toLocaleString('en-US')} results</span
                >
                ${filter('Per page', 'size', options, 'Per page　')}
                ${filter('Sort by', 'sort', ['Trending', 'Newest', 'Name'], 'Sort　')}
              </div>
              <div class="result-grid" data-view=${state.view}>
                ${shown.map(
                  (r) =>
                    html`<article>
                      <a class="modelcard" href=${route(r.id)}>
                        ${cover(r)}
                        <strong>${r.id}</strong><span>${r.title}</span>
                        <small>${(r.tags || []).slice(0, 3).join(' · ')}</small>
                        <small>${r.category} · ${r.kind}</small></a
                      >
                      <div>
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
                      </div>
                    </article>`,
                )}
              </div>
              ${!matches.length ? html`<p>No results. Try a different search or reset your filters.</p>` : nothing}
              ${
                matches.length > max
                  ? html`<button
                      class="directory-more"
                      @click=${() => {
                        max += Number(state.size)
                        draw()
                      }}
                    >
                      Show more
                    </button>`
                  : nothing
              }
            </div>
          </div>
          <dialog aria-label="Compare models" class="schema-compare"></dialog>`,
        root,
      )
      for (const b of root.querySelectorAll('.model-save')) favorite(b.dataset.id, b, draw)
      for (const b of root.querySelectorAll('[data-cap]'))
        b.setAttribute('aria-pressed', String(b.dataset.cap === state.capability))
    }
    draw()
  }
  function compare(root, rows) {
    const dialog = root.querySelector('dialog')
    const entries = rows.filter((r) => selected.has(r.id))
    const category = entries[0]?.category
    const compatible =
      Object.hasOwn(modes, category) && entries.every((x) => x.category === category && x.kind !== 'training')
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
            : html`<p>To run these together, choose models for the same image or video task.</p>`
        }
        <div class="compare-columns">
          ${entries.map(
            (r) =>
              html`<section>
                <h3>${r.title}</h3>
                <code>${r.id}</code>
                <p>${r.category} · ${r.license}</p>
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
