import { html, render } from 'lit-html'
import { relay, clients } from '../connectors/index.js'
import { promptsFor } from './starter-scenes.js'
import './reference-tabs.css'

function copy(value, label = 'Copy') {
  return html`<button
    type="button"
    @click=${async (e) => {
      const target = e.currentTarget
      try {
        await navigator.clipboard.writeText(value)
        target.textContent = 'Copied'
      } catch {
        window.prompt('Copy this text', value)
      }
      setTimeout(() => (target.textContent = label), 1600)
    }}
  >
    ${label}
  </button>`
}

export function modelExamples(root, { id, model, info, apply }) {
  root.className = 'model-examples'
  const suggested = promptsFor(model)
  const examples = suggested.length ? suggested : [{ scene: 'studio-arc', prompt: '' }]
  const clean = Object.fromEntries(
    Object.entries(model.input.properties || {})
      .map(([key, field]) => [key, field.default])
      .filter(
        ([k, v]) =>
          typeof v === 'boolean' ||
          typeof v === 'number' ||
          (typeof v === 'string' && !/url|file|image|token|secret|key|prompt/i.test(k) && v.length <= 70),
      ),
  )
  const card = ({ scene, prompt }, i) => {
    const data = prompt ? { ...clean, prompt } : clean
    const json = JSON.stringify(data, null, 2)
    return html`<article>
      <button class="ex-use" type="button" @click=${() => apply(data)} aria-label=${'Try example ' + (i + 1)}>
        <img loading="lazy" src=${'./studio-art/' + scene + '.jpg'} alt="" /><small
          >Studio illustration</small
        >
        <span>${prompt || 'Start with the model defaults'}</span>
      </button>
      <div>
        ${copy(prompt || json, 'Copy')}<button type="button" @click=${() => apply(data)}>
          Try in Playground ↗
        </button>
      </div>
      <details>
        <summary>Input JSON</summary>
        <pre>${json}</pre>
        ${copy(json, 'Copy JSON')}
      </details>
    </article>`
  }
  render(
    html`<h2>Examples <small>${examples.length}</small></h2>
      <div class="ex-grid">${examples.map(card)}</div>
      <p>
        These are original illustrations for exploring a prompt. Review the settings and supply any required
        files before running.
      </p>
      <a href=${info.examples}>Provider examples for ${id} ↗</a>`,
    root,
  )
}

export function modelSetup(root, { id, model, title, info }) {
  root.className = 'model-setup'
  const linkFor = (label) => clients.find(([name]) => name === label)?.[1]
  const available = [
    [
      'ChatGPT',
      'chatgpt',
      linkFor('ChatGPT'),
      'Open the fal integration, connect your account and approve the requested permissions.',
    ],
    [
      'Claude',
      'claude',
      linkFor('Claude'),
      'Open the connector settings, confirm the server address and connect your account.',
    ],
    [
      'Claude Code',
      'claude-code',
      'claude mcp add --transport http --scope user fal ' + relay,
      'Open Claude Code, run /mcp and authenticate the fal connection in your browser.',
    ],
    [
      'Codex CLI',
      'codex-cli',
      'codex mcp add fal --url ' + relay,
      'Run codex mcp login fal and finish sign-in in the browser.',
    ],
    [
      'Cursor',
      'cursor',
      linkFor('Cursor'),
      'Install the integration in your editor and authorize it in the browser.',
    ],
    [
      'Grok Bot',
      'grok-bot',
      linkFor('Grok Bot'),
      'Inspect the requested permissions and connect your account.',
    ],
    [
      'Replit',
      'replit',
      linkFor('Replit'),
      'Review the imported server, then authorize access in your browser.',
    ],
    [
      'Other clients',
      'other-clients',
      relay,
      'Choose a remote server with Streamable HTTP and use browser sign-in.',
    ],
    [
      'OpenFal',
      null,
      '#mcp',
      'Open the local guide, set the path to the installed server and copy the configuration. Local model search needs no key.',
    ],
  ]
  let selected = 2
  const show = () => {
    const [label, slug, target, step] = available[selected]
    const plain = target.startsWith('https://') || target.startsWith('#')
    const doc = slug ? info.mcp + '/' + slug : '#mcp'
    const query = 'Find ' + id + ' and describe its required inputs. Do not create a job.'
    const setup = [label, target, step, query].join('\n\n')
    render(
      html`<h2>${title || id} MCP setup</h2>
        <p>${model.description}</p>
        <p>Look up <code>${id}</code> from your assistant. Hosted generation may incur charges.</p>
        <div class="setup-clients" role="group" aria-label="Choose an assistant">
          ${available.map(
            ([name], i) =>
              html`<button
                aria-pressed=${selected === i}
                @click=${(e) => {
                  selected = i
                  show()
                  e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                }}
              >
                ${name}
              </button>`,
          )}
        </div>
        <section class="setup-guide">
          <header>
            <h3>Connect in ${label}</h3>
            ${copy(setup, 'Copy setup')}<a href=${doc}>Guide ↗</a>
          </header>
          <ol>
            <li>
              <strong>Add the connection</strong> ${
                plain && target !== relay
                  ? html`<a class="button" href=${target}>Open ${label} ↗</a>`
                  : html`<pre>${target}</pre>
                      ${copy(target, 'Copy address or command')}`
              }
            </li>
            <li><strong>${slug ? 'Authorize access' : 'Configure your client'}</strong>${step}</li>
            <li>
              <strong>Check model discovery</strong>
              <p>${query}</p>
              ${copy(query, 'Copy test request')}
            </li>
          </ol>
          <details>
            <summary>Manual setup</summary>
            <p>Remote server with browser authorization</p>
            <code>${relay}</code> ${copy(relay, 'Copy URL')}
            <p>No API key is stored on this page.</p>
          </details>
        </section>
        <p>
          <a href="#connectors">View all connectors</a> · <a href="#mcp">Run the local catalog server</a>
        </p>`,
      root,
    )
  }
  show()
}
