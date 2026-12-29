import { presets } from '../workflows/graph.js'
import { grade } from '../workflows/grade.js'

export const photoTask = 'image-to-crop'
export const looks = presets.filter.map((title) => ({
  category: photoTask, provider: 'browser', title, id: 'look:' + title,
}))
const offset = { type: 'integer', minimum: 0, maximum: 100, default: 50 }
export const cropSettings = {
  properties: {
    x: { ...offset, title: 'Horizontal position (%)' },
    y: { ...offset, title: 'Vertical position (%)' },
    zoom: { type: 'integer', title: 'Zoom (%)', minimum: 100, maximum: 400, default: 100 },
  },
}

// Apply exactly the same crop and color tools as the image and workflow editors.
export async function editPhoto({ src, style, width, height, x = 50, y = 50, zoom = 100 }, stopped) {
  const { transform } = await import('../tools/image.js')
  if (stopped()) throw Error('Stopped before editing.')
  const image = new Image()
  image.src = await transform(src, 'resize-image', { width, height, x, y, zoom })
  await image.decode()
  if (stopped()) throw Error('Stopped before applying the color treatment.')
  const output = document.createElement('canvas')
  output.width = width
  output.height = height
  return grade(output, image, style)
}
