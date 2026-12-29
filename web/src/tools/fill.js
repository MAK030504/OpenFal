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
export async function drawRegion(original, mask, { runner, prompt, strength = 0.84, cancelled, signal }) {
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
  }, signal)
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
  blendMargins(canvas, rect)
}

// The VAE can return a different exposure or shift objects near the mask.
// Fade the nearest edge pixel into the generated side only. Keep the original
// pixel grid and the far end of the newly painted margin untouched.
function blendMargins(canvas, [x, y, w, h]) {
  const ctx = canvas.getContext('2d')
  const horizontal = w < canvas.width
  const inside = horizontal ? w : h
  const start = horizontal ? x : y
  const outside = (horizontal ? canvas.width : canvas.height) - start - inside
  const span = horizontal ? h : w
  for (const [gap, direction] of [
    [start, -1],
    [outside, 1],
  ]) {
    const depth = Math.min(96, Math.floor(inside / 8), Math.floor(gap * 0.75))
    if (depth < 2) continue
    const edge = direction === 1 ? start + inside : start
    const from = direction === 1 ? edge - 1 : edge
    const to = direction === 1 ? edge : edge - depth
    const strip = horizontal ? plane(depth, span) : plane(span, depth)
    const { width, height } = strip.canvas
    // Soften detail as distance grows. Stretching the edge by itself would
    // turn texture into streaks. Mirroring it would duplicate nearby objects.
    const edgePixels = ctx.getImageData(
      horizontal ? from : 0,
      horizontal ? 0 : from,
      horizontal ? 1 : span,
      horizontal ? span : 1,
    ).data
    const sums = new Uint32Array(edgePixels.length + 4)
    // Prefix sums give each widening blur window constant cost. Weight by
    // alpha so transparent input pixels cannot create a dark halo.
    for (let k = 0; k < edgePixels.length; k += 4) {
      const alpha = edgePixels[k + 3]
      for (let c = 0; c < 3; c++) sums[k + 4 + c] = sums[k + c] + alpha * edgePixels[k + c]
      sums[k + 7] = sums[k + 3] + alpha
    }
    const result = strip.createImageData(width, height)
    for (let d = 0; d < depth; d++) {
      const at = direction > 0 ? d : depth - 1 - d
      const radius = Math.floor(d * 0.4)
      for (let i = 0; i < span; i++) {
        const a = Math.max(0, i - radius)
        const b = Math.min(span, i + radius + 1)
        const offset = 4 * (horizontal ? i * width + at : at * width + i)
        const alpha = sums[b * 4 + 3] - sums[a * 4 + 3]
        if (!alpha) continue
        for (let c = 0; c < 3; c++) result.data[offset + c] = (sums[b * 4 + c] - sums[a * 4 + c]) / alpha
        result.data[offset + 3] = alpha / (b - a)
      }
    }
    strip.putImageData(result, 0, 0)
    const fade = strip.createLinearGradient(0, 0, horizontal ? depth : 0, horizontal ? 0 : depth)
    fade.addColorStop(0, direction === 1 ? 'black' : 'transparent')
    fade.addColorStop(1, direction === 1 ? 'transparent' : 'black')
    strip.globalCompositeOperation = 'destination-in'
    strip.fillStyle = fade
    strip.fillRect(0, 0, width, height)
    ctx.drawImage(strip.canvas, horizontal ? to : 0, horizontal ? 0 : to)
  }
}
