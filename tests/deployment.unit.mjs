import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { modules } from '../runtime/modules.mjs'

const text = file => readFile(new URL('../' + file, import.meta.url), 'utf8')
const readme = await text('README.md')

test('release instructions link to local files, runner contracts, credits and the screen guide', async () => {
  const links = new Set()
  for (const [, target] of readme.matchAll(/(?:\]\(|(?:href|src|srcset)=")([^")\s]+)/g)) {
    if (/^(?:[\w+.-]+:|#|\/\/)/.test(target)) continue
    const file = target.split(/[?#]/)[0].replace(/^\.\//, '')
    const info = await stat(new URL('../' + file, import.meta.url))
    assert(info.isDirectory() || info.size > 0, 'Empty README target ' + file)
    links.add(file)
  }
  for (const file of ['docs/runner-modules.md', 'docs/operator.md', 'docs/local-screen-check.md',
    'LICENSE', 'web/public/third-party-notices.txt']) {
    assert(links.has(file), 'Missing README link to ' + file)
  }
  assert(readme.includes('https://imagine-art.github.io/OpenFal/screen-guide/'))
  const catalog = JSON.parse(await text('web/public/model-index.json'))
  for (const [, count] of readme.matchAll(/([\d,]+) (?:model entries|active entries)/g))
    assert.equal(Number(count.replaceAll(',', '')), catalog.length, 'Refresh README catalog size.')
})

test('the runner guide identifies each registered adapter and its current contract', async () => {
  const guide = await text('docs/runner-modules.md')
  for (const { id, contract } of Object.values(modules)) {
    const row = guide.split('\n').find(line => line.startsWith('| [' + id + ']('))
    assert(row?.includes('`' + contract + '`'), 'Document ' + id + ' as ' + contract)
  }
})

test('the route table, offline guide and published screen counts agree', async () => {
  const table = await text('docs/local-screen-check.md')
  const routes = Array.from(table.matchAll(/^\| `(#[^`]+)` \|/gm), m => m[1])
  const guide = JSON.parse((await text('docs/screens/guide-data.js')).replace(/^globalThis\.screenGuide = /, ''))
  assert(routes.includes('#home'))
  assert(routes.includes('#release-notes'))
  for (const route of routes)
    assert.doesNotMatch(route, /^#(?:(?:infrastructure|rates|enterprise-hub|pricing|catalog-guide)$|models\/(?:collection|lab)=)/)
  assert(table.includes('[console guide](operator.md)'))
  assert.equal(Number(table.match(/(\d+) images show/)?.[1]), routes.length * 2)
  const revision = table.match(/\[revision ([a-f0-9]+)\]/)?.[1]
  assert(revision && (await text('docs/screens/guide.js')).includes('revision ' + revision))
  assert.deepEqual(guide.map(row => row[1]), routes)
  for (const [, count] of (table + '\n' + readme).matchAll(/\b(\d+) (?:recorded routes|screens at desktop)/g))
    assert.equal(Number(count), routes.length, 'Refresh the advertised screen count.')
  for (const [name, route, large, small] of guide) {
    assert.equal(name, 'OpenFal')
    assert(large.endsWith('-1440.jpg') && small.endsWith('-390.jpg'), 'Missing desktop or phone for ' + route)
    const row = table.split('\n').find(line => line.startsWith('| `' + route + '` |'))
    for (const file of [large, small]) {
      assert(row.includes('(screens/' + file + ')'), file)
      assert((await stat(new URL('../docs/screens/' + file, import.meta.url))).size > 0, file)
    }
  }
})
