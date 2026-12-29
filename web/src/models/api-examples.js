import { promptsFor } from './starter-scenes.js'
import { compatibleFields, fieldSpec } from './schema.js'

// These public requests must never read an editor draft or vendor example.
const assets = 'https://imagine-art.github.io/OpenFal/'
// Model providers read these by address, so they stay JPEG files.
export const publicArtwork = (scene) => assets + 'studio-art/' + scene + '.jpg'
const voices = [
  'The early train rounds the bend as the last stars fade over the harbor.',
  'Here is a quick tour of our little pottery studio by the sea.',
  'In the morning we will hike to the lighthouse and watch the gulls.',
]

function publicValue(key, raw, scene, prompt, required) {
  const spec = fieldSpec(raw)
  if (/token|secret|password|api_?key|credential|authorization/i.test(key)) return
  if (/safety/.test(key) && spec.default === false && !required) return
  if (key === 'prompt' || key === 'text') return prompt
  if (/url|file/i.test(key)) {
    if (!required) return
    if (/^(?:start_|end_|reference_)?image_url$/.test(key))
      return publicArtwork(key === 'end_image_url' ? 'night-crossing' : scene)
    if (/^(?:reference_)?image_urls$/.test(key) && (spec.minItems || 1) <= 3)
      return [scene, 'product-shot', 'interior'].slice(0, spec.minItems || 1)
        .map(publicArtwork)
    if (key === 'audio_url') return assets + 'examples/openfal-voice.wav'
    return
  }
  const value = spec.default ?? (required ? spec.enum?.[0] : undefined)
  if (typeof value === 'number' || typeof value === 'boolean') return value
  if (typeof value === 'string' && value.length <= 70 && !/[:/\\\n]/.test(value)) return value
}

export function apiExamples(model) {
  const { properties = {}, required = [] } = model.input
  const scenes = promptsFor(model)
  const textField = !properties.prompt && ['text', 'script', 'description']
    .find((key) => properties[key] && fieldSpec(properties[key]).type === 'string')
  if (!scenes.length) scenes.push({ scene: 'studio-arc' })
  return scenes.map(({ scene, prompt }, i) => {
    if (model.category === 'text-to-speech' || textField)
      prompt = voices[i % voices.length]
    const values = Object.entries(properties).map(([key, spec]) => [
      key, key === textField ? prompt : publicValue(key, spec, scene, prompt, required.includes(key)),
    ])
    const data = compatibleFields(model.input, Object.fromEntries(values.filter(([, v]) => v !== undefined)))
    const missing = required.filter((key) => !Object.hasOwn(data, key))
    return { scene, prompt: data.prompt || data.text || (textField && data[textField]), data, missing }
  })
}
