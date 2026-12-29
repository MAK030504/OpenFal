import { usageKind, usageNote } from './listing.js'
import { html, nothing } from 'lit-html'
import { createElement, Copy, Check, Image, Volume2, Box, Video, Text, Flame, ChevronRight } from 'lucide'
import { directoryFooter } from '../directory-footer.js'

export const symbol = (icon) => createElement(icon, { 'aria-hidden': 'true' })
export const route = (id) => '#detail/' + encodeURIComponent(id)
export function catalogFooter() {
  const element = directoryFooter()
  element.className = 'catalog-footer'
  return element
}
const captions = {
  'image-to-image': 'Edit a source picture and compare the output with the original.',
  'image-to-video': 'Start with a still and describe how the shot should move.',
  'text-to-image': 'Turn a written scene into an image. Try different lighting or framing.',
  'text-to-video': 'Describe a scene and the motion you want in your clip.',
  'video-to-video': 'Transform an existing clip and preview the result.',
  'text-to-speech': 'Listen to a voice reading your script.',
  'speech-to-text': 'Create a transcript from a voice recording.',
  'audio-to-audio': 'Process a recording and listen to the result.',
  'image-to-3d': 'Build a 3D object from a reference picture.',
  'text-to-3d': 'Describe the object you want to explore in 3D.',
  'text-to-audio': 'Describe a sound and preview the generated track.',
}
export function taskIcon(category) {
  if (/speech|audio|music/.test(category)) return Volume2
  if (/(video|worlds)$/.test(category)) return Video
  if (/3d/.test(category)) return Box
  return /image/.test(category) ? Image : Text
}
export function badge(name, i) {
  const parts = name.split(/[ -]+/)
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)
  return html`<b class="lab-mark" aria-hidden="true" style=${'--tone:' + ((i * 71 + 260) % 360)}
    >${letters}</b
  >`
}
export function cover(item) {
  const recent =
    item.date && Date.now() - Date.parse(item.date) < 30 * 86400000 && Date.now() >= Date.parse(item.date)
  return html`<div class="model-cover" data-kind=${item.category}>
    <span>${item.title}</span>
    ${item.image ? html`<img loading="lazy" alt="" src=${item.image} @load=${(e) => (e.target.style.opacity = '1')} @error=${(e) => (e.target.style.opacity = '0')} />` : nothing}
    ${recent ? html`<small>${symbol(Flame)} new</small>` : nothing}
  </div>`
}
export function copyButton(id) {
  return html`<button
    type="button"
    class="copy-id"
    aria-label=${'Copy ' + id}
    title="Copy model ID"
    @click=${async (e) => {
      const b = e.currentTarget
      try {
        await navigator.clipboard.writeText(id)
        if (!b.isConnected || b.getAttribute('aria-label') !== 'Copy ' + id) return
        const icon = b.firstElementChild
        icon?.replaceWith(symbol(Check))
        b.title = 'Copied'
        setTimeout(() => {
          if (b.isConnected && b.title === 'Copied') {
            b.firstElementChild?.replaceWith(symbol(Copy))
            b.title = 'Copy model ID'
          }
        }, 1500)
      } catch {
        window.prompt('Copy the model ID', id)
      }
    }}
  >
    ${symbol(Copy)}
  </button>`
}
export function modelCard(row, buttons = nothing) {
  const [provider, ...path] = row.id.split('/')
  const archive = row.kind === 'archive'
  const kind = usageKind(row)
  const desc = archive
    ? 'Check the provider listing before you plan to use it.'
    : captions[row.category] || 'Review the inputs, output and examples for this model.'
  return html`<article class="catalog-card" data-type=${row.kind || 'unspecified'}>
    <a
      class="modelcard"
      href=${archive ? 'https://fal.ai/models/' + row.id : route(row.id)}
      target=${archive ? '_blank' : nothing}
      rel=${archive ? 'noopener noreferrer' : nothing}
      title=${row.id}
    >
      ${cover(row)}
      <strong
        ><em>${provider}/</em>${path.join('/')}</strong
      >
      <span class="card-description"
        >${row.kind !== 'inference'
          ? html`<b class="listing-kind" title=${usageNote(row)}>${kind}</b> `
          : nothing}${kind === 'Unclassified' ? 'Check support with the provider before running.' : row.title + '. ' + desc}</span
      >
      <span class="card-tags">${(row.tags || []).slice(0, 3).map((t) => html`<span>${t}</span>`)}</span>
      <small class="card-task" data-task=${row.category}
        >${symbol(taskIcon(row.category))}${row.category}${symbol(ChevronRight)}</small
      >
    </a>
    ${copyButton(row.id)} ${buttons}
  </article>`
}
