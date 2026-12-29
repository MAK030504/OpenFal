import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { artwork, isArtwork } from '../web/src/models/art.js'
import { falCatalog } from '../web/src/models/fal.js'
import { collect } from '../scripts/snapshot.mjs'

test('all catalogue covers are original studio illustrations and work offline', async () => {
  const data = JSON.parse(await readFile('docs/studio-art.json'))
  const keys = new Set()
  for (const { path, sha256 } of data) {
    assert.ok(isArtwork(path.replace(/\.jpg$/, '.avif')))
    assert.equal(
      createHash('sha256')
        .update(await readFile('web/public/' + path))
        .digest('hex'),
      sha256,
    )
    keys.add(path)
  }
  const directory = falCatalog(async () => ({
    ok: true,
    json: async () => JSON.parse(await readFile('web/public/model-index.json')),
  }))
  const rows = await directory.index()
  assert.ok(rows.length > 1000)
  for (const item of [...directory.initial, ...rows]) {
    assert.ok(keys.has(item.image))
    assert.equal(item.image, artwork(item.id))
  }
  for (const item of directory.slides) assert.ok(keys.has(item.image))
})
test('updating the index or getting a live result will not import third-party thumbnails', async () => {
  const page = {
    models: [
      {
        endpoint_id: 'test/one',
        metadata: { status: 'active', kind: 'inference', thumbnail_url: 'https://example.com/cover.jpg' },
      },
    ],
    has_more: false,
  }
  assert.equal((await collect(() => page))[0][3], artwork('test/one'))
  const directory = falCatalog(async () => ({ ok: true, json: async () => page }))
  assert.equal((await directory.page({})).items[0].image, artwork('test/one'))
})
