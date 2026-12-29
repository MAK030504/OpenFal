import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { localTrainer, prepare } from '../control/training/index.mjs'

async function workspace(t) {
  const home = await mkdtemp(join(import.meta.dirname, '.local-train-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  const id = randomUUID()
  const dir = join(home, 'training', id)
  await mkdir(dir, { recursive: true })
  const trainer = localTrainer({ home, env: {}, acquire() { assert.fail('No model expected') } })
  return { home, id, dir, trainer }
}

test('mflux gets real paired images, trigger, sample description and memory-conserving recipe', async (t) => {
  const { dir, id, trainer } = await workspace(t)
  const bytes = await readFile(new URL('../../web/public/studio-art/after-hours.jpg', import.meta.url))
  const items = [1, 2, 3].map((i) => ({
    data: 'data:image/jpeg;base64,' + bytes.toString('base64'), caption: 'MY_STYLE photo ' + i,
  }))
  const input = { items, trigger: 'MY_STYLE', prompt: 'A house', epochs: 3 }
  const info = await prepare(input, dir, '/model')
  assert.equal(info.base, 'z-image')
  assert.equal(info.total, 9)
  assert.equal(await readFile(join(dir, 'images', 'preview.txt'), 'utf8'), 'MY_STYLE A house')
  assert.equal(await readFile(join(dir, 'images', 'photo-2.txt'), 'utf8'), items[2].caption)
  assert.deepEqual(await readFile(join(dir, 'images', 'photo-2.jpg')), bytes)
  const config = JSON.parse(await readFile(join(dir, 'train.json')))
  assert.equal(config.quantize, 4)
  assert.equal(config.gradient_checkpointing, true)
  assert.equal(config.low_ram, true)
  assert.equal(config.training_loop.num_epochs, 3)
  assert.equal(config.monitoring.generate_image_frequency, 9)
  await writeFile(join(dir, 'job.json'), JSON.stringify({ ...info, state: 'training' }))
  const before = await trainer.call({ action: 'status', id })
  assert.equal(before.state, 'interrupted')
  assert.equal(before.dataset, true)
  assert.equal(before.weights, false)
  assert.equal(before.sample, undefined)
  await trainer.call({ action: 'deleteDataset', id })
  assert.equal((await trainer.call({ action: 'status', id })).dataset, false)
  await trainer.call({ action: 'delete', id })
  assert.equal((await trainer.call({ action: 'inspect' })).jobs.length, 0)
})

test('rejects tampered base, arbitrary file access, missing permissions and missing setup before execution', async (t) => {
  const { trainer, id, dir } = await workspace(t)
  const input = { action: 'submit', trigger: 'MY_STYLE', prompt: 'A house', epochs: 3, base: 'z-image',
    items: Array(3).fill({ data: 'bad', caption: 'photo' }) }
  await assert.rejects(trainer.call(input), /permission/)
  await assert.rejects(trainer.call({ ...input, rights: true }), /Set up/)
  await assert.rejects(trainer.call({ action: 'delete', id: '../../' }), /settings/)
  await assert.rejects(trainer.call({ action: 'render', base: 'flux', id, scale: 1, seed: 1, prompt: 'x' }), /settings/)
  await writeFile(join(dir, 'job.json'), JSON.stringify({ base: 'flux' }))
  await assert.rejects(trainer.call({ action: 'weights', id }), /original base/)
  await assert.rejects(prepare(input, dir, '/model'), /JPEG/)
})
