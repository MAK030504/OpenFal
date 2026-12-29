// Adapted from OpenKrea's region selection + compositor (Apache-2.0).
// The model gets a reduced reference and grayscale mask only. Composite over
// the full resolution canvas so the generated layer cannot replace the subject.
import { readyName } from '../model-choice.js'

export function plane(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}
export function layout(w, h, iw, ih, x, y, extend, zoom = 100) {
  const scale = extend ? Math.min(w / iw, h / ih) : (Math.max(w / iw, h / ih) * Number(zoom)) / 100
  const width = Math.round(iw * scale),
    height = Math.round(ih * scale)
  return [
    Math.round(((w - width) * Number(x)) / 100),
    Math.round(((h - height) * Number(y)) / 100),
    width,
    height,
  ]
}
export async function drawRegion(original, mask, { runner, prompt, strength = 0.84, cancelled }) {
  const model = readyName(runner?.status)
  if (!model) {
    runner?.open()
    throw Error('Finish local picture setup on this computer, then apply again.')
  }
  if (!prompt?.trim()) throw Error('Describe what should appear in the new space.')
  const { width: w, height: h } = original
  if (Math.max(w / h, h / w) > 2)
    throw Error('Use a frame no wider or taller than twice its other side for local AI.')
  const edge = (n) => Math.max(256, Math.round((32 * n) / Math.max(w, h)) * 16)
  const width = edge(w),
    height = edge(h)
  const input = plane(width, height),
    stencil = plane(width, height)
  input.drawImage(original, 0, 0, width, height)
  stencil.drawImage(mask, 0, 0, width, height)
  stencil.globalCompositeOperation = 'source-in'
  stencil.fillStyle = 'white'
  stencil.fillRect(0, 0, width, height)
  stencil.globalCompositeOperation = 'destination-over'
  stencil.fillStyle = 'black'
  stencil.fillRect(0, 0, width, height)
  if (cancelled?.()) throw Error('Stopped.')
  const result = await runner.generate({
    provider: 'comfyui',
    model,
    width,
    height,
    prompt: prompt.trim(),
    strength,
    image: input.canvas.toDataURL(),
    mask: stencil.canvas.toDataURL(),
  })
  if (cancelled?.()) throw Error('Stopped.')
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(result?.image))
    throw Error('The computer did not return a picture. Retry the edit.')
  const image = new Image()
  image.src = result.image
  await image.decode()
  const layer = plane(w, h)
  layer.imageSmoothingQuality = 'high'
  layer.drawImage(image, 0, 0, w, h)
  layer.globalCompositeOperation = 'destination-in'
  layer.drawImage(mask, 0, 0)
  const ctx = original.getContext('2d')
  ctx.drawImage(layer.canvas, 0, 0)
}
export async function fillOutside(canvas, rect, options) {
  const { width, height } = canvas
  if (rect[2] === width && rect[3] === height)
    throw Error('Choose a different shape to leave space for a new background.')
  const mask = plane(width, height)
  mask.fillStyle = '#fff'
  mask.fillRect(0, 0, width, height)
  mask.clearRect(...rect)
  await drawRegion(canvas, mask.canvas, options)
}
