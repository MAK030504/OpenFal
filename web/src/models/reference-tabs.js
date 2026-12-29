import { html, render, nothing } from 'lit-html'
import { relay, clients } from '../connectors/index.js'
import { cliExamples } from '../connectors/profiles.js'
import { remoteSetup } from '../connectors/remote.js'
import { exampleInput } from './request-examples.js'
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
  const textKey = ['text', 'script', 'description'].find((key) => model.input.properties?.[key]?.type === 'string')
  const examples = suggested.length ? suggested : [{ scene: 'studio-arc',
    prompt: textKey ? 'The last ferry leaves the island just before sunset.' : '' }]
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
    const data = prompt ? { ...clean, [suggested.length ? 'prompt' : textKey]: prompt } : clean
    const missing = (model.input.required || []).filter((key) => !Object.hasOwn(data, key))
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
      ${missing.length ? html`<p>Also required in Playground · ${missing.join(', ')}</p>` : nothing}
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

export function modelSetup(root, { id, model, title, info, draft = {} }) {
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
      '#connectors',
      'Enter the installed script path and download the local configuration. Offline discovery needs no key.',
    ],
  ]
  let selected = 2, scope = 'generation'
  const cli = cliExamples(id)
  const lookup = JSON.stringify({ name: 'search_models', arguments: { query: id, limit: 1 } }, null, 2)
  const show = () => {
    const [label, slug, target, step] = available[selected]
    const plain = target.startsWith('https://') || target.startsWith('#')
    const doc = slug ? info.mcp + '/' + slug : '#mcp'
    const query = slug ? 'Find ' + id + ' and describe its required inputs. Do not create a job.' :
      'Use search_models to find ' + id + '. Show its task and any bundled schema. Do not create a job.'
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
                  scope = 'generation'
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
        </section>
        <section class="setup-options">
          <details>
            <summary>${slug ? 'Manual setup' : 'Offline catalog lookup'}</summary>
            ${slug ? remoteSetup(scope, (next) => { scope = next; show() }, copy, id) :
            html`<pre>${lookup}</pre>${copy(lookup, 'Copy local call')}
              <p>For generation, <a href="#mcp">authorize a single model</a> and set a request limit.</p>`}
          </details>
          <details>
            <summary>Advanced · Terminal and request recovery</summary>
            <p><a href="https://github.com/fal-ai-community/genmedia-cli">Install genmedia</a> and set FAL_KEY privately.
              Inspect this model and its price before spending any credits.</p>
            <pre>${cli.inspect}</pre>${copy(cli.inspect, 'Copy checks')}
            <pre>${cli.flags}</pre>${copy(cli.flags, 'Copy input help')}
            ${Object.keys(draft).length ? html`<details>
              <summary>Review my draft before sharing</summary>
              <p>Includes your typed text. Replace any private fields and attachments before use.</p>
              <pre>${JSON.stringify(exampleInput(draft), null, 2)}</pre>
              ${copy(JSON.stringify(exampleInput(draft), null, 2), 'Copy draft JSON')}
            </details>` : nothing}
            <p>For an existing job, set REQUEST_ID to the original ID. Check before retrying. Cancellation may still incur charges.</p>
            <pre>${cli.check}</pre>${copy(cli.check, 'Copy status command')}
            <pre>${cli.download}</pre>${copy(cli.download, 'Copy download command')}
            <pre>${cli.cancel}</pre>${copy(cli.cancel, 'Copy cancellation command')}
            <p>Use <a href="#deployments">Deployments</a> for local endpoints.
              The separate <a href="https://fal.ai/docs/documentation/deployment/deploy-to-production">fal CLI</a>
              deploys serverless apps with an authorized account.</p>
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
