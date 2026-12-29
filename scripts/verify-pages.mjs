// Run from the tested checkout after building the app and the guide.
// Playwright APIRequestContext, Apache-2.0, node_modules/@playwright/test/{LICENSE,NOTICE}.
import { request } from '@playwright/test'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const files = (await readdir(dist, { withFileTypes: true, recursive: true }))
  .filter(entry => entry.isFile())
  .map(entry => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort()

for (const required of ['index.html', 'third-party-notices.txt', 'screen-guide/index.html', 'screen-guide/guide-data.js'])
  assert(files.includes(required), 'Missing build output ' + required)
assert(files.some(file => /^assets\/.+\.js$/.test(file)), 'Missing application JavaScript')

const site = await request.newContext({
  baseURL: 'https://imagine-art.github.io/OpenFal/',
  extraHTTPHeaders: { 'Cache-Control': 'no-cache' },
})
try {
  for (const file of files) {
    const path = file.split('/').map(encodeURIComponent).join('/').replace(/(^|\/)index\.html$/, '$1')
    const response = await site.get(path || './', { maxRedirects: 0, timeout: 45000 })
    try {
      assert.equal(response.status(), 200, 'Pages did not serve ' + file)
      const type = response.headers()['content-type'] || ''
      if (file.endsWith('.html')) assert.match(type, /^text\/html\b/, file)
      if (file.endsWith('.js')) assert.match(type, /javascript/, file)
      if (file.endsWith('.css')) assert.match(type, /^text\/css\b/, file)
      const expected = await readFile(join(dist, file))
      assert(expected.equals(await response.body()), 'Published bytes differ for ' + file)
    } finally {
      await response.dispose()
    }
  }
  console.log('Matched', files.length, 'published files including scripts, credits and screen previews.')
} finally {
  await site.dispose()
}
