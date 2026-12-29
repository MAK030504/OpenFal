import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createWan, composeWan, wan } from '../workflows/wan.mjs'

const frame = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const input = { model: wan.id, prompt: 'Wind moves through the reeds', ratio: '9:16', seconds: 4, seed: 4 }
const status = async () => ({ result: {}, directory: 'checkpoints' })

test('validate the picture before uploading and pass the resulting filename through both graphs', async () => {
  for (const variant of ['compact', 'standard']) {
    const calls = []
    const run = createWan({
      inspect: async () => ({ ready: true, variant }),
      call: async (url, opts) => {
        const path = new URL(url).pathname
        calls.push(path)
        if (path === '/queue') return { queue_running: [], queue_pending: [] }
        if (path === '/upload/image') {
          const blob = opts.body.get('image')
          assert.equal(blob.type, 'image/png')
          assert.deepEqual(Buffer.from(await blob.arrayBuffer()), Buffer.from(frame.split(',')[1], 'base64'))
          return { name: 'frame.png' }
        }
        assert.equal(path, '/prompt')
        const { prompt } = JSON.parse(opts.body)
        assert.equal(prompt['73'].inputs.image, 'frame.png')
        assert.equal(prompt['109'].inputs.height, 512)
        assert.deepEqual(prompt['109'].inputs[variant === 'compact' ? 'start_image' : 'reference_image'], ['73', 0])
        return { prompt_id: 'owned' }
      },
    })
    const submit = (image) => run({ ...input, action: 'submit', images: [image] }, { status })
    assert.throws(() => composeWan({ ...input, images: [frame] }, undefined, 'darwin', variant), /picture/)
    await assert.rejects(submit('data:image/png;base64,iVBORw0KGgo='), /readable/)
    const large = Buffer.from(frame.split(',')[1], 'base64')
    large.writeUInt32BE(25000000, 16)
    await assert.rejects(submit('data:image/png;base64,' + large.toString('base64')), /24 megapixels/)
    assert.deepEqual(calls, [])
    assert.ok((await submit(frame)).id)
    assert.deepEqual(calls, ['/queue', '/upload/image', '/prompt'])
  }
})

test('report queue transitions and allow history to catch up before reporting a lost clip', async () => {
  let pending = [], running = [], history = {}
  const run = createWan({
    inspect: async () => ({ ready: true }),
    read: async (file) => file.filename,
    call: async (url) => {
      if (url.endsWith('/queue')) return { queue_running: running, queue_pending: pending }
      if (url.endsWith('/prompt')) return { prompt_id: 'owned' }
      assert.ok(url.endsWith('/history/owned'))
      return history
    },
  })
  const { id } = await run({ ...input, action: 'submit' }, { status })
  const poll = () => run({ model: wan.id, action: 'status', id })
  pending = [[1, 'owned']]
  assert.equal((await poll()).phase, 'queued')
  running = pending
  pending = []
  assert.equal((await poll()).phase, 'running')
  running = []
  assert.equal((await poll()).phase, 'checking')
  history = { owned: { outputs: { 69: { videos: [{ type: 'output', filename: 'waves.mp4' }] } } } }
  assert.deepEqual(await poll(), { state: 'completed', video: 'waves.mp4' })
  const retry = await run({ ...input, action: 'submit' }, { status })
  history = {}
  const retryStatus = () => run({ model: wan.id, action: 'status', id: retry.id })
  assert.equal((await retryStatus()).state, 'pending')
  assert.equal((await retryStatus()).state, 'failed')
})

test('a download cannot change packs silently and only its initiator can pause the transfer', async () => {
  const run = createWan({ inspect: async () => ({ canInstall: true, variant: 'standard' }) })
  let nextChunk
  const gate = new Promise((resolve) => { nextChunk = resolve })
  const state = { progress: 99 }
  const context = {
    status, state, locked: () => state.installing,
    install: async (_, __, progress) => {
      assert.equal(state.progress, undefined)
      progress(7)
      await gate
      progress(10)
    },
  }
  const install = (variant) => run({ model: wan.id, action: 'install', variant }, context)
  const pause = (id) => run({ model: wan.id, action: 'pause-install', id }, context)
  await assert.rejects(install('compact'), /size changed/)
  const { id } = await install('standard')
  assert.ok(id)
  assert.equal(state.progress, 7)
  await assert.rejects(pause('another'), /changed/)
  assert.equal((await pause(id)).state, 'pausing')
  nextChunk()
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(state.installing, false)
  assert.equal(state.progress, 7)
  assert.match(state.error, /paused/)
  await assert.rejects(pause(id), /changed/)
})
