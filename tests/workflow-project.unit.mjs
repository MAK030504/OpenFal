import test from 'node:test'
import assert from 'node:assert/strict'
import { strFromU8, unzipSync, zipSync } from 'fflate'
import { projectZip, readProject } from '../web/src/workflows/archive.js'
import { kinds, plan, readGraph, template, nativeSize, mediaTemplates } from '../web/src/workflows/graph.js'
import { schedule, execute } from '../web/src/workflows/execute.js'

const png = 'data:image/png;base64,QUJD'
const make = async () => {
  const graph = template('photo')
  graph.nodes[0].model = 'device-only'
  const zip = await projectZip(graph, async (id) => (id === 'device-only' ? { data: png } : null), [
    { node: graph.nodes[3], image: png },
  ])
  return new Uint8Array(await zip.arrayBuffer())
}
test('ZIP remaps a reference to a new id, never copies device ids, and preserves original output bytes', async () => {
  const bytes = await make()
  const files = unzipSync(bytes)
  assert.deepEqual(Object.keys(files).sort(), ['inputs/1.png', 'outputs/4.png', 'project.json'])
  assert.equal(strFromU8(files['outputs/4.png']), 'ABC')
  assert.ok(!strFromU8(files['project.json']).includes('device-only'))
  const { graph, images } = await readProject(bytes, async (f) => f.text())
  assert.equal(images.length, 1)
  assert.equal(images[0].data, 'ABC')
  assert.equal(images[0].id, graph.nodes[0].model)
  assert.notEqual(graph.nodes[0].model, 'device-only')
  assert.equal(plan(graph).length, 4)
})
test('reject wrong paths, duplicate or missing references, changed images, compressed payloads and unknown formats', async () => {
  const files = unzipSync(await make())
  const decode = () => assert.fail('Do not decode unverified input')
  for (const bad of ['../private.png', 'inputs/2.png', 'old.json', 'outputs/3.svg']) {
    await assert.rejects(
      readProject(zipSync({ ...files, [bad]: new Uint8Array(20) }, { level: 0 }), decode),
      /ZIP/,
    )
  }
  await assert.rejects(readProject(zipSync(files), decode), /ZIP/)
  files['inputs/1.png'][0] = 1
  await assert.rejects(readProject(zipSync(files, { level: 0 }), decode), /changed/)
  delete files['inputs/1.png']
  await assert.rejects(readProject(zipSync(files, { level: 0 }), decode), /ZIP/)
  await assert.rejects(
    projectZip(template('photo'), () => null),
    /available/,
  )
})
test('native sizes apply only to local image generation and persist across reloads', () => {
  const graph = template('film')
  const node = readGraph(graph).nodes[1]
  assert.deepEqual(nativeSize(node), { quality: 'full', width: 768, height: 768 })
  assert.deepEqual(nativeSize({ ...node, type: 'replicate' }), {})
  assert.deepEqual(nativeSize({ ...node, type: 'localEdit', size: 'tall' }), {
    quality: 'full',
    width: 576,
    height: 1024,
  })
  graph.nodes[1].size = 'unknown'
  assert.throws(() => readGraph(graph), /Invalid/)
})
const adapters = Object.fromEntries(
  Object.entries(kinds).map(([type, kind]) => [
    type,
    {
      contract: 1,
      version: '1.0.0',
      run: ({ input }) => {
        if (!kind.out) return input
        if (kind.out === 'audio') return new Blob([new Uint8Array(256)], { type: 'audio/wav' })
        if (kind.out === 'video') return new Blob(['frames'], { type: 'video/mp4' })
        if (kind.out === 'image') return png
        return 'Text'
      },
    },
  ]),
)
test('every starter round trips through the typed planner, yielding a valid output type with isolated adapters', async () => {
  for (const name of [
    'browser',
    'comfyui',
    'variants',
    'photo',
    'fal',
    'replicate',
    'imagineart',
    'deployment',
    ...Object.keys(mediaTemplates),
  ]) {
    const graph = readGraph(template(name))
    const cache = new Map()
    const copy = readGraph(JSON.parse(JSON.stringify(graph)))
    assert.deepEqual(copy, graph, name)
    const run = await execute(schedule(copy, cache), cache, adapters)
    assert.deepEqual(run.errors, [], name)
    assert.equal(run.results.length, graph.nodes.filter((n) => !kinds[n.type].out).length, name)
  }
})
test('film keeps image and audio after video fails, retries motion alone, voice and size affect only their own paths', async () => {
  const graph = readGraph(template('film')),
    cache = new Map()
  const fail = {
    ...adapters,
    wan: {
      ...adapters.wan,
      run() {
        throw Error('Video stopped')
      },
    },
  }
  const run = await execute(schedule(graph, cache), cache, fail)
  assert.equal(run.errors[0].node.type, 'wan')
  assert.deepEqual(
    run.results.map((r) => r.node.type),
    ['output', 'audioOutput'],
  )
  const needed = () =>
    schedule(graph, cache, true)
      .filter((s) => !s.reuse)
      .map((s) => s.node.type)
  assert.deepEqual(needed(), ['wan', 'dub', 'videoOutput'])
  const retry = await execute(schedule(graph, cache, true), cache, adapters)
  assert.equal(retry.results.length, 3)
  const archive = unzipSync(
    new Uint8Array(await (await projectZip(graph, () => null, retry.results)).arrayBuffer()),
  )
  assert.deepEqual(Object.keys(archive).sort(), [
    'outputs/11.wav',
    'outputs/13.mp4',
    'outputs/5.png',
    'project.json',
  ])
  graph.nodes[9].model = 'Emma'
  assert.deepEqual(needed(), ['speech', 'audioOutput', 'dub', 'videoOutput'])
  graph.nodes[9].model = 'Heart'
  graph.nodes[1].size = 'wide'
  assert.deepEqual(needed(), ['comfyui', 'filter', 'upscale', 'output', 'crop', 'wan', 'dub', 'videoOutput'])
})
