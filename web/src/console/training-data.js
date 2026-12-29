import { pack } from './image-archive.js'
import { validRequest } from '../history/lifecycle.js'

export const trainer = 'fal-ai/flux-lora-fast-training'
export const flux = 'fal-ai/flux-lora'
const limit = 10 * 1024 * 1024
export function selectedImages(images, selected, trigger) {
  const assets = new Map(images.map((item) => [item.id, item]))
  return selected.map(([id, text]) => {
    const item = assets.get(id)
    if (!item) throw Error('A selected picture was deleted. Choose another picture.')
    // Supplied captions take precedence over the separate trigger field on fal.
    const caption = text.trim()
    const add = trigger && !caption.split(/\s+/).includes(trigger)
    return { ...item, caption: add ? (trigger + ' ' + caption).trim() : caption }
  })
}

export function validateDataset(items, trigger, rights) {
  if (!rights) throw Error('Check rights to the selected images before training.')
  if (items.length < 3 || items.length > 30) throw Error('Select 3–30 images.')
  if (!/^[a-z0-9_]{2,32}$/i.test(trigger)) throw Error('Use 2–32 letters, digits or underscores for the trigger.')
  if (items.some((item) => !item.caption.trim() || item.caption.length > 1000))
    throw Error('Write a caption of up to 1,000 characters for each image.')
  if (items.reduce((total, item) => total + item.data.length * 0.75, 0) > limit)
    throw Error('Use up to 10 MB of images. Resize large pictures in Image tools.')
}

export async function hostedDataset(items, trigger, steps) {
  const blob = pack(items, true)
  if (blob.size > limit) throw Error('Reduce the dataset to 10 MB, including captions.')
  const source = await new Promise((res, rej) => {
    const f = new FileReader()
    f.onload = () => res(f.result)
    f.onerror = () => rej(f.error)
    f.readAsDataURL(blob)
  })
  return { action: 'submit', confirmed: true, rights: true, steps, trigger, source }
}

export function trainingRequest(id) {
  if (typeof id !== 'string' || !validRequest(trainer, id)) throw Error('Enter a valid training request ID.')
  return id
}

export function fluxInput(link, trigger, prompt, scale) {
  const url = new URL(link)
  if (url.protocol !== 'https:' || url.username || url.password || !/(^|\.)fal\.media$/.test(url.hostname))
    throw Error('Use the weights link from a completed fal training job.')
  if (!prompt.trim()) throw Error('Describe your sample picture.')
  if (!Number.isFinite(scale) || scale < 0 || scale > 2) throw Error('Choose a strength from 0 to 2.')
  return { prompt: (trigger + ' ' + prompt.trim()).trim(), loras: [{ path: url.href, scale }] }
}
