import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { template, readGraph, plan } from '../web/src/workflows/graph.js'
const { createCanvas, loadImage } = createRequire(new URL('../runtime/package.json', import.meta.url))(
  '@napi-rs/canvas',
)
test('local subject masks retain color, fine alpha edges and transparent background for photos and products', async () => {
  const meta = JSON.parse(await readFile('docs/real-runs/subjects/verified.json'))
  assert.equal(meta.license, 'Apache-2.0')
  assert.equal(meta.records.length, 4)
  assert((await readFile('web/src/tools/subject-worker.js', 'utf8')).includes(meta.revision))
  for (const { source, fixture, sha256, removed, edge, solid, seconds } of meta.records) {
    assert(seconds > 0)
    const bytes = await readFile(fixture || 'web/public/example-cuts/' + source.split('/').pop().replace('.jpg', '.png'))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256)
    const orig = await loadImage(source),
      img = await loadImage(bytes)
    assert.equal(img.width, orig.width)
    assert.equal(img.height, orig.height)
    const ctx = createCanvas(img.width, img.height).getContext('2d')
    ctx.drawImage(img, 0, 0)
    const data = ctx.getImageData(0, 0, img.width, img.height).data
    let bg = 0,
      fg = 0,
      soft = 0
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 6) bg++
      else if (data[i] > 249) fg++
      else soft++
    }
    assert.deepEqual([bg, fg, soft], [removed, solid, edge])
    assert(fg > 500 && bg > 500 && soft > 100)
  }
})
test('a general cutout connects between the image source and clip stage', () => {
  const graph = template('clip')
  graph.nodes.push({ id: 6, type: 'subject', x: 125, y: 100 })
  graph.edges = graph.edges.filter(([source]) => source !== 2)
  graph.edges.push([2, 6], [6, 4, 2])
  assert.equal(plan(readGraph(graph)).find((s) => s.node.id === 4).frames[0], 6)
})
