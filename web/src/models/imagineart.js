// Adapter for the shared-prompt controls in Sandbox and Workflows. The full
// ImagineArt form handles other input types (speech, video and draft IDs).
import { loadRates, quote, usd } from '../rates/catalog.js'
import { runImagineArt } from '../imagineart/run.js'
import { fileSource } from '../imagineart/references.js'
import { schemaFor } from '../imagineart/fields.js'
import { modelOptions } from '../sandbox/controls.js'
import { validateInput } from './schema.js'

export { loadRates }

function category(model) {
  if ((model.deprecated_at && Date.parse(model.deprecated_at) <= Date.now()) ||
      !model.inputs.some(field => field.name === 'prompt')) return
  if (model.kind === 'image') return 'text-to-image'
  if (model.kind === 'edit') return 'image-to-image'
  if (model.kind === 'video') return model.inputs.some(field =>
    ['image_url', 'image_urls', 'reference_image_urls'].includes(field.name))
    ? 'image-to-video' : 'text-to-video'
}

export function officialModels(catalog, mode) {
  return catalog.models.filter(model => category(model) === mode)
}

export function optionFor(catalog, model) {
  const factors = catalog.costs[model.type + '/generate']?.[model.id]?.factors
  return {
    id: 'imagineart:' + model.id, title: 'ImagineArt · ' + model.name, provider: 'imagineart',
    category: category(model), model: model.id, definition: model, catalog,
    schema: schemaFor(model.inputs, factors),
  }
}

export function officialPrice(catalog, model, input = {}) {
  const price = quote(catalog, model, input)
  const factors = catalog.costs[model.type + '/generate'][model.id].factors
  const resolution = input.resolution ?? factors?.resolution?.default
  const seconds = input.duration ?? factors?.duration?.default
  const details = [
    resolution, seconds && seconds + ' seconds',
    input.generate_audio == null ? '' : input.generate_audio ? 'With sound' : 'Silent',
    model.deprecated_at && 'Retires on ' + model.deprecated_at.slice(0, 10),
    !catalog.live && 'Saved rates from ' + catalog.date,
  ].filter(Boolean).join(' · ')
  return { ...price, model: model.id, label: [model.name, details, usd(price.usd), price.credits + ' credits'].filter(Boolean).join(' · ') }
}

export function prepareOfficial(item, { prompt, ratio, images, settings }) {
  const { schema, definition: model, catalog } = item
  const input = { prompt, ...modelOptions(schema, settings?.[item.id]) }
  const warnings = ['ImagineArt chooses the seed']
  for (const name of schema.required) {
    const value = schema.properties[name]?.default
    if (value != null && input[name] == null) input[name] = value
  }
  if (ratio && schema.properties.aspect_ratio?.enum?.includes(ratio)) input.aspect_ratio = ratio
  else if (ratio) warnings.push('Model default aspect ratio')
  validateInput(schema, input)
  if (item.category.startsWith('image-')) {
    if (!images.length || images.some(src => !/^data:image\/(webp|png|jpeg);base64,/.test(src)))
      throw Error('Attach a PNG, JPEG or WebP image.')
    const list = model.inputs.find(field => ['image_urls', 'reference_image_urls'].includes(field.name))
    if (list) {
      if (images.length > (list.max_items ?? Infinity) || images.length < (list.min_items ?? 1))
        throw Error('Check the number of images accepted by ' + model.name + '.')
      input[list.name] = images
    } else {
      if (images.length > 2 || (images.length === 2 && !model.inputs.some(field => field.name === 'end_image_url')))
        throw Error('Choose a model that supports this many frames.')
      input.image_url = images[0]
      if (images[1]) input.end_image_url = images[1]
    }
  }
  const price = officialPrice(catalog, model, input)
  return { item, input, warnings, price }
}

export async function officialResult(runner, id, type, signal, asBlob = false) {
  const blob = await runner.imagineartResult({ id, kind: type + 's', index: 0 }, signal)
  if (asBlob) return blob
  if (!blob.size || blob.size > 64 * 1024 * 1024 || !/^(image\/(jpeg|png|webp)|video\/(webm|mp4))$/.test(blob.type))
    throw Error('Open the original file in ImagineArt. This view supports pictures and clips up to 64 MB.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(Error('Could not read the ImagineArt result. Check the original request.'))
    reader.readAsDataURL(blob)
  })
}

export async function executeOfficial(runner, prepared, { approval, signal, onProgress, job, videoBlob }) {
  const { item: { definition: model }, input, price } = prepared
  if (approval?.account !== (runner.status?.imageConnection || runner.status))
    throw Error('The connected account changed. Review the price again before running.')
  if (!job?.resume && (approval?.model !== model.id || approval.credits !== price.credits || approval.usd !== price.usd))
    throw Error('Review the current ImagineArt price before sending.')
  const files = { ...input }
  for (const { name, kind } of model.inputs) {
    if (kind === 'url_list' && input[name]) files[name] = input[name].map(fileSource)
    if (kind === 'url' && input[name]) files[name] = fileSource(input[name])
  }
  try {
    const result = await runImagineArt(runner, {
      model, input: files, price, signal, onProgress, id: job?.resume, onAccepted: job?.accepted,
    })
    return await officialResult(runner, result.id, model.type, signal, videoBlob)
  } catch (error) {
    if (job && error.failed) await job.clear()
    if (signal?.aborted) throw Error('Stopped checking. ImagineArt may finish and charge for submitted work.')
    throw error
  }
}
