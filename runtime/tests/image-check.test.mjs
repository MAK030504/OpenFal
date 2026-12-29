import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generate, graph } from '../providers.mjs'
import { comfyOrigin } from '../transport.mjs'
import { zImage } from '../workflows/z-image.mjs'
import { checkImageGraph, checkpointName } from '../workflows/image-check.mjs'

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
const edit = { prompt: 'A red kite', image: png, mask: png, provider: 'comfyui', model: 'local/file.safetensors' }
const definition = name => ({
  [name]: {
    api_node: false,
    python_module: name === 'ImageToMask' ? 'comfy_extras.nodes_mask' : 'nodes',
    input: { required: {
      ckpt_name: [[edit.model]], unet_name: ['COMBO', { options: [zImage.files[0].name] }],
      clip_name: [[zImage.files[1].name]], vae_name: [[zImage.files[2].name]], type: [['lumina2']],
    } },
  },
})

test('private jobs check the exact local graph then stage and return only loopback files', async t => {
  let images = 0, posts = 0
  const classes = new Set()
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const { origin, pathname } = new URL(url)
    assert.equal(origin, comfyOrigin)
    assert.equal(init.redirect, 'error')
    assert.equal(new Headers(init.headers).has('authorization'), false)
    if (pathname.startsWith('/object_info/')) {
      const name = pathname.slice('/object_info/'.length)
      classes.add(name)
      return Response.json(definition(name))
    }
    if (pathname === '/upload/image') {
      assert.ok(classes.has('ImageCompositeMasked'))
      return Response.json({ name: ++images + '.png' })
    }
    if (pathname === '/prompt') {
      posts++
      const { prompt } = JSON.parse(init.body)
      assert.equal(prompt[8].inputs.image, '1.png')
      assert.equal(prompt[910].inputs.image, '2.png')
      assert.deepEqual(new Set(Object.values(prompt).map(node => node.class_type)), classes)
      assert.equal(prompt.bad, undefined)
      return Response.json({ prompt_id: 'abc' })
    }
    if (pathname === '/history/abc')
      return Response.json({ abc: { outputs: { 7: { images: [{ filename: 'final.png' }] } } } })
    assert.equal(pathname, '/view')
    return new Response(Buffer.from(png.split(',')[1], 'base64'), { headers: { 'content-type': 'image/png' } })
  })
  assert.equal(await generate({ ...edit, graph: { bad: { class_type: 'Other' } } }, 0), png)
  assert.equal(posts, 1)
})

test('unavailable, replaced, cloud and uninstalled selections stop before uploading anything', async t => {
  let replacement
  const uploads = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (init.method === 'POST') uploads.push(url)
    const name = new URL(url).pathname.split('/').pop()
    return Response.json(name === 'ImageToMask' ? { [name]: replacement } : definition(name))
  })
  for (replacement of [null, { api_node: true }, { python_module: 'custom_nodes.some_plugin' }])
    await assert.rejects(generate(edit, 0), /ImageToMask/)
  replacement = definition('ImageToMask').ImageToMask
  await assert.rejects(generate({ ...edit, model: 'other.safetensors' }, 0), /file is missing/)
  assert.deepEqual(uploads, [])
})

test('Z-Image checks each selected file and rejects paths outside the model directory', async () => {
  for (const name of [null, '../model.safetensors', 'bad.pt', 'C:\\bad.safetensors', '/bad.safetensors'])
    assert.equal(checkpointName(name), false)
  const prompt = graph({ ...edit, model: zImage.name }, 'source.png', 'mask.png')
  let missing
  const load = async url => {
    const name = new URL(url).pathname.split('/').pop()
    const info = definition(name)
    if (name === missing) info[name].input.required = {}
    return info
  }
  await checkImageGraph(prompt, load)
  for (missing of ['UNETLoader', 'CLIPLoader', 'VAELoader'])
    await assert.rejects(checkImageGraph(prompt, load), /file is missing/)
})
