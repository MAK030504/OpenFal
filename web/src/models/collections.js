import { badge, catalogFooter, modelCard, symbol } from './cards.js'
import { artwork } from './art.js'
import { mountShelves } from './shelves.js'
import { ChevronLeft, ChevronRight, Video, Box, Music, Scan, Scaling, Shirt, Layers } from 'lucide'
export { cover } from './cards.js'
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
export const shortcuts = () =>
  html`Try:
    <a href="#models/category=image-to-video&sort=Newest">${symbol(Video)}Newest image to video models</a>
    <a href="#detail/minimax%2Fh3-max%2Ftext-to-video">${symbol(Video)}H3 Max</a>
    <a href="#models/capability=3D">${symbol(Box)}Generate 3D model</a>
    <a href="#models/collection=text-to-music-apis">${symbol(Music)}Create music</a>
    <a href="#models/collection=background-remover-apis">${symbol(Scan)}Remove background</a>
    <a href="#models/q=upscale">${symbol(Scaling)}Upscale</a>
    <a href="#models/kind=training">${symbol(Layers)}Training</a>
    <a href="#models/collection=virtual-try-on-apis">${symbol(Shirt)}Try on clothing</a>`
export function labLinks() {
  return html`<div class="lab-links">
    ${labs.map(([name, slug], i) => html`<a href=${'#models/lab=' + slug}>${badge(name, i)}<span>${name}</span></a>`)}
  </div>`
}
export function collectionRows(section, rows) {
  const all = new Map(rows.map((row) => [row.id, row]))
  const source = sections.find((s) => s.slug === section.source) || section
  const head = source.ids.map((id) => all.get(id) || archived(id))
  if (!['trending', 'recently-added'].includes(section.slug)) return head
  const rest = rows.filter((r) => !source.ids.includes(r.id))
  if (section.slug === 'recently-added') rest.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  return [...head, ...rest]
}
function archived(id) {
  return {
    id,
    title: 'Outside the active catalog',
    category: 'Archived',
    tags: [],
    kind: 'archive',
    license: 'unspecified',
    image: artwork(id),
  }
}
export function archivedRows(rows) {
  const known = new Set(rows.map((r) => r.id))
  return [...new Set(sections.flatMap((s) => s.ids))].filter((id) => !known.has(id)).map(archived)
}
export const captions = {
  'new-and-noteworthy': 'Fresh releases for pictures, video and audio.',
  trending: 'See which models are attracting attention across the catalog.',
  'recently-added': 'Explore endpoints in order of release, starting with the latest.',
  'best-ai-image-generators': 'Compare different ways to turn a short description into a finished picture.',
  'best-image-editing-models':
    'Upload a picture, describe your changes and try different approaches to retouching it.',
  'best-of-open-source': 'Explore models with published code or weights and check their terms.',
  'seedance-2.0': 'Create or continue clips with text, images and video references.',
  'text-to-speech-apis': 'Choose a voice for a script, story or short announcement.',
  'ai-image-generator-apis': 'Compare picture generators by their inputs and settings.',
  'text-to-video-apis': 'Use a description to set a scene in motion.',
  'best-image-models': 'Find a starting point for illustrations, logos and photographs.',
  'background-remover-apis': 'Isolate the subject of an image and keep its transparent edges.',
  'marquee-video-models': 'Try video generators for long scenes and precise camera moves.',
  'best-avatar-models': 'Add an expression or a speaking voice to a character.',
  'audio-models': 'Work with speech, music and sound effects.',
  'text-to-music-apis': 'Describe an original instrumental and compare the results.',
  'best-lora-trainers': 'Train a small adapter for your own style or subject.',
  'virtual-try-on-apis': 'See how a garment looks in a reference picture.',
  'image-to-3d-model-apis': 'Inspect a shape from angles beyond the original photo.',
  'text-to-3d-model-apis': 'Begin with a description and build a three-dimensional asset.',
  'best-utility-models': 'Clean up files, resize pictures and prepare clips for export.',
  'text-to-image-apis': 'Compare different interpretations of the same prompt.',
}
export function collections(root, rows) {
  let count = 8,
    release
  const footer = catalogFooter()
  const arrows = (name) =>
    html`<div class="shelf-arrows">
      <button data-prev disabled aria-label=${'Previous page of ' + name}>${symbol(ChevronLeft)}</button>
      <button data-next aria-label=${'Next page of ' + name}>${symbol(ChevronRight)}</button>
    </div>`
  function draw() {
    release?.()
    render(
      html`${sections.map((section, i) => {
        const href = '#models/collection=' + section.slug
        const cards = collectionRows(section, rows).slice(0, count)
        return html` ${
            i === 7
              ? html`<section class="shelf lab-shelf">
                  <div class="shelf-title">
                    <div>
                      <h2><a href="#models/lab=all">Model labs ${symbol(ChevronRight)}</a></h2>
                      <p>Browse the teams behind the models and find related releases.</p>
                    </div>
                    ${arrows('model labs')}
                  </div>
                  <div class="shelf-window">${labLinks()}</div>
                </section>`
              : nothing
          }
          <section class="shelf model-block">
            <div class="shelf-title">
              <div>
                <h2><a href=${href}>${section.label} ${symbol(ChevronRight)}</a></h2>
                ${captions[section.slug] ? html`<p>${captions[section.slug]}</p>` : nothing}
              </div>
              ${
                i === 0
                  ? html`<select
                      aria-label="Models per section"
                      @change=${(e) => {
                        count = Number(e.target.value)
                        draw()
                      }}
                    >
                      ${[4, 8, 12, 24].map((n) => html`<option value=${n} ?selected=${count === n}>Per section　${n}</option>`)}
                    </select>`
                  : nothing
              }
              ${arrows(section.label)}
            </div>
            <div class="shelf-window">
              <div class="shelf-cards">${cards.map((row) => modelCard(row))}</div>
            </div>
            ${!cards.length ? html`<p>This group is unavailable. <a href="#models">Browse all models</a></p>` : nothing}
          </section>`
      })}`,
      root,
    )
    release = mountShelves(root)
  }
  draw()
  root.parentElement.append(footer)
}
import './catalog.css'
