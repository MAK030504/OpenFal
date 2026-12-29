import { html, render, nothing } from 'lit-html'
import { assetName } from '../console/asset-model.js'
import { when } from '../console/store.js'
import { historySource } from './data.js'
import './history.css'

export function mountHistory(root, { models, restore, source = historySource() }) {
  const board = root.querySelector('#saved-runs')
  const controls = root.querySelector('.rh-controls')
  const form = controls.elements
  let page = 0,
    active = false,
    subscription,
    timer
  const refresh = () => {
    subscription?.unsubscribe()
    if (!active) return
    const options = {
      page,
      term: form.query.value,
      provider: form.engine.value,
      days: Number(form.period.value),
      order: form.order.value,
    }
    subscription = source.watch(options, {
      next({ current, total, pages, results }) {
        page = current
        render(
          html`<div class="rh-counter">
              <span role="status">${total} ${total === 1 ? 'picture' : 'pictures'} in saved history</span>
              ${
                pages > 1
                  ? html`<button ?disabled=${!page} @click=${() => jump(page - 1)}>Previous</button>
                      <span>${page + 1} / ${pages}</span>
                      <button ?disabled=${page + 1 === pages} @click=${() => jump(page + 1)}>Next</button>`
                  : nothing
              }
            </div>
            ${
              !results.length
                ? html`<div class="rh-empty">
                    <strong
                      >${options.term || options.provider || options.days ? 'No matching pictures' : 'Your first picture will appear here'}</strong
                    >
                    <p>Playground images saved on this browser stay available after a reload.</p>
                    <a href="#playground">Open Playground →</a>
                  </div>`
                : html`<div class="rh-grid">
                    ${results.map(({ row, asset, item }) => {
                      const title = models[item?.body.provider || row.provider]?.[0] || row.endpoint
                      const restoreOK = item && Object.hasOwn(models, item.body.provider)
                      return html`<article>
                        ${item ? html`<img loading="lazy" src=${item.image} alt=${row.input.prompt || title} />` : html`<div class="rh-missing">Picture removed from Assets</div>`}
                        <div>
                          <strong>${title}</strong><time>${when(row.at)}</time>
                          <p title=${row.input.prompt || ''}>${row.input.prompt || row.endpoint}</p>
                          <div class="rh-links">
                            ${restoreOK ? html`<button @click=${() => restore(item)}>Reopen</button>` : nothing}
                            ${
                              item
                                ? html`<a href=${'#editor/' + row.asset}>Edit</a>
                                    <a href=${item.image} download=${assetName(asset)}>Download</a>`
                                : nothing
                            }
                            <a href=${'#requests/' + row.id}>Details</a>
                          </div>
                        </div>
                      </article>`
                    })}
                  </div>`
            }`,
          board,
        )
      },
      error() {
        render(
          html`<p role="alert">
            Saved pictures are unavailable. Allow storage for this site or use this tab’s results below.
          </p>`,
          board,
        )
      },
    })
  }
  const jump = (next) => {
    page = next
    refresh()
  }
  controls.onsubmit = (e) => {
    e.preventDefault()
    clearTimeout(timer)
    jump(0)
  }
  controls.oninput = (e) => {
    clearTimeout(timer)
    if (e.target === form.query) timer = setTimeout(() => jump(0), 120)
    else jump(0)
  }
  return {
    show(open) {
      active = open
      clearTimeout(timer)
      if (!open) render(nothing, board)
      refresh()
    },
  }
}
