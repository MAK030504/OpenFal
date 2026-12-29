import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { install, recommend } from '../models.mjs'
import { packBytes } from '../pack-install.mjs'
import { zImage } from '../workflows/z-image.mjs'

const bytes = Buffer.from('header and body')
const spec = { name: 'sample', folder: 'files', size: bytes.length,
  sha: createHash('sha256').update(bytes).digest('hex') }
const pack = { ...spec, files: [spec], id: 'tiny' }
async function fixture(t) {
  const root = await mkdtemp('.image-install-')
  t.after(() => rm(root, { recursive: true, force: true }))
  const directory = join(root, 'checkpoints')
  const folder = join(root, 'files')
  await mkdir(directory)
  await mkdir(folder)
  return { directory, folder }
}

test('stop releases the pack lock and keeps only unpublished bytes for the next ranged read', async t => {
  const { directory, folder } = await fixture(t)
  const partial = join(folder, '.' + spec.sha + '.partial')
  await writeFile(partial, bytes.subarray(0, 4))
  const controller = new AbortController()
  const stopped = install(pack, directory, () => {}, async (_, offset, signal) => {
    assert.equal(offset, 4)
    assert.equal(signal, controller.signal)
    return new ReadableStream({ start() { setImmediate(() => controller.abort()) } })
  }, controller.signal)
  await assert.rejects(stopped, { name: 'AbortError' })
  assert.equal(await packBytes(pack, directory), 4)
  assert.deepEqual(await readdir(folder), ['.' + spec.sha + '.partial'])
  const progress = []
  await install(pack, directory, p => progress.push(p), async (_, offset) => {
    assert.equal(offset, 4)
    return [bytes.subarray(offset)]
  })
  assert.deepEqual(await readFile(join(folder, spec.name)), bytes)
  assert.equal(await packBytes(pack, directory), bytes.length)
  assert.equal(progress.at(-1), 100)
  assert.deepEqual(await readdir(folder), ['sample'])
})

test('a cancelled standalone download releases its partial file', async t => {
  const { directory } = await fixture(t)
  const controller = new AbortController()
  await assert.rejects(install(spec, directory, () => controller.abort(), async () => [bytes], controller.signal),
    { name: 'AbortError' })
  assert.deepEqual(await readdir(directory), [])
})

test('the device check reserves disk space only for remaining bytes and keeps a safety margin', () => {
  const device = { unified: true, memoryGB: 24, diskGB: 3 }
  assert.equal(recommend(device, []).recommendation, null)
  const { recommendation } = recommend(device, [], zImage.size - 2e9)
  assert.equal(recommendation.resume, true)
  assert.equal(recommendation.gb, 2)
  assert.equal(recommend(device, [], zImage.size - 2e9 - 1).recommendation, null)
})
