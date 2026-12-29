import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { landscape } from '../../web/src/landscape.js'

test('landscape photo strength, center crop and a repeated export preserve the chosen edit', async () => {
  const layer = createCanvas(40, 20)
  const color = layer.getContext('2d')
  color.fillStyle = '#ff0000'
  color.fillRect(0, 0, 40, 20)
  color.fillStyle = '#00ffff'
  color.fillRect(10, 0, 20, 20)
  const project = { width: 80, height: 80, seed: 48, prompt: 'night', layer }
  const draw = (opacity) => landscape({ ...project, opacity }, createCanvas)
  const original = landscape({ ...project, layer: null }, createCanvas)
  assert.equal(draw(0), original)
  const mid = draw(43)
  assert.notEqual(mid, original)
  assert.equal(draw(43), mid)
  const full = draw(100)
  assert.notEqual(full, mid)
  const surface = createCanvas(80, 80).getContext('2d')
  surface.drawImage(await loadImage(full), 0, 0)
  for (const x of [4, 40, 76])
    assert.deepEqual([...surface.getImageData(x, 42, 1, 1).data], [0, 255, 255, 255])
})
