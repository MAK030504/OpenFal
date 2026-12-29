import { html, nothing } from 'lit-html'
import { ChevronLeft, ChevronRight, ArrowLeft } from 'lucide'
import { symbol } from './cards.js'

export function collectionHeader(name, description, controls = nothing) {
  return html`<div class="collection-opening">
    <div>
      <a href="#explore">${symbol(ArrowLeft)}Explore</a>
      <h1>${name}</h1>
      ${description ? html`<p>${description}</p>` : nothing}
    </div>
    ${controls}
  </div>`
}
export function pageOf(rows, number, size) {
  const count = Math.max(1, Math.ceil(rows.length / size))
  const current = Math.min(count, Math.max(1, Number.isInteger(+number) ? +number : 1))
  const start = (current - 1) * size
  return { current, count, shown: rows.slice(start, start + size), start, total: rows.length }
}
export function paging({ current, count, shown, start, total }, change) {
  if (count < 2) return nothing
  const first = Math.max(1, Math.min(count - 4, current - 2))
  const pages = [...new Set([1, ...Array.from({ length: Math.min(5, count) }, (_, i) => i + first), count])]
  return html`<div class="catalog-pager">
    <span>${start + 1}–${start + shown.length} of ${total.toLocaleString('en-US')} results</span>
    <nav aria-label="Result pages">
      <button aria-label="Previous page" ?disabled=${current === 1} @click=${() => change(current - 1)}>
        ${symbol(ChevronLeft)}
      </button>
      ${pages.map(
        (n, i) =>
          html`${i && n > pages[i - 1] + 1 ? html`<span>…</span>` : nothing}
            <button
              aria-label=${'Page ' + n}
              aria-current=${n === current ? 'page' : nothing}
              @click=${() => change(n)}
            >
              ${n}
            </button>`,
      )}
      <button aria-label="Next page" ?disabled=${current === count} @click=${() => change(current + 1)}>
        ${symbol(ChevronRight)}
      </button>
    </nav>
  </div>`
}
