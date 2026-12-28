import { html, render, nothing } from 'lit-html'
import curated from './collections.json' with { type: 'json' }
export const { sections, labs } = curated
const aliases = {
  fal: 'fal-ai',
  ltx: 'ltx',
  'topaz-labs': 'topaz',
  'black-forest-labs': 'blackforestlabs',
  'bria-ai': 'bria',
  'luma-ai': 'luma',
}
export function byLab(id, slug) {
  const name = Object.hasOwn(aliases, slug) ? aliases[slug] : slug
  return (
    id.startsWith(name + '/') ||
    id.startsWith('fal-ai/' + name + '/') ||
    id.startsWith('fal-ai/' + name + '-') ||
    (slug === 'ltx' && id.startsWith('lightricks/ltx'))
  )
}
export const shortcuts = html`Try:
  <a href="#models/category=image-to-video&sort=Newest">Newest image to video models</a>
  <a href="#detail/minimax%2Fh3-max%2Ftext-to-video">H3 Max</a>
  <a href="#models/capability=3D">Generate 3D model</a>
  <a href="#models/collection=text-to-music-apis">Create music</a>
  <a href="#models/collection=background-remover-apis">Remove background</a>
  <a href="#models/q=upscale">Upscale</a>
  <a href="#models/kind=training">Training</a>
  <a href="#models/collection=virtual-try-on-apis">Try on clothing</a>`
export function labLinks() {
  return html`<div class="lab-links">
    ${labs.map(([name, slug]) => html`<a class="button" href=${'#models/lab=' + slug}>${name}</a>`)}
  </div>`
}
export function collectionRows(section, rows) {
  const all = new Map(rows.map((row) => [row.id, row]))
  return section.ids.map((id) => all.get(id)).filter(Boolean)
}
export function cover(item) {
  return html`<div class="model-cover" data-kind=${item.category}>
    <span>${item.title}</span>
    ${item.image ? html`<img loading="lazy" alt="" src=${item.image} @load=${(e) => (e.target.style.opacity = '1')} @error=${(e) => (e.target.style.opacity = '0')} />` : nothing}
  </div>`
}
export function collections(root, rows) {
  const present = new Set(rows.map((r) => r.id))
  let count = 8
  function draw() {
    render(
      html`${sections.map(
        (section, i) =>
          html` ${
              i === 7
                ? html`<h2><a href="#models/lab=all">Model Labs ›</a></h2>
                    ${labLinks()}`
                : nothing
            }
            <section class="model-block">
              <div class="line">
                <h2><a href=${'#models/collection=' + section.slug}>${section.label} ›</a></h2>
                ${
                  i === 0
                    ? html`<select
                        aria-label="Models per section"
                        @change=${(e) => {
                          count = Number(e.target.value)
                          draw()
                        }}
                      >
                        ${[4, 8].map((n) => html`<option value=${n} ?selected=${count === n}>Per section　${n}</option>`)}
                      </select>`
                    : nothing
                }
              </div>
              ${i === 0 ? html`<p>New models for image, video and audio generation.</p>` : nothing}
              <div class="tiles">
                ${collectionRows(section, rows)
                  .slice(0, count)
                  .map(
                    (row) =>
                      html` <a class="modelcard" href=${'#detail/' + encodeURIComponent(row.id)}>
                        ${cover(row)}<strong>${row.id}</strong><span>${row.title}</span
                        ><small>${row.category}</small></a
                      >`,
                  )}
              </div>
              ${section.ids.filter((id) => !present.has(id)).map((id) => html`<a class="absent-model" href=${'https://fal.ai/models/' + id} target="_blank" rel="noreferrer">${id} · Check availability ↗</a>`)}
            </section>`,
      )}`,
      root,
    )
  }
  draw()
}
