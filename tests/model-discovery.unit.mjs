import { test } from 'node:test'
import assert from 'node:assert/strict'
import catalog from '../web/public/model-index.json' with { type: 'json' }
import curated from '../web/src/models/collections.json' with { type: 'json' }
import { queryRows, searches } from '../web/src/models/directory-search.js'

const models = catalog.map(([id, category, title, image, license, date, tags, kind]) =>
  ({ id, category, title, image, license, date, tags, kind }))
const capabilities = ['Image', 'Video', 'Training', '3D', 'Audio', 'Text', 'JSON', 'Workflows', 'Worlds']
const query = (query, saved = new Set()) =>
  queryRows(models, { q: '', ...Object.fromEntries(new URLSearchParams(query)) }, saved, capabilities)

test('every provider and every task shortcut leads to matching active entries', () => {
  for (const [name, provider] of curated.labs)
    assert.ok(query('provider=' + provider).matches.length, name)
  for (const [name, search] of Object.entries(searches)) {
    assert.ok(curated.sections.some((s) => s.slug === name))
    assert.ok(query(search).matches.length, name)
  }
  assert.equal(query(searches['flux-3-max-by-fal']).matches.length, 3)
  assert.ok(query('provider=google').matches.length >= 12)
})

test('capability counts match the current filters even before a category is selected', () => {
  const { counts } = query('provider=google')
  for (const name of capabilities) {
    const { matches } = query('provider=google&capability=' + name)
    assert.equal(matches.length, counts[name])
  }
  const saved = new Set(['fal-ai/codeformer'])
  const { matches } = query('saved=1&q=FAL-AI+codeformer', saved)
  assert.deepEqual(matches.map((row) => row.id), [...saved])
  assert.deepEqual(query('saved=1&capability=Video', saved).matches, [])
  assert.equal(query('capability=Training').matches.length, models.filter((row) => row.category === 'training').length)
  assert.ok(query('tag=image+editing').matches.every((r) => r.tags.includes('image editing')))
})

test('newest and alphabetical orders do not mutate the catalog snapshot', () => {
  const initial = [...models]
  const newest = query('sort=Newest').matches
  assert.ok(newest.slice(1).every((row, i) => (row.date || '') <= (newest[i].date || '')))
  const names = query('sort=Name').matches
  assert.ok(names.slice(1).every((row, i) => row.title.localeCompare(names[i].title) >= 0))
  assert.deepEqual(initial, models)
})
