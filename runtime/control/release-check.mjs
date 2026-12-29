import { imageSize } from 'image-size'
import { loadImage } from '@napi-rs/canvas'

// The same dimensions, prefix and seed must reach validation and live requests.
export function releaseInput(c, input) {
  const [width, height] = { wide: [768, 512], square: [512, 512], tall: [512, 768] }[c.size]
  return {
    provider: c.engine,
    model: c.model,
    width,
    height,
    seed: input.seed ?? c.seed,
    prompt: c.prefix + input.prompt,
  }
}

export async function verifySample(url, input) {
  const match = /^data:image\/(png|webp|jpeg);base64,([a-zA-Z0-9+/]+={0,2})$/.exec(url)
  if (!match) throw Error('The sample was not an image. Check the selected model.')
  const buffer = Buffer.from(match[2], 'base64')
  try {
    const { width, height, type } = imageSize(buffer)
    const ratio = input.width / input.height
    // Some local models scale to a smaller native size and round to the nearest 16 pixels.
    if ((type === 'jpg' ? 'jpeg' : type) !== match[1] || width < 256 || height < 256 ||
      width > input.width || height > input.height || Math.abs(width - ratio * height) > 16)
      throw Error('Unsupported dimensions.')
    const decoded = await loadImage(buffer)
    if (decoded.width !== width || decoded.height !== height) throw Error('Incomplete sample.')
    return { width, height }
  } catch {
    throw Error('The sample could not be decoded at the selected shape. Check the model and try again.')
  }
}
