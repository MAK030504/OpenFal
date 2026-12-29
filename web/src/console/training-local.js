import { html, nothing } from 'lit-html'
import { download, saveAsset, when } from './store.js'
import { validateDataset } from './training-data.js'

const base = 'z-image'
const active = (job) => ['training', 'generating', 'stopping'].includes(job?.state)
const setup = html`<details>
  <summary>Advanced · Set up Z-Image on Apple Silicon</summary>
  <p>Use a separate Python 3.13 environment with mflux 0.25.0 and the full
    <a href="https://huggingface.co/Tongyi-MAI/Z-Image" target="_blank" rel="noreferrer">Z-Image base</a>
    (Apache-2.0). These steps require the free uv package manager and about 20.6 GB for model weights,
    plus space for packages and checkpoints. The smaller Turbo installation is incompatible.</p>
  <pre>uv venv --python 3.13 ~/.openfal/trainer
uv pip install --python ~/.openfal/trainer/bin/python3 mflux==0.25.0
~/.openfal/trainer/bin/hf download Tongyi-MAI/Z-Image --revision 04cc4abb7c5069926f75c9bfde9ef43d49423021 --local-dir ~/.openfal/models/z-image --exclude '*.jpg'</pre>
  <p>After installing, choose Check this Mac. Training reads the installed files offline.</p>
</details>`

export function localTraining({ runner, signal, note, handle, root, show, selected, edit }) {
  let inventory, job, timer, chart, pending = false
  const call = (data) => runner.localTrain(data, signal)
  const clear = () => {
    clearTimeout(timer)
    chart?.destroy()
    chart = undefined
  }
  signal.addEventListener('abort', clear)
  async function task(fn) {
    if (pending || signal.aborted) return
    if (!runner.status) return runner.open()
    pending = true
    clearTimeout(timer)
    show()
    try {
      await fn()
    } finally {
      pending = false
      show()
    }
  }
  async function refresh(id) {
    inventory = await call({ action: 'inspect' })
    const key = id || inventory.jobs[0]?.id
    job = key ? await call({ action: 'status', id: key }) : undefined
    if (active(job) && !signal.aborted) timer = setTimeout(() => refresh(job.id).then(show).catch((e) => {
      note(e.message + ' Choose Refresh to reconnect to this job.')
    }), 3000)
  }
  const inspect = handle(() => task(() => refresh(job?.id)))
  function action(type, label, args = {}) {
    return html`<button type="button" ?disabled=${pending} @click=${handle(() => task(async () => {
      if (type === 'delete' && !confirm('Delete this local job, all its pictures, saved progress and trained style?')) return
      if (type === 'deleteDataset' && !confirm('Remove training pictures, captions and their cache from this job? You won’t be able to resume it. Assets stay in your library.')) return
      const value = await call({ action: type, id: job.id, ...args })
      if (type === 'weights' || type === 'checkpoint') {
        if (!(value instanceof Blob) || !value.size) throw Error('Could not read the saved file. Refresh this job.')
        download(value, job.trigger + (type === 'weights' ? '.safetensors' : '-checkpoint.zip'))
      } else await refresh(type === 'delete' ? null : job.id)
    }))}>${label}</button>`
  }
  function controls(draft) {
    const run = handle(async (event) => {
      const permitted = event.target.elements.rights.checked
      await task(async () => {
        const items = selected().map(({ data, caption }) => ({ data, caption }))
        const trigger = draft.trigger.trim()
        validateDataset(items, trigger, permitted)
        if (!draft.prompt.trim()) throw Error('Describe a sample picture.')
        const run = await call({ action:'submit', base, trigger, prompt:draft.prompt, rights:permitted, items, epochs:draft.epochs })
        await refresh(run.id)
      })
    })
    return html`<form class="oc-panel oc-form" @submit=${run}>
      <h3>Z-Image · Train on this Mac</h3>
      <p>Use 3–30 pictures up to 10 MB total. No provider fees. Keep the app running while it learns your style.</p>
      <div class="oc-actions">
        <button type="button" @click=${inspect} ?disabled=${pending}>${inventory ? 'Refresh' : 'Check this Mac'}</button>
        ${inventory && !inventory.installed ? 'Open Advanced for local training setup.' : nothing}
      </div>
      ${setup}
      ${inventory?.installed ? html`<div class="oc-actions">
        <label>Passes over each picture<select @change=${(e) => edit({epochs:Number(e.target.value)})}>
          ${[1,5,10,20,50].map((n) => html`<option ?selected=${draft.epochs === n}>${n}</option>`)}
        </select></label>
        <label>Sample description<input .value=${draft.prompt} maxlength="900" @input=${(e) => edit({prompt:e.target.value})}></label>
        <label><input type="checkbox" name="rights">I have permission to train on these pictures.</label>
        <button type="submit" ?disabled=${pending || active(job)} class="oc-main">Train locally</button>
      </div>` : nothing}
      ${inventory?.jobs.length ? html`<label>Saved local jobs<select ?disabled=${pending}
        @change=${handle((e) => task(() => refresh(e.target.value)))}>
        ${inventory.jobs.map((r) => html`<option value=${r.id} ?selected=${r.id===job?.id}>${r.trigger} · ${when(r.at)}</option>`)}
      </select></label>` : nothing}
      ${job ? html`<div>
        <h3>${job.trigger} · Z-Image</h3>
        <p role="status">${job.state} ${active(job) || job.state === 'failed' ? job.stage : nothing}
          ${job.step ? html`· Step ${job.step} of ${job.total}` : nothing}</p>
        ${job.step ? html`<progress max=${job.total} value=${job.step}></progress>` : nothing}
        ${job.problem ? html`<p role="alert">The job stopped. Check your installation and free memory, then resume or train again.</p>
          <details><summary>Advanced · Error</summary><pre>${job.problem}</pre></details>` : nothing}
        ${job.loss?.length ? html`<details open><summary>Training loss · ${job.loss.at(-1)[1].toPrecision(4)}</summary>
          <div style="position:relative;height:160px"><canvas class="training-loss" aria-label="Loss by training step"></canvas></div>
        </details>` : nothing}
        ${job.sample ? html`<img src=${job.sample} alt="Last saved sample for this style">
          <button type="button" @click=${handle(async () => {
            await saveAsset(job.sample, job.trigger + ' sample', 'Training')
            note('Sample saved to Assets.')
          })}>Save sample to Assets</button>` : nothing}
        <div class="oc-actions">
          ${active(job) ? action('cancel','Stop job') : html`
            ${job.weights ? action('weights','Download adapter') : nothing}
            ${job.checkpoint ? action('checkpoint','Download checkpoint') : nothing}
            ${inventory.installed && !job.weights && job.checkpoint && job.dataset ? action('resume','Resume training',{base}) : nothing}
            ${job.dataset ? action('deleteDataset','Delete training pictures') : nothing}
            ${action('delete','Delete job')}`}
        </div>
        ${inventory.installed && job.weights && !active(job) ? html`<div class="oc-actions">
          <label>Style strength<input type="number" min="0.1" max="2" step="0.1" .value=${String(draft.scale)}
            @change=${(e) => edit({scale:Number(e.target.value)})}></label>
          <label>Seed<input type="number" min="0" max="2147483647" .value=${String(draft.seed)}
            @change=${(e) => edit({seed:Number(e.target.value)})}></label>
          ${action('render','Generate with this style',{base, prompt:draft.prompt, seed:draft.seed, scale:draft.scale})}
        </div>` : nothing}
      </div>` : nothing}
    </form>`
  }
  async function plot() {
    if (!job?.loss?.length) return
    const target = root.querySelector('.training-loss')
    if (!target) return
    const { default: Chart } = await import('chart.js/auto')
    if (signal.aborted || !target.isConnected || !job?.loss?.length) return
    if (chart?.canvas !== target) {
      chart?.destroy()
      chart = new Chart(target, {
        type: 'line', data: { datasets: [{ label: 'Loss', borderColor:'#ae8aff', data:[] }] },
        options: { animation:false, maintainAspectRatio:false, scales:{x:{type:'linear'}} },
      })
    }
    chart.data.datasets[0].data = job.loss.map(([x,y]) => ({x,y}))
    chart.update('none')
  }
  return { controls, inspect, clear, plot }
}
