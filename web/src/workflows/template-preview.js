import { html, render, nothing } from 'lit-html'
import { fileData } from '../console/file-data.js'
import { db, download } from '../console/store.js'
import { pairPictures } from './pair.js'
import { example } from './template-samples.js'

export function previewPanel(host, item, open) {
  const sources = [null, null],
    names = [],
    pending = [false, false],
    selected = [0, 0]
  let preview,
    issue = '',
    working = false,
    animate = false,
    mode = 'stream',
    lang = 'JavaScript',
    copied = '',
    revision = 0
  const graph = structuredClone(item.graph)
  const prompt = graph.nodes.find((n) => n.type === 'prompt')
  async function pick(event, index) {
    const file = event.currentTarget.files[0]
    if (!file) return
    const ticket = ++selected[index]
    ++revision
    pending[index] = true
    issue = ''
    preview = undefined
    sources[index] = null
    names[index] = ''
    show()
    try {
      const data = await fileData(file, 4)
      if (ticket !== selected[index]) return
      sources[index] = data
      names[index] = file.name
      if (sources.every(Boolean)) {
        const composing = revision
        const image = await pairPictures(...sources)
        if (composing === revision) preview = image
      }
    } catch (e) {
      if (ticket !== selected[index]) return
      issue = e.message
      event.target.value = ''
    } finally {
      if (ticket === selected[index]) {
        pending[index] = false
        show()
      }
    }
  }
  async function start() {
    if (!prompt.prompt.trim()) {
      issue = 'Write a motion prompt.'
      show()
      return
    }
    working = true
    issue = ''
    show()
    const rows = sources.map((data, i) => ({
      id: crypto.randomUUID(),
      at: Date.now(),
      data,
      name: names[i],
      folder: 'Templates',
      tags: '',
    }))
    try {
      await db.transaction('rw', db.assets, () => db.assets.bulkAdd(rows))
      graph.nodes.filter((n) => n.type === 'asset').forEach((n, i) => (n.model = rows[i].id))
      if (host.isConnected) open(graph)
    } catch {
      issue = 'Could not save both images. Check free space and try again.'
    } finally {
      working = false
      show()
    }
  }
  const exportInput = () => {
    const data = { images: sources, animate, prompt: prompt.prompt.trim() }
    if (!data.prompt) {
      issue = 'Write a motion prompt.'
      show()
      return
    }
    download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'pair.json')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(example(mode, lang))
      copied = 'Copied'
    } catch {
      copied = 'Select code to copy'
      const r = document.createRange()
      r.selectNodeContents(host.querySelector('code'))
      getSelection().removeAllRanges()
      getSelection().addRange(r)
    }
    show()
  }
  function show() {
    render(
      html` <div class="tp-panel">
          <div class="tp-line">
            <h2>Workflow</h2>
            <a class="tp-btn" href="#workflows/pair">Try</a>
          </div>
          <div class="tp-preview">
            <div class="tp-flow" aria-label="Workflow steps">
              <b>2 pictures</b><i>→</i><b>Compose</b><i>→</i><b>Wan 2.1</b><i>→</i><b>MP4</b>
            </div>
            ${preview ? html`<img class="tp-still" alt="Combined first frame" src=${preview} />` : nothing}
            <div class="tp-files">
              ${['Left photo', 'Right photo'].map(
                (label, i) =>
                  html` <label
                    ><input
                      type="file"
                      ?disabled=${working}
                      aria-label=${label}
                      accept="image/png,image/jpeg,image/webp"
                      @change=${(e) => pick(e, i)}
                    />
                    ${sources[i] ? html`<img src=${sources[i]} alt="" />` : nothing}
                    <span>${pending[i] ? 'Loading…' : names[i] || '+ ' + label}</span></label
                  >`,
              )}
            </div>
            <small>Use photos you have permission to animate. PNG, JPEG or WebP up to 4 MiB each.</small>
            ${
              preview
                ? html`<label
                      >Motion<textarea
                        aria-label="Motion prompt"
                        rows="2"
                        maxlength="2000"
                        .value=${prompt.prompt}
                        @input=${(e) => (prompt.prompt = e.target.value)}
                      ></textarea>
                    </label>
                    <div class="tp-actions">
                      <a class="tp-btn" href=${preview} download="frame.png">Save frame</a>
                      <button class="tp-btn tp-primary" ?disabled=${working} @click=${start}>
                        Open with both photos
                      </button>
                    </div>`
                : html`<a class="tp-btn tp-primary" href="#workflows/pair">Open the editor</a>`
            }
            <small>Preview in the browser. Animation runs on your connected computer.</small>
            <span role="status">${working || pending.some(Boolean) ? 'Preparing pictures…' : issue}</span>
          </div>
        </div>
        <div class="tp-panel tp-endpoint">
          <div class="tp-line"><h2>Local API</h2></div>
          <div class="tp-code">
            <p>
              Choose both pictures above and save the private input file. Run the example in a new folder with
              your local runner’s STUDIO_TOKEN set. It writes frame.png and, if enabled, clip.mp4.
            </p>
            <div class="tp-actions">
              <button class="tp-btn" ?disabled=${!preview} @click=${exportInput}>Save pair.json</button>
              <label
                ><input type="checkbox" .checked=${animate} @change=${(e) => (animate = e.target.checked)} />
                Animate with installed Wan</label
              >
            </div>
            <div class="tp-tabs">
              ${['stream', 'queue'].map(
                (key) =>
                  html`<button
                    aria-pressed=${mode === key}
                    @click=${() => {
                      mode = key
                      copied = ''
                      show()
                    }}
                  >
                    ${key === 'stream' ? 'Stream' : 'Queue'}
                  </button>`,
              )}
            </div>
            <div class="tp-tabs">
              ${['JavaScript', 'Python', 'cURL'].map(
                (key) =>
                  html`<button
                    aria-pressed=${lang === key}
                    @click=${() => {
                      lang = key
                      copied = ''
                      show()
                    }}
                  >
                    ${key === 'Python' ? 'Python (async)' : key}
                  </button>`,
              )}
            </div>
            <div class="tp-sample">
              <button class="tp-btn" @click=${copy} aria-label="Copy code">${copied || 'Copy'}</button>
              <pre><code>${example(mode, lang)}</code></pre>
            </div>
          </div>
        </div>`,
      host,
    )
  }
  show()
}
