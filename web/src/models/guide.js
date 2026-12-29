import { html, render, nothing } from 'lit-html'
import { live } from 'lit-html/directives/live.js'
import './release-notes.css'

const entries = [
  [
    'Tools',
    'Enlarge photos on your computer',
    'Compare your photo with the enlarged version before saving it. Use the browser model or connect a local graphics processor.',
    'tools/image-upscaler',
    'Open the upscaler',
  ],
  [
    'Models',
    'Review models before spending',
    'Filter the catalog by provider and task. Check what each model needs and request a cost estimate with your own provider key.',
    'models',
    'Browse the catalog',
  ],
  [
    'Models',
    'Compare image and video results',
    'Try up to four models on one idea. Save the comparison in this browser to revisit it later.',
    'sandbox',
    'Compare models',
  ],
  [
    'Tools',
    'Make several sizes in a single workflow',
    'Use separate branches to crop a picture for different formats. When you change a crop, reuse the earlier steps.',
    'workflows',
    'Open Workflows',
  ],
  [
    'Compute',
    'Prepare a notebook for Google Colab',
    'Carry a description and a task from Sandbox into a notebook. Run it in your own Google account and import the result.',
    'colab',
    'Prepare notebook',
  ],
  [
    'Compute',
    'Search from your chat app',
    'Connect a compatible assistant to OpenFal with MCP. Search the local catalog without an account.',
    'connectors',
    'Connect an assistant',
  ],
]
const scopes = ['All', ...new Set(entries.map(([scope]) => scope))]

export function mountLibrary(root) {
  const initial = new URLSearchParams(location.hash.split('/')[1])
  let query = initial.get('q') || ''
  let scope = scopes.includes(initial.get('scope')) ? initial.get('scope') : 'All'

  function update(text, category) {
    query = text
    scope = category
    const params = new URLSearchParams()
    if (scope !== 'All') params.set('scope', scope)
    if (query) params.set('q', query)
    history.replaceState(null, '', '#release-notes' + (params.size ? '/' + params : ''))
    draw()
  }

  function draw() {
    const words = query.toLowerCase().trim().split(/\s+/)
    const matches = entries.filter(([category, title, body, , action]) => {
      if (scope !== 'All' && scope !== category) return false
      const text = [category, title, body, action].join(' ').toLowerCase()
      return words.every((word) => text.includes(word))
    })
    render(
      html`<section class="fp-block pg-library">
        <span class="fp-label">OpenFal release notes · <time datetime="2026-12-29">29 December 2026</time></span>
        <h1>Changelog</h1>
        <div class="pg-row">
          <input
            type="search"
            placeholder="Search updates"
            aria-label="Search articles"
            .value=${live(query)}
            @input=${(e) => update(e.target.value, scope)}
          />
          <div role="group" aria-label="Filter updates">
            ${scopes.map((label) => html`<button
              aria-pressed=${scope === label}
              @click=${() => update(query, label)}
            >${label}</button>`)}
          </div>
        </div>
        <div class="release-total">
          <p role="status">${matches.length
            ? matches.length + (matches.length === 1 ? ' update' : ' updates')
            : 'No updates match. Try a different term or clear the filters.'}</p>
          ${scope !== 'All' || query
            ? html`<button @click=${() => {
                update('', 'All')
                root.querySelector('input').focus()
              }}>Clear filters</button>`
            : nothing}
        </div>
        ${matches.map(([kind, title, body, path, action]) => html`
          <article>
            <span>${kind}</span>
            <div>
              <h3>${title}</h3>
              <p>${body}</p>
            </div>
            <a class="fp-btn" href=${'#' + path}>${action} ↗</a>
          </article>
        `)}
        <a class="fp-btn" href="#models">Browse models →</a>
      </section>`,
      root,
    )
  }
  draw()
}
