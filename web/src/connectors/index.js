import { html, render } from 'lit-html'
import { download } from '../console/store.js'
import './style.css'

const docs = 'https://fal.ai/docs/documentation/setting-up/mcp'
export const relay = 'https://mcp.fal.ai/mcp-relay'
export const clients = [
  ['OpenFal', '#mcp'],
  ['ChatGPT', 'https://chatgpt.com/plugins/fal'],
  [
    'Claude',
    'https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=fal&connectorUrl=' +
      encodeURIComponent(relay),
  ],
  ['Cursor', 'https://cursor.com/marketplace/fal'],
  ['Grok Bot', 'https://x.ai/bot/plugin/78546892'],
  [
    'Replit',
    'https://replit.com/integrations?mcp=' +
      encodeURIComponent(btoa(JSON.stringify({ displayName: 'fal', baseUrl: relay }))),
  ],
  ['Coding agents', docs],
  ['Any MCP client', docs],
]
const cards = [
  [
    'Discover models',
    'Search by name, task or tag in the offline catalog. Review model inputs before you use a provider.',
    '#models',
  ],
  [
    'Check a price',
    'Select matching models and request a quote in Sandbox with a configured fal key.',
    '#sandbox',
  ],
  [
    'Deploy locally',
    'Choose a CPU preview or a ComfyUI checkpoint. Give the endpoint a name to use in your chat.',
    '#deployments',
  ],
  [
    'Inspect a result',
    'Copy a local job ID and ask your client to retrieve the image. The queue also shows failed jobs.',
    '#local',
  ],
]
const examples = [
  ['search_models', { query: 'portrait', category: 'text-to-image', limit: 3 }],
  ['endpoints', {}],
  ['submit', { name: 'landscape', prompt: 'Snow on tall pines at sunrise', seed: 27 }],
  ['result', { id: '<job id returned by submit>' }],
]
export const guideQuestions = [
  [
    'Does this run on GitHub Pages?',
    'You can explore this guide, prepare a configuration and use browser tools here. A desktop MCP client launches the local Node process on your computer.',
  ],
  [
    'What can I do without a GPU?',
    'Search the catalog with no credentials. Pair a runner and deploy a CPU endpoint to render procedural landscapes. Local AI generation requires ComfyUI and a checkpoint.',
  ],
  [
    'Which tools can spend money?',
    'The bundled MCP server searches offline and uses local endpoints. Hosted fal connectors use a separate service and may incur fees. Keep provider keys and the runner token private.',
  ],
  [
    'How do I disconnect?',
    'Remove the connector in your client and stop its local process. Restart the runner to revoke its temporary pairing token. Manage any hosted authorization separately in your account.',
  ],
]
export function mountGuide(root) {
  let current = 0,
    path = '/absolute/path/OpenFal/runtime/mcp.mjs',
    message = '',
    example = 0
  const validPath = () => /^(?:[A-Za-z]:[\\/]|\/)(?:[^\r\n]*[\\/])?runtime[\\/]mcp\.mjs$/.test(path)
  const config = () => JSON.stringify({ mcpServers: { openfal: { command: 'node', args: [path] } } }, null, 2)
  const call = () => JSON.stringify({ name: examples[example][0], arguments: examples[example][1] }, null, 2)
  const choose = (i, jump = false) => {
    current = i
    message = ''
    draw()
    if (jump) root.querySelector('.mc-setup').scrollIntoView()
  }
  const copy = async (value) => {
    try {
      await navigator.clipboard.writeText(value)
      message = 'Copied.'
    } catch {
      message = 'Copy the text directly from the panel.'
    }
    draw()
  }
  const tabs = (jump) =>
    clients.map(
      ([label], i) =>
        html`<button aria-pressed=${current === i} @click=${() => choose(i, jump)}>${label}</button>`,
    )
  const draw = () => {
    const [label, url] = clients[current]
    render(
      html`
        <div class="fp-hero mc-hero">
          <div class="mc-poster" aria-hidden="true"><i></i><i></i><i></i><span></span><b></b></div>
          <div class="fp-copy">
            <span>OpenFal MCP</span>
            <h1>Create with<br />OpenFal MCP<br />inside your chat.</h1>
            <p>Search the catalog from your agent. Render a first image with your own local endpoint.</p>
            <button class="fp-btn" @click=${() => choose(0, true)}>Set up OpenFal</button>
            <button class="fp-btn" @click=${() => choose(1, true)}>Hosted connections ↗</button>
          </div>
          <div class="mc-rail"><span>Choose an app to connect</span>${tabs(true)}</div>
        </div>
        <section class="fp-block mc-setup">
          <h2>Connect OpenFal to your app</h2>
          <p>
            Run the local server on your device or follow a provider’s setup instructions for a hosted
            connector.
          </p>
          <div class="mc-tabs">${tabs(false)}</div>
          <div class="mc-guide">
            ${
              current === 0
                ? html`
                    <div>
                      <h3>Set up the local server</h3>
                      <ol>
                        <li>Run <code>npm ci --prefix runtime</code> in your OpenFal folder.</li>
                        <li>
                          Enter the absolute script path and add the configuration to a trusted client with
                          stdio support.
                        </li>
                        <li>
                          Restart your client and try <code>search_models</code>. For generation, deploy a
                          local endpoint and supply <code>STUDIO_TOKEN</code> privately in the client
                          environment.
                        </li>
                      </ol>
                      <a href="#mcp" class="fp-btn">Runner settings →</a>
                    </div>
                    <div>
                      <label
                        >Server script path<input
                          .value=${path}
                          @input=${(e) => {
                            path = e.target.value
                            message = ''
                            draw()
                          }}
                      /></label>
                      <pre>${config()}</pre>
                      <button ?disabled=${!validPath()} @click=${() => copy(config())}>Copy JSON</button>
                      <button
                        ?disabled=${!validPath()}
                        @click=${() => download(new Blob([config()], { type: 'application/json' }), 'openfal-mcp.json')}
                      >
                        Download config
                      </button>
                      <p>
                        ${validPath() ? 'Contains only the script path and Node command. Never paste credentials here.' : 'Enter the absolute path to runtime/mcp.mjs.'}
                      </p>
                      <span role="status">${message}</span>
                    </div>
                  `
                : html` <div>
                      <h3>Hosted fal · ${label}</h3>
                      <ol>
                        <li>Open the provider’s connector or setup guide.</li>
                        <li>Review the account permissions and charges before authorizing the connection.</li>
                        <li>Ask your client to list the available models.</li>
                      </ol>
                      <a class="fp-btn" href=${url} target="_blank" rel="noreferrer">Open ${label} setup ↗</a>
                    </div>
                    <div>
                      <h3>Remote server</h3>
                      <pre>${relay}</pre>
                      <button @click=${() => copy(relay)}>Copy URL</button>
                      <p>
                        This connects to fal’s hosted service. Never send a local pairing token to a hosted
                        connector.
                      </p>
                      <span role="status">${message}</span>
                    </div>`
            }
          </div>
          <div class="mc-links">
            <a href="#mcp">MCP server settings ↗</a><a href=${docs}>Hosted setup guide ↗</a
            ><a href="https://github.com/imagine-art/OpenFal/issues">OpenFal support ↗</a>
          </div>
        </section>
        <section class="fp-block">
          <h2>What your agent can do<br />with OpenFal</h2>
          <div class="mc-cards">
            ${cards.map(
              ([title, body, href]) =>
                html`<a href=${href}
                  ><h3>${title} ↗</h3>
                  <p>${body}</p></a
                >`,
            )}
          </div>
        </section>
        <section class="fp-block">
          <h2>Try a local tool</h2>
          <div class="mc-guide">
            <div>
              <h3>Examples</h3>
              <p>
                Choose a tool to inspect its arguments. Use your own endpoint name or job ID. Copying an
                example does not run it.
              </p>
              ${examples.map(
                ([name], i) =>
                  html`<button
                    aria-pressed=${example === i}
                    @click=${() => {
                      example = i
                      message = ''
                      draw()
                    }}
                  >
                    ${name}
                  </button>`,
              )}
            </div>
            <div>
              <pre>${call()}</pre>
              <button
                @click=${async (e) => {
                  const b = e.currentTarget
                  try {
                    await navigator.clipboard.writeText(call())
                    b.textContent = 'Copied'
                  } catch {
                    b.textContent = 'Select the example to copy'
                  }
                  setTimeout(() => (b.textContent = 'Copy example'), 1600)
                }}
              >
                Copy example
              </button>
            </div>
          </div>
        </section>
      `,
      root,
    )
  }
  draw()
}
