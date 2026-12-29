// Vite collects licenses from JS chunks. Include public files, worker assets
// and copied modules as well, using the original media manifests where possible.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

const at = path => new URL('../' + path, import.meta.url)
const read = path => readFileSync(at(path))
const json = path => JSON.parse(read(path))
const urlPrefix = 'web/public/'

function reviewedFiles() {
  const files = new Map()
  for (const line of read('scripts/release-assets.sha256').toString().trim().split(/\r?\n/)) {
    const [, sha256, path] = /^([0-9a-f]{64})  (.+)$/.exec(line)
    files.set(path, sha256)
  }
  for (const { path, sha256 } of json('docs/studio-art.json'))
    files.set(urlPrefix + path.replace(/^\.\//, ''), sha256)
  for (const { source, sha256 } of json('docs/real-runs/subjects/verified.json').records) {
    if (source.startsWith(urlPrefix + 'studio-art/'))
      files.set(source.replace('/studio-art/', '/example-cuts/').replace(/\.jpg$/, '.png'), sha256)
  }
  files.set(urlPrefix + 'examples/openfal-voice.wav', json('docs/real-runs/speech.json').sha256)
  return files
}

function dependencies() {
  const { packages } = json('package-lock.json')
  return Object.entries(packages)
    .filter(([path, entry]) => path && !entry.dev)
    .map(([path, { version, license, integrity, resolved }]) => {
      const name = path.split('node_modules/').at(-1)
      const direct = path === 'node_modules/' + name && Object.hasOwn(packages[''].dependencies, name)
      return { name, version, direct, license, integrity, resolved }
    })
}

export const releaseNotices = {
  name: 'openfal-release-notices',
  apply: 'build',
  generateBundle() {
    const files = reviewedFiles()
    for (const dir of [urlPrefix, 'web/src/sandbox/vendor/', 'web/src/media/vendor/']) {
      for (const path of readdirSync(at(dir), { recursive: true })) {
        const name = dir + path.replaceAll('\\', '/')
        if (/\.(?:txt|json)$/i.test(name) || !/[^/.]\.[^/]+$/.test(name)) continue
        if (!files.has(name)) this.error('Record the source and license before distributing ' + name)
      }
    }
    for (const [path, digest] of files) {
      const bytes = read(path)
      const source = /^web\/.*\.(?:js|svg)$/.test(path) ? bytes.toString().replaceAll('\r\n', '\n') : bytes
      if (createHash('sha256').update(source).digest('hex') !== digest)
        this.error('Review the changed source and license for ' + path)
    }
    const inventory = { browserDependencies: dependencies(), sourceSHA256: Object.fromEntries(files) }
    this.emitFile({ type: 'asset', fileName: 'release-inventory.json', source: JSON.stringify(inventory, null, 2) })
    this.emitFile({ type: 'asset', fileName: 'licenses/Fuobe-MIT.txt', source: read('runtime/workflows/LICENSE-Fuobe.txt') })
  },
}
