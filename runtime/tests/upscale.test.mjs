import test from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { upscale } from '../control/upscale.mjs'
test('local upscale only sends a fixed graph to ComfyUI and accepts its temporary image', async () => {
  const image = createCanvas(32, 16).toDataURL()
  const calls = []
  const call = async (url, options) => {
    const path = new URL(url).pathname
    calls.push(path)
    if (path === '/upload/image') return { name: 'local.png' }
    if (path === '/prompt') {
      const graph = JSON.parse(options.body).prompt
      assert.equal(graph['2'].inputs.model_name, 'RealESRGAN_x2plus.pth')
      assert.equal(graph['3'].class_type, 'ImageUpscaleWithModel')
      assert.equal(graph['4'].class_type, 'PreviewImage')
      return { prompt_id: 'one' }
    }
    return { one: { outputs: { 4: { images: [{ filename: 'preview.png', type: 'temp' }] } } } }
  }
  const result = await upscale(
    { image },
    {
      call,
      read: async (url) => new URL(url).searchParams.get('filename'),
      sleep: async () => {},
      check: async () => {},
    },
  )
  assert.deepEqual(calls, ['/upload/image', '/prompt', '/history/one'])
  assert.deepEqual(result, { image: 'preview.png', id: 'one' })
})
test('local upscale validates input and checks the weight digest before uploading', async () => {
  const calls = []
  const deps = {
    call: async () => calls.push(1),
    check: async () => {
      throw Error('unverified')
    },
  }
  await assert.rejects(upscale({ image: 'http://example.com' }, deps), /Choose an image/)
  await assert.rejects(upscale({ image: createCanvas(32, 16).toDataURL() }, deps), /verified Real-ESRGAN/)
  assert.equal(calls.length, 0)
})

test('inspecting a missing upscaler never downloads it and install requires an explicit action', async () => {
  let installed = 0
  const deps = {
    check: async () => { throw Object.assign(Error('missing'), { code: 'ENOENT' }) },
    install: async (source) => { assert.equal(source, undefined); installed++; return 'verified' },
  }
  assert.deepEqual(await upscale({ action: 'inspect' }, deps), { ready: false, bytes: 67061725 })
  assert.equal(installed, 0)
  assert.deepEqual(await upscale({ action: 'install' }, deps), { message: 'verified' })
  assert.equal(installed, 1)
})

test('stopping a running upscale targets only its own prompt', async () => {
  const stop = new AbortController()
  const posts = []
  await assert.rejects(upscale({ image: createCanvas(8, 8).toDataURL() }, {
    check: async () => {},
    signal: stop.signal,
    post: async (path, body) => posts.push([path, body]),
    call: async (url) => {
      switch (new URL(url).pathname) {
        case '/upload/image': return { name: 'tiny.png' }
        case '/prompt': stop.abort(); return { prompt_id: 'mine' }
        case '/queue': return { queue_running: [[1, 'mine']] }
        case '/system_stats': return { system: { comfyui_version: '0.42.1' } }
        default: throw Error('Unexpected call')
      }
    },
  }), { name: 'AbortError' })
  assert.deepEqual(posts, [['/queue', { delete: ['mine'] }], ['/interrupt', { prompt_id: 'mine' }]])
})
