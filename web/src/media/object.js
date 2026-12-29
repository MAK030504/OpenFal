import { attachment, mediaRequest } from './provider.js'
import { readResult } from './bridge.js'

// Matches trellisInput and trellisOutput in the installed @fal-ai/client endpoint map.
export function objectRequest(image, size, seed) {
  if (![512, 1024, 2048].includes(size)) throw Error('Select a texture size.')
  if (seed !== '' && !(Number.isInteger(+seed) && +seed >= 0 && +seed <= 2147483647))
    throw Error('Use a whole seed between 0 and 2147483647, or leave it blank.')
  return { image_url: image, texture_size: size, ...(seed === '' ? {} : { seed: +seed }) }
}

export async function makeObject({ runner, blob, size, seed, signal, status }) {
  const image = await attachment(blob, signal)
  const result = await mediaRequest(runner, {
    endpoint: 'fal-ai/trellis', input: objectRequest(image, size, seed), signal, status,
  })
  if (!result || signal.aborted) return
  if (!result.model_mesh?.url) throw Error('The provider returned no mesh. Check this run in Queue.')
  status('Opening the generated 3D object…')
  return readResult(result.model_mesh.url, signal)
}

export function textures(object) {
  const images = new Map()
  object.traverse((node) => {
    for (const material of [node.material].flat().filter(Boolean))
      for (const [key, label] of [
        ['map', 'Color'], ['normalMap', 'Normals'], ['roughnessMap', 'Roughness'],
        ['metalnessMap', 'Metallic'], ['emissiveMap', 'Emission'], ['aoMap', 'Occlusion'],
      ]) {
        const image = material[key]?.image
        if (!image?.width || !image?.height || images.has(image)) continue
        images.set(image, { label, image })
      }
  })
  return [...images.values()]
}

export function textureCanvas(image) {
  if (image.width * image.height > 16777216) throw Error('Choose a texture up to 16 megapixels.')
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')
  if (image.data) {
    if (image.data.byteLength !== 4 * canvas.width * canvas.height)
      throw Error('Use a model with an embedded color texture.')
    ctx.putImageData(new ImageData(new Uint8ClampedArray(image.data), canvas.width, canvas.height), 0, 0)
  } else ctx.drawImage(image, 0, 0)
  return canvas
}
