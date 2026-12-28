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
