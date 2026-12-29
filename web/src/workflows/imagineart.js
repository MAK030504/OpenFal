import { kinds } from './graph.js'
import { connected } from '../imagineart/run.js'
import { loadRates, officialModels, officialPrice, optionFor } from '../models/imagineart.js'
import { usd } from '../rates/catalog.js'

function chosen(catalog, category, id) {
  const model = officialModels(catalog, category).find(item => item.id === id)
  if (model) return model
  const replacement = catalog.models.find(item => item.id === id)?.replaced_by
  throw Error(!id ? 'Choose an ImagineArt model.' : 'Select an available ImagineArt model.' +
    (replacement ? ' Suggested replacement · ' + replacement : ''))
}

export async function picker(node, kind, redraw) {
  const catalog = await loadRates()
  if (!node.isConnected) return
  const select = node.querySelector('[data-imagine-model]')
  const label = node.querySelector('[data-price]')
  const initial = select.value
  const choices = officialModels(catalog, kind.category)
  select.replaceChildren(new Option('Choose a model', ''))
  for (const model of choices) select.add(new Option(model.name, model.id))
  if (initial && !choices.some(item => item.id === initial)) select.add(new Option(initial, initial))
  select.value = initial
  select.onchange = () => {
    const shape = node.querySelector('[data-shape]')
    const link = node.querySelector('[data-model-page]')
    try {
      const model = chosen(catalog, kind.category, select.value)
      const ratios = model.inputs.find(field => field.name === 'aspect_ratio')?.values
      if (shape) {
        for (const option of shape.options) option.disabled = !ratios?.includes(option.value)
        shape.closest('label').hidden = [...shape.options].every(option => option.disabled)
      }
      label.textContent = officialPrice(catalog, model).label
      link.href = '#imagineart/' + encodeURIComponent(model.id)
    } catch (error) {
      label.textContent = error.message
      if (shape) shape.closest('label').hidden = true
      link.href = '#imagineart/' + (kind.out === 'video' ? 'video' : kind.frames ? 'edit' : 'image')
    }
    redraw()
  }
  select.onchange()
}

// The approval belongs to this action only. No price or reusable consent is
// persisted in the graph, version, archive or local progress checkpoint.
export async function review(runner, nodes, requests) {
  if (!connected(runner)) throw Error('Open the local app and connect ImagineArt before running this workflow.')
  const catalog = await loadRates()
  const approvals = new Map()
  let total = 0
  for (const node of nodes) {
    const model = chosen(catalog, kinds[node.type].category, node.model)
    const price = officialPrice(catalog, model)
    const resume = requests?.has(node.id)
    if (!resume) total += price.usd
    approvals.set(node.id, {
      ...price, item: optionFor(catalog, model),
      account: runner.status?.imageConnection || runner.status,
      label: resume ? model.name + ' · Resume checks only' : price.label,
    })
  }
  const lines = [...approvals.values()].map(price => price.label)
  return {
    approvals,
    summary: '\nImagineArt · ' + usd(total) + ' for new submissions\n' + lines.join('\n') +
      '\nStopping checks leaves submitted ImagineArt jobs running. Failed generations are refunded.',
  }
}
