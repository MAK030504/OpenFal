import test from 'node:test'
import assert from 'node:assert/strict'
import { runWan, wanModel } from '../web/src/tools/wan.js'
import { readGraph, template, plan } from '../web/src/workflows/graph.js'

const params = { prompt: 'A gull turns', ratio: '16:9', seconds: 3, seed: 123, images: [] }
const video = 'data:video/mp4;base64,AA=='
const offer = { canInstall: true, gb: 11.3, license: 'Apache-2.0' }
const pause = async () => {}
function mock(replies) {
  const history = []
  return {
    history,
    localVideo: async (input) => {
      assert.equal(input.model, wanModel)
      history.push(input)
      if (!replies.length) throw Error('Unexpected operation')
      return replies.shift()
    },
  }
}
test('a download requires an explicit choice for a recognized model and a fresh readiness check', async () => {
  const client = mock([
    offer,
    { ...offer, license: 'manual' },
    offer,
    {},
    { ready: true },
    { id: 'my-clip' },
    { state: 'completed', video },
  ])
  await assert.rejects(runWan(client, params), /skipped/)
  await assert.rejects(runWan(client, params, { allowInstall: () => true }), /latest local/)
  let done = false
  client.deviceStatus = async () => {
    if (done) return { installing: false }
    done = true
    return { installing: true, installingModel: wanModel, progress: 77 }
  }
  const values = []
  const result = await runWan(client, params, {
    allowInstall: () => true,
    pause,
    progress: (_, v) => values.push(v),
  })
  assert.equal(result, video)
  assert.ok(values.includes(77))
  assert.deepEqual(
    client.history.map((x) => x.action),
    ['inspect', 'inspect', 'inspect', 'install', 'inspect', 'submit', 'status'],
  )
})
test('an unmeasured transfer stays indeterminate until the runner reports a percentage', async () => {
  const client = mock([offer, {}, { ready: true }, { id: 'measured' }, { state: 'completed', video }])
  const readings = [undefined, null, -1, 101, 0, 56]
  client.deviceStatus = async () => readings.length
    ? { installing: true, installingModel: wanModel, progress: readings.shift() }
    : { installing: false }
  const download = []
  await runWan(client, params, {
    allowInstall: () => true,
    pause,
    progress(message, value) {
      if (message.startsWith('Downloading')) download.push({ message, value })
    },
  })
  assert.deepEqual(download.map(({ value }) => value), [null, null, null, null, null, 0, 56])
  for (const item of download.filter(({ value }) => value === null)) assert.doesNotMatch(item.message, /%/)
})

test('cancel a single running clip, resume after disconnection without duplicate submission', async () => {
  const client = mock([
    { ready: true },
    { id: 'x' },
    { state: 'pending' },
    { state: 'cancelled' },
    { state: 'completed', video },
  ])
  let stop = false
  await runWan(client, params, {
    stopped: () => stop,
    pause: async () => {
      stop = true
    },
  })
  assert.deepEqual(client.history.at(-1), { model: wanModel, action: 'cancel', id: 'x' })
  assert.equal(await runWan(client, params, { resume: 'existing' }), video)
  assert.deepEqual(client.history.at(-1), { model: wanModel, action: 'status', id: 'existing' })
})
test('a delayed setup or a missing file cannot submit a clip after Stop', async () => {
  const client = mock([{ ready: true }, offer, {}])
  await runWan(client, params, { stopped: () => true })
  client.deviceStatus = async () => ({ installing: false, error: 'Free some space' })
  await assert.rejects(runWan(client, params, { allowInstall: () => true }), /Free some space/)
  await assert.rejects(runWan(client, { ...params, images: ['data:video/mp4;base64,AA=='] }), /reference/)
  assert.equal(
    client.history.some((x) => x.action === 'submit'),
    false,
  )
})
test('Wan graph accepts a reference or text alone and rejects two frames or invalid duration', () => {
  const g = template('wan')
  assert.deepEqual(plan(readGraph(g)).find((s) => s.node.type === 'wan').frames, [2])
  g.edges.push([2, 4, 3])
  assert.throws(() => plan(readGraph(g)), /Incompatible/)
  g.edges.pop()
  g.edges.splice(2, 1)
  g.edges.shift()
  g.nodes.splice(0, 2)
  assert.deepEqual(plan(readGraph(g)).find((s) => s.node.type === 'wan').frames, [])
  g.nodes.find((n) => n.type === 'wan').seconds = 2
  assert.throws(() => readGraph(g), /video settings/)
})

test('text-only mode rejects an attached picture before any download, upload or job', async () => {
  const client = mock([{ ...offer, supportsReference: false }])
  await assert.rejects(
    runWan(client, { ...params, images: ['data:image/png;base64,iVBORw0KGgo='] }, { allowInstall: () => true }),
    /remove the picture/,
  )
  assert.deepEqual(client.history, [{ model: wanModel, action: 'inspect' }])
})

test('missing settings and malformed references cannot trigger setup', async () => {
  const client = mock([])
  for (const changes of [
    { prompt: '   ' }, { prompt: 42 }, { ratio: '4:3' }, { seconds: 2 },
    { seed: -1 }, { images: 'file.png' }, { images: ['data:image/jpeg;base64,'] },
  ]) await assert.rejects(runWan(client, { ...params, ...changes }))
  assert.deepEqual(client.history, [])
})

test('pause only a transfer requested in this run, preserving its reviewed pack', async () => {
  const client = mock([{ ...offer, variant: 'compact' }, { id: 'pack-id' }, { state: 'pausing' }])
  client.deviceStatus = async () => ({ installing: true, installingModel: wanModel, progress: 18 })
  let stop = false
  await assert.rejects(runWan(client, params, {
    allowInstall: () => true,
    stopped: () => stop,
    pause: async () => { stop = true },
  }), /Pausing download/)
  assert.deepEqual(client.history, [
    { model: wanModel, action: 'inspect' },
    { model: wanModel, action: 'install', variant: 'compact' },
    { model: wanModel, action: 'pause-install', id: 'pack-id' },
  ])
  stop = false
  const shared = mock([offer])
  shared.status = await client.deviceStatus()
  shared.deviceStatus = client.deviceStatus
  await runWan(shared, params, {
    stopped: () => stop,
    pause: async () => { stop = true },
  })
  assert.deepEqual(shared.history.map(({ action }) => action), ['inspect'])
})

test('leaving a submitted job preserves the handle for resuming, including when Stop is unconfirmed', async () => {
  const client = mock([
    { ready: true }, { id: 'owned' }, { state: 'pending', phase: 'queued' },
    { state: 'pending' }, { state: 'completed', video },
  ])
  let current, left = false
  const messages = []
  const onId = (id) => { current = id }
  await runWan(client, params, {
    onId,
    detached: () => left,
    progress: (msg) => messages.push(msg),
    pause: async () => { left = true },
  })
  assert.equal(current, 'owned')
  assert.match(messages.at(-1), /Waiting in queue/)
  await assert.rejects(
    runWan(client, {}, { onId, resume: current, stopped: () => true }),
    /confirm the stop/,
  )
  assert.equal(current, 'owned')
  assert.equal(await runWan(client, {}, { onId, resume: current }), video)
  assert.equal(current, undefined)
  assert.deepEqual(client.history.map(({ action }) => action), ['inspect', 'submit', 'status', 'cancel', 'status'])
})
