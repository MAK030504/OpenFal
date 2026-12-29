import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createCanvas } from '@napi-rs/canvas'
import { verifySample } from '../control/release-check.mjs'
import { platform } from '../control/platform.mjs'

const square = createCanvas(512, 512).toDataURL('image/png')
const config = { engine: 'landscape', size: 'square', seed: 0, prefix: 'Warm ' }
const name = 'my-studio'

test('publication rejects invalid output before switching and preserves samples and pinned examples on rollback', async (t) => {
  let image = square
  const calls = []
  const service = platform({ verifySample, execute: async (_, body) => {
    calls.push(body)
    return image
  } })
  t.after(() => service.close())
  const call = (action, data) => service.call({ action, name, ...data })
  await call('deploy', { config, sample: 'rain' })
  assert.deepEqual(calls[0], { provider: 'landscape', model: '', seed: 0, width: 512, height: 512, prompt: 'Warm rain' })
  for (const bad of ['not a URL', square.slice(0, 64), createCanvas(512, 256).toDataURL('image/png')]) {
    image = bad
    await assert.rejects(call('deploy', { config, sample: 'clouds' }), /sample/)
    assert.equal(call('summary').apps[0].rev, 1)
  }
  image = square
  await call('deploy', { config, sample: 'ocean' })
  image = ''
  await assert.rejects(call('activate', { rev: 1 }), /sample/)
  assert.equal(call('summary').apps[0].rev, 2)
  image = square
  await call('activate', { rev: 1 })
  assert.equal(call('summary').apps[0].rev, 1)
  assert.equal(call('releaseSample', { rev: 2 }).prompt, 'ocean')
  assert.equal(call('releaseSample', { rev: 1 }).image, square)
  assert.equal(call('summary').releases[0].image, undefined)
  const input = { prompt: 'again' }
  assert.equal(call('submit', { input, rev: 2 }).rev, 2)
  assert.equal(call('submit', { input }).rev, 1)
  const { secret } = call('issue', { label: 'submitter' })
  assert.throws(() => service.call({ action: 'submit', name, input, rev: 2 }, secret), /restricted/)
  assert.throws(() => call('submit', { input, rev: 42 }), /revision/)
})

test('installed model checks are exclusive, validate the actual render and leave no deployment behind', async (t) => {
  const model = 'Z-Image Turbo'
  let release, observed
  const service = platform({
    verifySample,
    installed: async () => [model],
    execute: async (engine, body, signal) => {
      observed = signal
      assert.equal(engine, 'comfyui')
      assert.equal(body.model, model)
      return new Promise((resolve) => { release = resolve })
    },
  })
  t.after(() => service.close())
  const check = (selected, ticket) => service.call({ action: 'testModel', model: selected, ticket, prompt: 'A lake' })
  await assert.rejects(check('missing'), /installed/)
  const ticket = randomUUID()
  const first = check(model, ticket)
  await assert.rejects(check(model), /Wait/)
  assert.throws(() => service.call({ action: 'cancelCheck', ticket: randomUUID() }), /ended/)
  service.call({ action: 'cancelCheck', ticket })
  assert.equal(observed.aborted, true)
  release(square)
  await assert.rejects(first, /cancelled/)
  const next = check(model)
  await new Promise(setImmediate)
  release(square)
  const sample = await next
  assert.equal(sample.width, 512)
  assert.equal(sample.image, square)
  assert.deepEqual(service.call({ action: 'summary' }).apps, [])
})
