import assert from 'node:assert/strict'
import test from 'node:test'
import { requests, compare, total, requestFields } from '../web/src/sandbox/batch.js'
import { choicesFor, comparisonEngine, parameters, validPrice } from '../web/src/sandbox/engine.js'

const round = { seed: 42, repeat: 2, prompt: 'A boat at dawn', mode: 'text-to-image', ratio: '1:1', images: [] }
const hosted = ['a', 'b', 'c'].map((id) => ({ id: 'studio/' + id, category: round.mode, provider: 'fal' }))

test('three models at quantity two keep six positions, distinct seeds and prices through mixed failures', async () => {
  const prices = [0.02, 0.01, 0.05, 0.07, 0.03, 0.02]
  const jobs = requests(round, hosted, prices)
  let pending = 0, high = 0
  await compare(jobs, async ({ tile, item }) => {
    high = Math.max(++pending, high)
    await new Promise((resolve) => setTimeout(resolve, 1))
    pending--
    tile.requestId = item.id + '-' + tile.seed
    if (item === hosted[1] && tile.seed === 42) throw new Error('Invalid model input')
    tile.state = 'Completed'
    tile.url = 'https://example.org/' + tile.requestId
  })
  const tiles = jobs.map(({ tile }) => tile)
  assert.equal(high, 3)
  assert.equal(new Set(tiles.map((t) => t.id)).size, 6)
  assert.equal(new Set(tiles.map((t) => t.requestId)).size, 6)
  assert.deepEqual(tiles.map((t) => t.seed), [42, 42, 42, 43, 43, 43])
  assert.deepEqual(tiles.map((t) => t.price), prices)
  assert.equal(tiles[1].failed, true)
  assert.equal(tiles[1].state, 'Invalid model input')
  assert.equal(tiles.filter((t) => t.url).length, 5)
  assert.equal(total(tiles).toFixed(2), '0.20')
  tiles[1].price = null
  assert.equal(total(tiles), null)
})

test('one local slot across personal deployments and direct generation, including after errors', async () => {
  const jobs = requests(round, [{ provider: 'deployment' }, { provider: 'comfyui' }])
  const events = []
  await compare(jobs, async ({ tile }) => {
    events.push('start')
    await Promise.resolve()
    events.push('end')
    if (tile.provider === 'deployment') throw Error('Not available')
  })
  assert.deepEqual(events, Array(4).fill(['start', 'end']).flat())
  assert.equal(jobs.filter((j) => j.tile.failed).length, 2)
  assert.equal(total(jobs.map((j) => j.tile)), 0)
})

test('shared inputs map to first and last frames, unsupported settings are disclosed, and media stays out of inspection', () => {
  const schema = { required: ['instruction', 'first_frame_url', 'last_frame_url'], properties: {
    instruction: { type: 'string' },
    first_frame_url: { type: 'string' }, last_frame_url: { type: 'string' },
    width: { type: 'integer', minimum: 1024 }, height: { type: 'integer' },
  } }
  const images = ['data:image/png;base64,YQ==', 'data:image/jpeg;base64,Yg==']
  const { input, warnings } = parameters(schema, { ...round, mode: 'image-to-video', images })
  assert.deepEqual(input, { instruction: round.prompt, first_frame_url: images[0], last_frame_url: images[1] })
  assert.match(warnings.join(' '), /Seed unsupported.*instruction.*dimensions unsupported/)
  assert.doesNotMatch(JSON.stringify(requestFields(input)), /base64/)
  assert.throws(() => parameters(schema, { ...round, mode: 'image-to-video', images: images.slice(0, 1) }))
  for (const cost_total of [false, ' ', null, [], {}, 'NaN', -1])
    assert.equal(validPrice({ currency: 'USD', status: 'complete', cost_total }), null)
  assert.equal(validPrice({ currency: 'USD', status: 'complete', cost_total: '0' }), 0)
  const choices = choicesFor(round.mode, null, hosted.map((item, i) => ({ ...item, kind: ['unspecified', 'training', 'inference'][i] })))
  assert.deepEqual(choices.filter((c) => c.provider === 'fal').map((c) => c.id), ['studio/c'])
})

test('cancel addresses the accepted job exactly once, before any further status request', async () => {
  const calls = []
  let stop = false
  const engine = comparisonEngine({ operations: {
    submit: async () => { calls.push('submit'); return 'job-1' },
    status: async () => { calls.push('status'); return { pending: true, label: 'IN_QUEUE' } },
    cancel: async (...args) => calls.push(args),
  }, sleep: async () => { stop = true } })
  const execute = () => engine.execute({ item: hosted[0], input: {} }, () => {}, () => stop)
  await assert.rejects(execute(), /Cancellation requested/)
  await assert.rejects(execute(), /Stopped before submission/)
  assert.deepEqual(calls, ['submit', 'status', ['studio/a', 'job-1']])
})
