import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { localVideo, inspect } from '../control/ltx/index.mjs'
import pair from '../control/ltx/video-2.json' with { type: 'json' }
import single from '../control/ltx/video-1.json' with { type: 'json' }
const defs = {}
for (const node of [...Object.values(pair), ...Object.values(single)]) {
  const inputs = (defs[node.class_type] ??= { input: { required: {} } }).input.required
  for (const [field, file] of Object.entries(node.inputs)) {
    if (typeof file !== 'string' || !file.endsWith('.safetensors')) continue
    if (node.class_type === 'UNETLoader') inputs[field] = ['COMBO', { options: ['folder/' + file] }]
    else (inputs[field] ??= [[]])[0].push('folder/' + file)
  }
}
const image = createCanvas(16, 16).toDataURL()
const input = { action: 'submit', prompt: '  Clouds over the hill ', seconds: 4, ratio: '9:16', seed: 0 }
test('LTX inventory recognizes nested paths, modern and legacy combo definitions', async () => {
  const { report, graph } = await inspect(2, async () => defs)
  assert.equal(report.ready, true)
  assert.equal(report.files.length, 4)
  assert.equal(graph[1].inputs.unet_name, 'folder/' + pair[1].inputs.unet_name)
  assert.equal(graph[3].inputs.vae_name, 'folder/' + pair[3].inputs.vae_name)
  await assert.rejects(
    inspect(3, async () => defs),
    /frames/,
  )
})
test('missing nodes and weights prevent all uploads and inference', async () => {
  const requests = []
  const call = async (url) => {
    requests.push(new URL(url).pathname)
    return {}
  }
  const plan = await localVideo({ action: 'inspect', count: 2 }, { call })
  assert.ok(plan.nodes.includes('LoadImage'))
  assert.equal(plan.ready, false)
  assert.ok(plan.files.every((f) => !f.installed))
  await assert.rejects(localVideo({ ...input, images: [image, image] }, { call }), /additional/)
  assert.deepEqual(requests, ['/object_info', '/object_info'])
})
test('LTX fixed graphs bind text, dimensions, duration, seed and only the selected frames', async () => {
  for (let count = 0; count < 3; count++) {
    const owned = new Set()
    let uploads = 0,
      graph
    const call = async (url, options) => {
      switch (new URL(url).pathname) {
        case '/object_info':
          return defs
        case '/upload/image':
          assert.equal(options.body.get('image').type, 'image/png')
          return { name: 'file' + ++uploads + '.png' }
        case '/prompt':
          graph = JSON.parse(options.body).prompt
          return { prompt_id: 'my-id' }
        default:
          throw Error('Unexpected URL')
      }
    }
    const result = await localVideo(
      { ...input, images: Array(count).fill(image), graph: { malicious: {} } },
      { call, owned },
    )
    assert.deepEqual(result, { state: 'submitted', id: 'my-id' })
    assert.ok(owned.has(result.id))
    assert.equal(uploads, count)
    assert.equal(graph.malicious, undefined)
    assert.equal(graph[100].inputs.value, 'Clouds over the hill')
    assert.equal(graph[17].inputs.noise_seed, 0)
    assert.deepEqual(graph[6].inputs, { width: 448, height: 768, length: 97, batch_size: 1 })
    assert.equal(graph[15].inputs.frames_number, 97)
    assert.equal(graph[10]?.inputs.image, count ? 'file1.png' : undefined)
    assert.equal(graph[30]?.inputs.image, count === 2 ? 'file2.png' : undefined)
  }
})
test('invalid settings, oversized frames and mismatched types are rejected before requests', async () => {
  let calls = 0
  const call = async () => {
    calls++
    return defs
  }
  for (const values of [
    { ratio: 'toString' },
    { seed: -1 },
    { seconds: 1 },
    { prompt: ' ' },
    { images: [image, image, image] },
    { images: ['https://example.com'] },
    { images: ['data:image/png;base64,AA=='] },
    { images: ['data:image/png;base64,' + 'A'.repeat(5600000)] },
  ]) {
    await assert.rejects(localVideo({ ...input, ...values }, { call }))
  }
  assert.equal(calls, 0)
})
test('only videos from this runner can be retrieved and history distinguishes failure from pending and success', async () => {
  const owned = new Set(['one'])
  const status = { action: 'status', id: 'one' }
  const result = (entry) =>
    localVideo(status, {
      owned,
      call: async (url) => {
        assert.ok(url.endsWith('/history/one'))
        return { one: entry }
      },
      read: async (f) => f.filename,
    })
  await assert.rejects(localVideo({ ...status, id: 'other' }, { owned }), /Unknown/)
  assert.deepEqual(await result(), { state: 'pending' })
  await assert.rejects(result({ status: { status_str: 'error' } }), /failed/)
  await assert.rejects(
    result({ outputs: { 9: { images: [{ filename: 'test.mp4', type: 'temp' }] } } }),
    /No MP4/,
  )
  assert.deepEqual(await result({ outputs: { 9: { images: [{ filename: 'test.mp4', type: 'output' }] } } }), {
    state: 'completed',
    video: 'test.mp4',
  })
})

test('LTX cancels only this runner’s job and retains tracking if a safe stop is unavailable', async () => {
  const owned = new Set(['mine'])
  const commands = []
  let version = '0.41.0'
  const cancel = (id) =>
    localVideo({ action: 'cancel', id }, {
      owned,
      call: async (url) =>
        url.endsWith('/queue')
          ? { queue_running: [[1, 'mine']] }
          : { system: { comfyui_version: version } },
      post: async (url, data) => commands.push([url, data]),
    })
  await assert.rejects(cancel('theirs'), /Unknown/)
  assert.deepEqual(commands, [])
  await assert.rejects(cancel('mine'), /safely stop/)
  assert(owned.has('mine'))
  assert.deepEqual(commands, [['/queue', { delete: ['mine'] }]])
  version = '0.42.0'
  assert.deepEqual(await cancel('mine'), { state: 'cancelled' })
  assert.deepEqual(commands.at(-1), ['/interrupt', { prompt_id: 'mine' }])
  assert(!owned.has('mine'))
  await assert.rejects(cancel('mine'), /Unknown/)
})

test('cancellation never interrupts another render or an older server without targeted stop', async () => {
  const owned = new Set(['mine'])
  const writes = []
  const post = async (...args) => writes.push(args)
  let version = '0.41.0'
  const call = async (url) => url.endsWith('/queue')
    ? { queue_running: [[1, 'mine']] }
    : { system: { comfyui_version: version } }
  const cancel = (id) => localVideo({ action: 'cancel', id }, { call, post, owned })
  await assert.rejects(cancel('another'), /Unknown/)
  assert.equal(writes.length, 0)
  await assert.rejects(cancel('mine'), /cannot safely/)
  assert.deepEqual(writes, [['/queue', { delete: ['mine'] }]])
  version = '0.42.0'
  assert.deepEqual(await cancel('mine'), { state: 'cancelled' })
  assert.deepEqual(writes.at(-1), ['/interrupt', { prompt_id: 'mine' }])
  await assert.rejects(cancel('mine'), /Unknown/)
})
