import { html, render, nothing } from 'lit-html'
import { keyed } from 'lit-html/directives/keyed.js'
import { download } from '../console/store.js'
import { copy, copyText } from '../models/reference-copy.js'
import { exampleCall, localConfig } from './config.js'
import { profiles, relay } from './profiles.js'
import { remoteSetup } from './remote.js'
import './style.css'

const docs = 'https://fal.ai/docs/documentation/setting-up/mcp'
export { relay }
const askToConnect = 'Ask your assistant to add the fal connection using the address shown here.'
export const clients = [
  ['OpenFal', '#mcp'],
  ['ChatGPT', 'https://chatgpt.com/plugins/fal', 'Install the fal app, then add it to a new chat.'],
  [
    'Claude',
    'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=fal&connectorUrl=' +
      encodeURIComponent(relay),
    'Review the address and add the connector. Enable it in a chat.',
  ],
  ['Cursor', 'https://cursor.com/marketplace/fal', 'Install fal from the marketplace and enable it in Cursor.'],
  ['Grok Bot', 'https://x.ai/bot/plugin/78546892', 'Add the fal plugin to your bot.'],
  [
    'Replit',
    'https://replit.com/integrations?mcp=' +
      encodeURIComponent(btoa(JSON.stringify({ displayName: 'fal', baseUrl: relay }))),
    'Add the integration, then open the project where you want to use it.',
  ],
  ['Muse', docs + '/chat-agents', askToConnect],
  ['Devin', docs, 'Follow the coding agent setup for Devin Desktop.'],
  ['Instinct', docs + '/chat-agents', askToConnect],
  ['Coding agents', docs, 'Choose your editor in the setup guide. Follow its instructions to add fal.'],
  ['Any MCP client', docs + '/other-clients', 'Use the remote server option. Enter the address shown here.'],
]
const commands = {
  'Claude Code': 'claude mcp add --transport http --scope user fal ' + relay,
  'Codex CLI': 'codex mcp add fal --url ' + relay,
}
const cards = [
  ['Choose a model', 'Compare the pictures, video or sound each model can make.', '#models'],
  ['Check the cost', 'Get an estimate in Sandbox with your own fal key before running anything.', '#sandbox'],
  ['Set up a local model', 'Give a landscape renderer or an installed image model a name to use in chat.', '#deployments'],
  ['Find an image', 'See which jobs finished and copy a job ID to open a result in your assistant.', '#local'],
]
const tools = ['search_models', 'endpoints', 'submit', 'result']
const checkPrompt = 'Show me three models for illustrated portraits. Only search. Do not generate anything.'

export function mountGuide(root) {
  let current = 0,
    path = '',
    scope = 'generation',
    message = '',
    tool = tools[0]
  const fields = {
    query: 'illustration',
    endpoint: 'landscape',
    prompt: 'Snow on tall pines at sunrise',
    seed: '27',
    id: '',
  }
  const choose = (i, jump = false) => {
    current = i
    scope = 'generation'
    message = ''
    draw()
    if (jump) {
      root.querySelector('.mc-tabs [aria-pressed=true]').focus({ preventScroll: true })
      root.querySelector('.mc-setup').scrollIntoView()
    }
  }
  const tabs = (jump) =>
    clients.map(
      ([label], i) => html`<button aria-pressed=${current === i} @click=${() => choose(i, jump)}>${label}</button>`,
    )
  const save = () => {
    const value = localConfig(path)
    if (!value) return
    try {
      download(new Blob([value], { type: 'application/json' }), 'openfal-mcp.json')
      message = 'Check your downloads for openfal-mcp.json.'
    } catch {
      message = 'The download could not start. Use Copy JSON and paste it into your client.'
    }
    draw()
  }
  const local = (config) => html`
    <div>
      <h3>Connect this computer</h3>
      <p>Search the saved catalog without an account. For images, first <a href="#deployments">set up a local model</a>.</p>
      <ol>
        <li>Install OpenFal on the same computer as your chat app.</li>
        <li>Copy the full path to its server script into the form.</li>
        <li>Add the generated settings to your chat app, then restart it and try the search below.</li>
      </ol>
      <details>
        <summary>Advanced · installation and pairing</summary>
        <p>Run <code>npm ci --prefix runtime</code> in the OpenFal folder. Use a trusted MCP client with
          stdio support. Merge the OpenFal entry with your existing server list.</p>
        <p>To limit a client to one deployment, use <a href="#mcp">SDK access</a> and its scoped configuration.
          Keep your token private. The settings on this page are for local catalog search.</p>
      </details>
      <a href="#mcp" class="fp-btn">Runner settings →</a>
    </div>
    <div>
      <h3>Advanced · local settings</h3>
      <label>Server script path
        <input
          placeholder="Full path to runtime/mcp.mjs"
          autocomplete="off" spellcheck="false"
          aria-describedby="mc-path-help"
          aria-invalid=${Boolean(path && !config)}
          .value=${path}
          @input=${(e) => {
            path = e.target.value
            message = ''
            draw()
          }}
        />
      </label>
      <p id="mc-path-help">
        ${config
          ? 'Only the path and Node command are included. Check that the file exists on your computer.'
          : 'Enter the full path to runtime/mcp.mjs in your OpenFal folder. Do not enter a password or key.'}
      </p>
      ${config ? html`<pre>${config}</pre>` : nothing}
      ${keyed(config, html`<button ?disabled=${!config} @click=${(e) => copyText(e.currentTarget, config)}>Copy JSON</button>`)}
      <button ?disabled=${!config} @click=${save}>Download config</button>
      <p role="status">${message}</p>
    </div>`
  const hosted = ([label, url, step]) => html`
    ${scope === 'generation' ? html`<div>
      <h3>Hosted fal · ${label}</h3>
      <ol>
        <li>${step}</li>
        <li>Sign in to fal in your browser. Review the permissions before you connect.</li>
        <li>Run the search below to check the connection.</li>
      </ol>
      <p>Generating media can cost money. Never send your local pairing token to a hosted service.</p>
      <a class="fp-btn" href=${url} target="_blank" rel="noreferrer">Open ${label} setup ↗</a>
    </div>` : html`<div>
      <h3>${profiles[scope].label}</h3>
      <p>Use the manual connection settings in a compatible app. Keep credentials and local pairing tokens out of chat.</p>
      <a class="fp-btn" href=${profiles[scope].guide} target="_blank" rel="noreferrer">Open setup guide ↗</a>
    </div>`}
    <div>
      <h3>Advanced · manual connection</h3>
      ${remoteSetup(scope, (next) => { scope = next; draw() },
        (value, title) => keyed(value, copy(value, title)))}
      ${scope === 'generation' ? html`<p>Use Streamable HTTP with OAuth sign-in. No key is needed for this connection.</p>` : nothing}
      ${scope === 'generation' && label === 'Coding agents' ? html`
        <details><summary>Commands for your coding assistant</summary>
          ${Object.entries(commands).map(([app, command]) => html`
            <p>${app}</p><pre>${command}</pre>${copy(command, 'Copy ' + app + ' command')}
          `)}
        </details>` : nothing}
    </div>`
  const field = (key, label, length) => html`
    <label>${label}
      <input maxlength=${length} .value=${fields[key]} @input=${(e) => {
        fields[key] = e.target.value
        draw()
      }} />
    </label>`
  const example = (call) => html`
    <section class="fp-block">
      <h2>Prepare a local request</h2>
      <div class="mc-guide">
        <div>
          <h3>Advanced · local tool examples</h3>
          <p>Choose a tool and edit its inputs. Copying a request does not run it.</p>
          ${tools.map((name) => html`
            <button aria-pressed=${tool === name} @click=${() => {
              tool = name
              draw()
            }}>${name}</button>
          `)}
          ${tool !== 'search_models'
            ? html`<p>Requires a local runner on port 8789 and <code>STUDIO_TOKEN</code> in your client's
                private environment. For a token limited to one deployment, use the
                <a href="#mcp">SDK examples</a>.</p>`
            : html`<p>Find up to three matching picture models. No connection to a provider is needed.</p>`}
          ${tool === 'search_models' ? field('query', 'Search term', 180) : nothing}
          ${tool === 'endpoints' ? html`<p>List the available local models and their names.</p>` : nothing}
          ${tool === 'submit' ? html`
            <p>Replace the example name with one from <a href="#deployments">your deployments</a>.</p>
            ${field('endpoint', 'Deployment name', 48)}
            ${field('prompt', 'Picture description', 1500)}
            ${field('seed', 'Seed (optional)', 10)}
          ` : nothing}
          ${tool === 'result' ? html`
            <p>Copy the ID from a submitted job in your <a href="#local">local queue</a>.</p>
            ${field('id', 'Job ID', 36)}
          ` : nothing}
        </div>
        <div>
          ${call ? html`<pre>${call}</pre>`
            : html`<p role="status">${tool === 'result'
              ? 'Enter the full job ID to prepare this request.'
              : 'Enter a description and a deployment name starting with a lowercase letter. Use lowercase letters, numbers or hyphens. Leave the seed blank or enter a whole number from 0 to 2147483647.'}</p>`}
          ${keyed(call, html`<button ?disabled=${!call} @click=${(e) => copyText(e.currentTarget, call)}>Copy example</button>`)}
        </div>
      </div>
    </section>`
  const draw = () => render(
    html`
      <div class="fp-hero mc-hero">
        <div class="mc-poster" aria-hidden="true"><i></i><i></i><i></i><span></span><b></b></div>
        <div class="fp-copy">
          <span>OpenFal MCP</span>
          <h1>Ask your agent<br />to run a model<br />with OpenFal.</h1>
          <p>Find models and make pictures from your chat app. Choose your computer or a paid provider.</p>
          <button class="fp-btn" @click=${() => choose(0, true)}>Set up OpenFal</button>
          <button class="fp-btn" @click=${() => choose(1, true)}>Hosted connections ↗</button>
        </div>
        <div class="mc-rail"><span>Connect an app</span>${tabs(true)}</div>
      </div>
      <section class="fp-block mc-setup">
        <h2>Pick your chat app</h2>
        <p>OpenFal runs locally. Hosted generation requires a fal account and may cost money.</p>
        <div class="mc-tabs">${tabs(false)}</div>
        <div class="mc-guide">${current === 0 ? local(localConfig(path)) : hosted(clients[current])}</div>
        ${scope === 'generation' ? html`<div class="mc-check">
          <h3>Check the connection</h3>
          <p>Paste this into your chat. A working connection should return a list of models.</p>
          <p>${checkPrompt}</p>
          ${copy(checkPrompt, 'Copy test message')}
        </div>` : nothing}
        <div class="mc-links">
          <a href="#mcp">MCP server settings ↗</a><a href=${docs}>Provider connection steps ↗</a>
          <a href="https://github.com/imagine-art/OpenFal/issues">OpenFal support ↗</a>
        </div>
      </section>
      <section class="fp-block">
        <h2>From a chat request<br />to an image</h2>
        <div class="mc-cards">
          ${cards.map(([title, body, href]) => html`<a href=${href}><h3>${title} ↗</h3><p>${body}</p></a>`)}
        </div>
      </section>
      ${example(exampleCall(tool, fields))}
    `,
    root,
  )
  draw()
}
