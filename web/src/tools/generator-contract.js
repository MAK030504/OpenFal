import { fieldSpec, validateInput } from '../models/schema.js'
import { quickDefaults } from './generator-catalog.js'

// These restrictions are stated in the operation descriptions rather than
// represented by the type alone. Seedance 2.5 declares an unrestricted string
// but only accepts "auto" when an initial frame is present.
export function followsFrame(tool) {
  return ['grok-imagine-free', 'minimax-h3-max', 'seedance-2.5-free'].includes(tool.slug)
}

function checkPicture(label, { width, height, size }, limits) {
  const properties = {}
  for (const key of ['width', 'height', 'area', 'aspect_ratio', 'file_size']) {
    properties[key] = { type: key === 'aspect_ratio' ? 'number' : 'integer' }
    for (const [prefix, keyword] of [['min_', 'minimum'], ['max_', 'maximum']]) {
      const limit = limits[prefix + key]
      if (Number.isFinite(limit)) properties[key][keyword] = limit
    }
    if (limits.multiple_of && (key === 'width' || key === 'height'))
      properties[key].multipleOf = limits.multiple_of
  }
  try {
    validateInput({ type: 'object', properties }, {
      width, height, area: width * height, aspect_ratio: width / height,
      ...(size !== undefined && { file_size: size }),
    })
  } catch (error) {
    const field = error.message.split(' ')[0]
    const spec = properties[field] || {}
    const rules = [
      spec.minimum != null && 'at least ' + spec.minimum,
      spec.maximum != null && 'at most ' + spec.maximum,
      spec.multipleOf && 'a multiple of ' + spec.multipleOf,
    ].filter(Boolean)
    const requirement = rules.length ? field.replace('_', ' ') + ' must be ' + rules.join(' and ') : error.message
    throw Error(label + ' · ' + requirement + '. ' + (size === undefined
      ? 'Choose another shape or open the Playground.'
      : 'Choose another picture.'))
  }
}

// Adapt the comparison engine's validated request before preview, quote and
// submission. Recheck after applying the tool's published size and duration.
export function generatorRequest(tool, model, config, ratio, reference) {
  const schema = model.input
  const props = schema.properties
  const input = { ...config.input, ...quickDefaults(tool, schema, ratio) }
  let warnings = [...config.warnings]
  if (reference) {
    const field = fieldSpec(props.image_urls || props.image_url || props.start_image_url || {})
    checkPicture('Reference image', reference, {
      ...(tool.slug === 'minimax-h3-image' && { min_width: 128, min_height: 128, max_width: 8192, max_height: 8192 }),
      ...field['x-fal'], ...field.items?.['x-fal'],
    })
  }
  if (reference && followsFrame(tool)) {
    delete input.aspect_ratio
    if (tool.slug === 'seedance-2.5-free' && props.aspect_ratio) input.aspect_ratio = 'auto'
    warnings = warnings.filter((warning) => warning !== 'Provider default size')
    warnings.push('Video shape follows the first frame')
  } else if (props.aspect_ratio && input.aspect_ratio !== ratio) {
    throw Error('This model does not support ' + ratio + '. Choose another shape or open the Playground.')
  }
  if (input.image_size && typeof input.image_size === 'object') {
    checkPicture('Output picture', input.image_size, {
      ...(tool.slug === 'mai-image-2.7' && { min_width: 768, min_height: 768, max_area: 4194304, multiple_of: 16 }),
      ...props.image_size['x-fal'],
    })
  }
  if (tool.video && (Number(input.duration) !== tool.seconds ||
      input.resolution?.toLowerCase() !== tool.resolution.toLowerCase()))
    throw Error('The provider changed its video settings. Review the available options in the Playground.')
  return { ...config, input: validateInput(schema, input), warnings }
}
