import { html } from 'lit-html'
import { download } from '../console/store.js'
import { editorProfile, profiles } from './profiles.js'

export function remoteSetup(scope, change, copy, endpoint) {
  const { access, url, query, guide } = profiles[scope]
  const config = JSON.stringify(editorProfile(scope), null, 2)
  const check = scope === 'generation' ? (endpoint || 'fal-ai/flux/schnell') + ' · ' + query : query
  return html`<div class="mc-remote">
      <label>Connection purpose
        <select @change=${(e) => change(e.target.value)}>
          ${Object.entries(profiles).map(([key, p]) => html`<option value=${key} ?selected=${key === scope}>${p.label}</option>`)}
        </select>
      </label>
      <p>${access} <a href=${guide}>Setup steps ↗</a></p>
      <pre>${url}</pre>
      ${copy(url, 'Copy URL')}
      <p>${check}</p>
      ${copy(check, 'Copy connection check')}
      <details>
        <summary>Advanced · VS Code editor</summary>
        <p>Merge the server into your user mcp.json. Keep existing entries and review access before enabling it.</p>
        <pre>${config}</pre>
        ${copy(config, 'Copy editor config')}
        <button type="button" @click=${() => download(new Blob([config], { type: 'application/json' }), 'mcp.json')}>
          Download mcp.json
        </button>
      </details>
    </div>`
}
