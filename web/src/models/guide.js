import { html, render } from 'lit-html'
const tasks = [
  [
    'Browser',
    'Create two campaign sizes',
    'Choose Campaign sizes, run the graph and download both images. Change the crop and choose Run changes to reuse the render.',
    'workflows',
    'Open Workflows',
  ],
  [
    'Browser',
    'Enhance a photo offline',
    'Drop a small image, choose 3× · Browser AI and press Apply. Compare the detail and download a PNG. The model runs on your device.',
    'tools/image-upscaler',
    'Try the upscaler',
  ],
  [
    'Browser',
    'Compare model inputs',
    'Pick two models for the same task and select Compare. Review their inputs and transfer both into Sandbox.',
    'models',
    'Find models',
  ],
  [
    'Local',
    'Check a GPU before downloading',
    'Pair the runner and choose Test ComfyUI. Check the available memory and review the suggested model terms.',
    'compute',
    'Test a GPU',
  ],
  [
    'Local',
    'Publish a local endpoint',
    'Create a CPU or ComfyUI deployment. Record its name and use the local queue to send a first prompt.',
    'deployments',
    'Set up an endpoint',
  ],
  [
    'Local',
    'Use an agent with the catalog',
    'Download the local MCP configuration. Ask a trusted client to search the index, then connect to your own queue when ready.',
    'connectors',
    'Configure MCP',
  ],
  [
    'Colab',
    'Render in a notebook',
    'Choose a model, review the file sizes and export a notebook. Run the cells in Colab, download the result and bring it back.',
    'colab',
    'Prepare notebook',
  ],
  [
    'API',
    'Review a quote before generation',
    'Choose a model and fill its required fields. Pair your runner with a fal key and use Estimate cost. A render needs separate approval.',
    'detail/fal-ai%2Fflux%2Fschnell',
    'Open Playground',
  ],
  [
    'API',
    'Recover a submitted job',
    'Bring a previous request ID and its endpoint. Check the result before retrying a paid request.',
    'jobs',
    'Visit Queue',
  ],
]
const releases = [
  [
    'Tools',
    'Browser AI and local GPU upscaling',
    'Use a tiled 3× ONNX network in the browser or send an image to a paired ComfyUI with Real-ESRGAN.',
    'tools/image-upscaler',
    'Enlarge this picture',
  ],
  [
    'Models',
    'Model inspection and quotes',
    'See the final response schema, review related models and request an estimate. Focus the result pane for a larger preview.',
    'models',
    'Browse the catalog',
  ],
  [
    'Models',
    'Image and video comparisons',
    'Compare up to four compatible endpoints and reopen a recent comparison from browser storage.',
    'sandbox',
    'Compare models',
  ],
  [
    'Tools',
    'Branching workflows',
    'Run independent branches, send outputs to the editor and reuse unchanged steps.',
    'workflows',
    'Open the graph',
  ],
  [
    'Compute',
    'Notebook preparation',
    'Transfer a prompt and task from Sandbox to the Google GPU notebook.',
    'colab',
    'Prepare notebook',
  ],
  [
    'Compute',
    'Offline discovery for MCP',
    'Search the model snapshot from a trusted client with the bundled stdio server.',
    'connectors',
    'View connector guide',
  ],
]
export function mountLibrary(root, route) {
  const changes = route === 'release-notes',
    entries = changes ? releases : tasks
  let query = '',
    scope = 'All'
  const filters = ['All', ...new Set(entries.map((row) => row[0]))]
  const draw = () => {
    const matches = entries.filter(
      (row) =>
        (scope === 'All' || row[0] === scope) &&
        row.slice(0, 3).join(' ').toLowerCase().includes(query.trim().toLowerCase()),
    )
    render(
      html`<section class="fp-block pg-library">
        <span class="fp-label">${changes ? 'Release notes · 29 December 2026' : 'Learn · OpenFal'}</span>
        <h1>${changes ? 'Changelog' : 'Start building'}</h1>
        <div class="pg-row">
          <input
            type="search"
            placeholder="Search"
            aria-label="Search articles"
            .value=${query}
            @input=${(e) => {
              query = e.target.value
              draw()
            }}
          />
          ${filters.map(
            (label) =>
              html`<button
                aria-pressed=${scope === label}
                @click=${() => {
                  scope = label
                  draw()
                }}
              >
                ${label}
              </button>`,
          )}
        </div>
        <p role="status">${matches.length} ${matches.length === 1 ? 'article' : 'articles'}</p>
        ${matches.map(
          ([kind, title, body, path, action]) =>
            html` <article>
              <span>${kind}</span>
              <div>
                <h3>${title}</h3>
                <p>${body}</p>
              </div>
              <a class="fp-btn" href=${'#' + path}>${action} ↗</a>
            </article>`,
        )}
        <a class="fp-btn" href=${changes ? '#models' : '#release-notes'}
          >${changes ? 'Browse models' : 'Changelog'} →</a
        >
      </section>`,
      root,
    )
  }
  draw()
}
