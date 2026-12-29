import { rate } from './rate.js'
import { html, render, nothing } from 'lit-html'
import { download, exportJSON } from '../console/store.js'
import { apiExamples } from './api-examples.js'
import { copy as copyButton } from './reference-copy.js'
import './api-guide.css'

const sections = [
  ['start', 'First request'],
  ['price', 'Pricing'],
  ['about', 'About'],
  ['install', 'Install the client'],
  ['keys', 'API key'],
  ['submit', 'Submit a request'],
  ['status', 'Check status'],
  ['result', 'Fetch the result'],
  ['input', 'Input'],
  ['output', 'Output'],
  ['types', 'Other types'],
]
function otherTypes(model) {
  const types = new Map()
  function visit(field, key, depth) {
    if (!field || typeof field !== 'object' || depth > 12) return
    if (depth && (field.properties || field.enum)) {
      const name = field.title || key
      if (!types.has(name)) types.set(name, field)
    }
    for (const [child, spec] of Object.entries(field.properties || {})) visit(spec, child, depth + 1)
    if (field.items) visit(field.items, key + ' item', depth + 1)
    for (const variant of ['anyOf', 'oneOf', 'allOf'])
      for (const part of field[variant] || []) visit(part, key, depth + 1)
  }
  visit(model.input, 'Input', 0)
  visit(model.output, 'Output', 0)
  return [...types]
}
export function mountApiGuide(host, { id, title, model, reference, info, apply }) {
  const route = '#detail/' + encodeURIComponent(id)
  host.className = 'reference api-manual'
  const requests = apiExamples(model)
  let example = 0
  const activeSections = sections.filter(([k]) => reference.queue || !['submit', 'status', 'result'].includes(k))
  const types = otherTypes(model)
  let language = reference.languages[0]
  const copy = (s, label = 'Copy code') => copyButton(s, label, 'am-copy')
  const code = (s) =>
    html`<div class="am-code">
      <pre tabindex="0">${s}</pre>
      ${copy(s)}
    </div>`
  const go = (k) => {
    const el = host.querySelector('[data-step="' + k + '"]')
    for (const b of host.querySelectorAll('aside button'))
      b.setAttribute('aria-current', b.dataset.target === k ? 'location' : 'false')
    host.querySelector('aside select').value = k
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'start' })
  }
  const schema = (k, data) =>
    html`<section data-step=${k} tabindex="-1">
      <h2>${k === 'input' ? 'Input' : 'Output'} schema</h2>
      ${
        data
          ? html`<dl>
                ${Object.entries(data.properties || {}).map(
                  ([key, field]) =>
                    html`<dt>
                        <code>${key}</code>
                        <small
                          >${field.type || 'JSON'} ${data.required?.includes(key) ? ' · required' : ''}</small
                        >
                      </dt>
                      <dd>${field.description || field.title || key}</dd>`,
                )}
              </dl>
              <details>
                <summary>View JSON</summary>
                ${code(JSON.stringify(data, null, 2))}
              </details>
              <button
                @click=${() => exportJSON(data, id.replaceAll('/', '-') + '-' + k)}
              >
                Download ${k} schema
              </button>`
          : 'No schema was published.'
      }
    </section>`
  function draw() {
    const { data: input, missing } = requests[example]
    const first = reference.snippet(id, input, language)
    const examples = reference.queue?.(id, input, language)
    const setup =
      language === 'JavaScript'
        ? 'npm install @fal-ai/client'
        : language === 'Python'
          ? 'python -m pip install fal-client'
          : 'curl --version'
    const agent = [
      'Endpoint ' + id,
      info.method,
      info.setup,
      'Public example',
      JSON.stringify(input),
      'Input schema',
      JSON.stringify(model.input),
      'Output',
      JSON.stringify(model.output || {}),
      'Get approval for provider fees before submitting.',
    ].join('\n')
    render(
      html`<aside>
          <select aria-label="Go to API section" @change=${(e) => go(e.target.value)}>
            <option value="" disabled selected>Go to API section</option>
            ${activeSections.map(([k, label]) => html`<option value=${k}>${label}</option>`)}
          </select>
          <small>API reference</small>
          ${activeSections.map(([k, label]) => {
            const group = { install: 'Setup', submit: 'Queue examples', input: 'Schema' }[k]
            return html`${group ? html`<small>${group}</small>` : nothing}
              <button data-target=${k} @click=${() => go(k)}>${label}</button>`
          })}
        </aside>
        <div class="am-container">
          <div class="am-url">
            <code>${info.method}</code>${copy(id, 'Copy ID')}
            <select
              aria-label="Code language"
              @change=${(e) => {
                language = e.target.value
                draw()
              }}
            >
              ${reference.languages.map((l) => html`<option value=${l} ?selected=${language === l}>${l === 'JavaScript' ? 'JavaScript / Node.js' : l}</option>`)}
            </select>
          </div>
          <article>
            <section class="am-first" tabindex="-1" data-step="start">
              <div>
                <small>${rate(id) || model.category || 'Model API'}</small>
                <h2>${title || id}</h2>
                <p>
                  ${model.description || 'Inspect the request schema, then try it with your own account.'}
                </p>
                <p>${info.setup} Provider charges may apply. <button class="am-text" @click=${() => go('install')}>Set up the client ↓</button></p>
                <p>Only public examples appear here. For code with your own files and settings, use the input menu in <a href=${route}>Playground</a>.</p>
                <div class="am-actions">
                  ${copy(agent, 'Copy for agent')}
                  <button
                    class="am-text"
                    @click=${() => download(new Blob([agent], { type: 'text/plain' }), 'llms.txt')}
                  >
                    llms.txt ↓
                  </button>
                  <a href=${route + '/examples'}>Examples ↗</a>
                  <a href=${'#detail/' + encodeURIComponent(id) + '/mcp'}>MCP ↗</a>
                </div>
              </div>
              <div>
                <div class="am-tabs">
                  <strong>First request</strong>${reference.languages.map(
                    (l) =>
                      html`<button
                        aria-pressed=${language === l}
                        @click=${() => {
                          language = l
                          draw()
                        }}
                      >
                        ${l}
                      </button>`,
                  )}
                </div>
                ${requests.length > 1 ? html`<select aria-label="Public example" @change=${(e) => {
                    example = Number(e.target.value)
                    draw()
                  }}>
                  ${requests.map(({ prompt }, i) => html`<option value=${i}>Example ${i + 1} · ${prompt}</option>`)}
                </select>` : nothing}
                ${missing.length ? html`<p class="am-required">Add ${missing.join(', ')} in Playground before running this request.</p>` : nothing}
                ${code(first)}
                <div class="am-actions">
                  <button class="black" @click=${() => apply(input)}>Try in Playground ↗</button>
                  <button @click=${() => exportJSON(input, id.replaceAll('/', '-') + '-example-' + (example + 1))}>Download example JSON</button>
                </div>
              </div>
            </section>
            <section data-step="price" tabindex="-1" class="am-price">
              <h3>Pricing</h3>
              <div>
                ${rate(id) ? html`<strong>${rate(id)}</strong><br />` : nothing}
                <a href=${route}>Estimate the cost of your inputs in Playground ↗</a>
                <p>Quotes require a paired fal key. The provider sets the final price.</p>
              </div>
            </section>
            <section data-step="about" tabindex="-1">
              <h3>About</h3>
              <p>
                ${title || id} · ${model.category || 'Inference'} · ${model.license || 'Check provider terms'}
              </p>
            </section>
            <section data-step="install" tabindex="-1">
              <h2>Setup</h2>
              <h3>Install the client</h3>
              ${code(setup)}
              <p>${language === 'JavaScript' ? 'Save the code as a .mjs file and run it with Node.js.' : language === 'Python' ? 'Run the code with the same Python installation.' : 'Use Bash for these commands.'}</p>
            </section>
            <section data-step="keys" tabindex="-1">
              <h3>API key</h3>
              <p>
                Set FAL_KEY on your backend. Keep it out of browser code, shared files and Git. The example
                below works in a Bash terminal.
              </p>
              <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noreferrer">Get a key from fal ↗</a>
              ${code('read -rsp "fal key: " FAL_KEY && export FAL_KEY')}
            </section>
            ${examples ? html`<section data-step="submit" tabindex="-1">
              <h2>Queue examples</h2>
              <h3>Submit a request</h3>
              <p>
                Use these three steps in sequence instead of repeating the first request. Save the request ID
                before polling. Keep all steps in the same session.
                ${language === 'cURL' ? 'Paste the matching URL from the submission receipt when prompted.' : ''}
              </p>
              ${code(examples.submit)}
            </section>
            <section data-step="status" tabindex="-1">
              <h3>Check status</h3>
              <p>
                Check the same request until it completes. If polling fails, keep the request ID and check with your provider before retrying.
              </p>
              ${code(examples.status)}
            </section>
            <details class="am-cancel">
              <summary>Request cancellation instead</summary>
              <p>Only use this step to stop an unfinished job. The provider can still charge for work already started.</p>
              ${code(examples.cancel)}
            </details>
            <section data-step="result" tabindex="-1">
              <h3>Fetch the result</h3>
              ${code(examples.result)}
            </section>` : nothing}
            ${schema('input', model.input)}${schema('output', model.output)}
            <section data-step="types" tabindex="-1">
              <h2>Other types</h2>
              ${
                types.length
                  ? types.map(
                      ([name, spec]) =>
                        html`<details>
                          <summary>${name}</summary>
                          ${code(JSON.stringify(spec, null, 2))}
                        </details>`,
                    )
                  : 'No nested object types or enumerations were published.'
              }
            </section>
          </article>
        </div>`,
      host,
    )
  }
  draw()
}
