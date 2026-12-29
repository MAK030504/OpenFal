// Runtime counterpart of tests/production-licenses.unit.mjs, adapted from OpenKrea (Apache-2.0).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'

const read = path => readFile(new URL('../' + path, import.meta.url), 'utf8')
const json = async path => JSON.parse(await read(path))
const supplemental = await read('NOTICE-packages.txt')
const { packages } = await json('package-lock.json')

test('installed runtime dependencies retain notices for the actual release, including npm aliases', async () => {
  const credits = new Map([
    ['@polka/url', 'Luke Edwards'],
    ['sirv', 'Luke Edwards'],
    ['gearhash-jit', '2023 Hugging Face'],
    ['robot3', '2019, Matthew Phillips'],
  ])
  for (const [dir, entry] of Object.entries(packages)) {
    if (!dir || entry.dev) continue
    const name = entry.name ?? dir.split('node_modules/').at(-1)
    if (name.startsWith('@napi-rs/canvas-')) continue
    const pkg = await json(dir + '/package.json')
    assert.equal(pkg.name, name, dir)
    assert.equal(pkg.version, entry.version, dir)
    const files = await readdir(new URL('../' + dir + '/', import.meta.url))
    const notices = files.filter(file => /^(licen[cs]e|notice|copying|copyright|unlicense)/i.test(file))
    if (!notices.length) {
      const title = name + '@' + pkg.version
      const section = supplemental.split(title + '\n')[1]?.split(/\n\n(?=\S+@\d)/)[0]
      assert(credits.has(name) && section?.includes(credits.get(name)), 'Missing credits for ' + title)
      assert.match(section, /github\.com\/[^\n]+\/blob\/[0-9a-f]{40}\//)
      assert.match(section, /IN NO EVENT/)
    }
    for (const file of notices)
      assert((await read(dir + '/' + file)).trim(), 'Empty ' + dir + '/' + file)
  }
  const sdk = await json('node_modules/@openfal/agent-sdk/package.json')
  assert.equal(sdk.name, '@fal-ai/client')
  assert.match(await read('node_modules/@openfal/agent-sdk/LICENSE'), /Copyright 2024/)
})

test('canvas native inventories identify the pinned platform package and corresponding MPL sources', async () => {
  const base = 'node_modules/@napi-rs/'
  const version = packages[base + 'canvas'].version
  assert(supplemental.includes('@napi-rs/canvas@' + version + ' '))
  assert.match(await read(base + 'canvas/LICENSE'), /The Chromium Authors/)
  const natives = (await readdir(new URL('../' + base, import.meta.url))).filter(s => s.startsWith('canvas-'))
  assert(natives.length, 'Install runtime dependencies with the native binding')
  for (const native of natives) {
    const inventory = await json(base + native + '/sbom.cdx.json')
    assert.equal(inventory.metadata.component.name, '@napi-rs/' + native)
    assert.equal(inventory.metadata.component.version, version)
    for (const component of inventory.components.filter(item => item.purl?.startsWith('pkg:generic/')))
      assert(supplemental.includes('/+/' + component.version + '/'), 'Review notices for ' + component.name)
    const covered = inventory.components.filter(item =>
      item.licenses?.some(({ expression, license }) => (expression || license?.id) === 'MPL-2.0'))
    assert.equal(covered.length, 4)
    for (const { name, version } of covered) {
      const url = 'https://static.crates.io/crates/' + name + '/' + name + '-' + version + '.crate'
      assert(supplemental.includes(url), 'Review source notice for ' + name)
    }
  }
})
