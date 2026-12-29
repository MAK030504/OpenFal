import { FastAverageColor } from './vendor/fast-average-color.js'
import pMap from './vendor/p-map.js'
import { readResult } from './gallery.js'

const signatures = new WeakMap()

// Compare a 3 × 3 grid so that a blue sky and a blue foreground rank differently.
// All measurements run here. No user-supplied query image goes to the provider.
async function signature(file) {
  const bitmap = await createImageBitmap(file, { resizeWidth: 96, resizeHeight: 96 })
  const colors = new FastAverageColor()
  try {
    const values = []
    for (let top = 0; top < 96; top += 32)
      for (let left = 0; left < 96; left += 32) {
        const pixel = colors.getColor(bitmap, { top, left, width: 32, height: 32, silent: true })
        if (pixel.error) throw pixel.error
        values.push(...pixel.value.slice(0, 3))
      }
    return values
  } finally {
    bitmap.close()
    colors.destroy()
  }
}

export function distance(sample, query) {
  return sample.reduce((sum, value, i) => sum + (value - query[i % query.length]) ** 2, 0)
}

export async function rankPictures(tiles, query, current) {
  if (query instanceof File && (query.size > 10 * 1024 * 1024 || !/^image\/(png|webp|jpeg)$/.test(query.type)))
    throw Error('Choose a PNG, JPEG or WebP up to 10 MB.')
  const reference = typeof query === 'string'
    ? query.slice(1).match(/../g).map((v) => parseInt(v, 16))
    : await signature(query)
  const scores = new Map()
  await pMap(tiles, async (tile) => {
    if (!current()) return
    try {
      if (!signatures.has(tile)) signatures.set(tile, await signature(await readResult(tile.url)))
      scores.set(tile, distance(signatures.get(tile), reference))
    } catch {
      // Expired links and files a server does not allow us to read remain in history.
    }
  }, { concurrency: 2 })
  return scores
}
