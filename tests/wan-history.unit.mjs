import test from 'node:test'
import assert from 'node:assert/strict'
import { videoRecorder } from '../web/src/console/video-history.js'

function storage() {
  const rows = new Map()
  return {
    rows,
    add: async (row) => rows.set(row.id, row),
    where(key) {
      assert.equal(key, 'id')
      return { equals: (id) => ({ modify: async (fn) => fn(rows.get(id)) }) }
    },
  }
}

for (const model of ['wan-t2v', undefined]) {
  test((model || 'LTX') + ' retains request settings and never logs pictures or output bytes', async () => {
    const history = storage()
    const replies = [
      { ready: true }, { id: 'clip' }, { state: 'pending', phase: 'running' },
      { state: 'completed', video: 'output bytes' }, { state: 'pending', phase: 'queued' },
    ]
    const video = videoRecorder({ localVideo: async () => replies.shift() }, history, assert.fail)
    await video({ action: 'inspect', model })
    assert.equal(history.rows.size, 0)
    const { id } = await video({
      action: 'submit', model, prompt: 'A tumbleweed rolls', seed: 0, ratio: '16:9', seconds: 3, images: ['private photo'],
    })
    const poll = () => video({ action: 'status', model, id })
    await poll()
    assert.equal((await poll()).video, 'output bytes')
    await poll()
    const [row] = history.rows.values()
    assert.equal(row.state, 'completed')
    assert.equal(row.input.seed, 0)
    assert.equal(row.input.usedReference, true)
    assert.equal(row.billable, false)
    assert.equal(row.external, 'clip')
    assert.deepEqual(row.events.map((event) => event.state), ['queued', 'running', 'completed'])
    assert.doesNotMatch(JSON.stringify(row), /private photo|output bytes/)
  })
}

test('connection loss leaves a live job intact, then confirmed cancellation closes it', async () => {
  const history = storage()
  const video = videoRecorder({
    async localVideo({ action }) {
      if (action === 'submit') return { id: 'pending' }
      if (action === 'cancel') return { state: 'cancelled' }
      throw Error('Runner offline')
    },
  }, history, assert.fail)
  const { id } = await video({ action: 'submit' })
  const [row] = history.rows.values()
  await assert.rejects(video({ action: 'status', id }), /offline/)
  assert.equal(row.state, 'queued')
  await video({ action: 'cancel', id })
  assert.equal(row.state, 'cancelled')
  assert.ok(row.ended >= row.at)
})

test('only confirmed cancellation clears the matching reminder across video tools', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  const tab = {
    'openfal:wan:pending': 'a',
    'openfal.local-video.#tools/text-to-video': 'a',
    'openfal.local-video.#tools/ai-video-generator': 'b',
    'openfal.ltx.request': 'a',
    unrelated: 'a',
    getItem(key) { return this[key] },
    removeItem(key) { delete this[key] },
  }
  Object.defineProperty(globalThis, 'sessionStorage', { value: tab, configurable: true })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'sessionStorage', original)
    else delete globalThis.sessionStorage
  })
  const replies = ['pending', 'cancelled', 'cancelled']
  const video = videoRecorder({ localVideo: async () => ({ state: replies.shift() }) }, {}, () => {})
  const stop = (model) => video({ model, id: 'a', action: 'cancel' })
  await stop('wan-t2v')
  assert.equal(tab['openfal:wan:pending'], 'a')
  await stop('wan-t2v')
  assert.equal(tab['openfal:wan:pending'], undefined)
  assert.equal(tab['openfal.ltx.request'], 'a')
  await stop()
  assert.equal(tab['openfal.ltx.request'], undefined)
  assert.equal(tab['openfal.local-video.#tools/text-to-video'], undefined)
  assert.equal(tab['openfal.local-video.#tools/ai-video-generator'], 'b')
  assert.equal(tab.unrelated, 'a')
})

test('unavailable history cannot mask a video response or prevent cancellation', async () => {
  const actions = [], warnings = []
  const video = videoRecorder({
    async localVideo({ action }) {
      actions.push(action)
      if (action === 'submit') return { id: 'busy' }
      if (action === 'status') return { state: 'pending', phase: 'running' }
      return { state: 'cancelled' }
    },
  }, {}, (message) => warnings.push(message))
  const { id } = await video({ action: 'submit' })
  assert.equal((await video({ action: 'status', id })).state, 'pending')
  assert.equal((await video({ action: 'cancel', id })).state, 'cancelled')
  assert.deepEqual(actions, ['submit', 'status', 'cancel'])
  assert.equal(warnings.length, 3)
})
