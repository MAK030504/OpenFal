import { html, render } from 'lit-html'
import { download } from './store.js'

// Keep the original Prometheus exposition for export, including timestamps and labels.
export function computeMetrics({ runner, handle, signal }) {
  const output = document.createElement('div')
  const ready = runner.status?.providers.includes('fal')
  const load = handle(async event => {
    const form = event.currentTarget
    const cluster = form.elements.cluster.value.trim()
    if (!cluster) throw Error('Enter the name of your compute cluster.')
    form.querySelector('button').disabled = true
    render(html`<p role="status">Reading measurements…</p>`, output)
    try {
      const response = await runner.platform({
        operation: 'getComputeMetrics', params: { compute_cluster: cluster },
      }, signal)
      if (!response.ok) throw Error((await response.json()).error || 'Check your access to this cluster.')
      const text = await response.text()
      if (signal.aborted) return
      const at = new Date().toLocaleString()
      const lines = text.split(/\r?\n/).filter(line => line.trim() && !line.startsWith('#'))
      if (!lines.length) return render(html`<p>No measurements returned for ${cluster}. Try again later.</p>`, output)
      function show(query = '') {
        const matches = lines.filter(line => line.toLowerCase().includes(query.toLowerCase()))
        render(html`<p>${cluster} · retrieved ${at}</p>
          <div class="oc-actions">
            <label>Filter measurements<input type="search" placeholder="GPU or machine ID"
              @input=${event => show(event.target.value)} /></label>
            <button @click=${() => download(new Blob([text], {type: 'text/plain'}), 'cluster-metrics.txt')}>
              Download full snapshot
            </button>
          </div>
          <p role="status">Showing ${Math.min(200, matches.length)} of ${matches.length} matching measurements</p>
          <pre>${matches.slice(0, 200).join('\n')}</pre>`, output)
      }
      show()
    } catch (error) {
      render(null, output)
      throw error
    } finally {
      form.querySelector('button').disabled = false
    }
  })
  return html`<section class="oc-panel" aria-label="Hosted compute">
    <h2>Hosted compute</h2>
    <p>Inspect existing machines and download live measurements for your fal cluster. This requires a provider key with compute access.</p>
    ${ready ? html`<div class="oc-actions">
      <a href="#platform/listComputeInstances">List machines →</a>
      <a href="#platform/getComputeInstance">Inspect a machine →</a>
      <a href="#platform/deleteComputeInstance">Review termination →</a>
    </div>
    <form class="oc-actions" @submit=${load}>
      <label>Cluster name<input name="cluster" maxlength="256" required /></label>
      <button class="oc-main">Get measurements</button>
    </form>${output}`
      : html`<button @click=${runner.open}>Connect provider</button>`}
  </section>`
}
