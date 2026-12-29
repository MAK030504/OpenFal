import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, readGraph, template, mediaTemplates } from '../web/src/workflows/graph.js'
import { schedule, execute } from '../web/src/workflows/execute.js'

test('typed video and image graphs reject malformed ports and invalid duration', () => {
  for (const key of Object.keys(mediaTemplates))
    assert.equal(
      plan(readGraph(template(key))).length,
      key === 'film' ? 13 : ['postcard', 'pair'].includes(key) ? 7 : 5,
    )
  const g = template('ltx')
  g.edges.push([1, 4, 3])
  assert.throws(() => plan(readGraph(g)), /Incompatible/)
  g.edges.pop()
  g.edges[2] = [2, 4, 3]
  assert.throws(() => plan(readGraph(g)), /first image/)
  g.edges.push([2, 4, 2])
  assert.deepEqual(plan(readGraph(g)).find((s) => s.node.id === 4).frames, [2, 2])
  g.edges.push([2, 4, 2])
  assert.throws(() => plan(readGraph(g)), /exactly one/)
  g.nodes[3].seconds = 2
  assert.throws(() => readGraph(g), /video settings/)
})
const step = (run) => ({ contract: 1, version: '1', run })
const modules = {
  prompt: step(({ node }) => node.prompt),
  browser: step(({ node }) => 'data:image/png;base64,' + node.seed),
  clip: step(({ input, frames }) => new Blob([input, ...frames], { type: 'video/mp4' })),
  videoOutput: step(({ input }) => input),
}
test('frame changes invalidate the clip and video sink without rerunning the separate script', async () => {
  const graph = readGraph(template('clip')),
    cache = new Map()
  await execute(schedule(graph, cache), cache, modules)
  graph.nodes[1].seed = 99
  const steps = schedule(graph, cache, true)
  assert.deepEqual(
    steps.filter((s) => s.reuse).map((s) => s.node.id),
    [1, 3],
  )
  const run = await execute(steps, cache, modules)
  assert.equal(await run.results[0].video.text(), graph.nodes[2].prompt + 'data:image/png;base64,99')
  assert.ok(schedule(graph, cache, true).every((s) => s.reuse))
})
test('unavailable image input skips paid editing and the dependent output', async () => {
  const graph = readGraph(template('remix')),
    cache = new Map()
  let submitted = false
  const { results, errors } = await execute(schedule(graph, cache), cache, {
    ...modules,
    browser: step(() => {
      throw Error('No image')
    }),
    falEdit: step(() => {
      submitted = true
    }),
  })
  assert.equal(submitted, false)
  assert.equal(results.length, 0)
  assert.deepEqual(
    errors.map((e) => e.error),
    ['No image'],
  )
  assert.equal(cache.has(4), false)
})

test('narration and soundtrack replacement enforce audio types and invalidate downstream renders', async () => {
  const story = template('story')
  const withoutVoice = { ...story, edges: story.edges.filter(([source]) => source !== 3) }
  assert.throws(() => plan(readGraph(withoutVoice)), /speech recording|unused/)
  withoutVoice.edges.push([2, 4, 2])
  assert.throws(() => plan(readGraph(withoutVoice)), /Incompatible/)
  story.nodes.push({ id: 6, type: 'dub', x: 420, y: 125, format: 'webm' })
  story.edges = story.edges.filter(([source]) => source !== 4)
  story.edges.push([4, 6], [3, 6, 2], [6, 5])
  const graph = readGraph(story)
  const cache = new Map()
  const stages = {
    ...modules,
    sprite: modules.browser,
    speech: step(() => new Blob([new Uint8Array(512)], { type: 'audio/wav' })),
    narrate: modules.clip,
    dub: step(({ input, frames: [audio] }) => new Blob([input, audio], { type: 'video/webm' })),
  }
  const { results, errors } = await execute(schedule(graph, cache), cache, stages)
  assert.deepEqual(errors, [])
  assert.equal(results[0].video.type, 'video/webm')
  graph.nodes[2].model = 'Bella'
  assert.deepEqual(
    schedule(graph, cache, true)
      .filter((s) => s.reuse)
      .map((s) => s.node.id),
    [1, 2],
  )
  story.edges.push([2, 6, 3])
  assert.throws(() => plan(readGraph(story)), /Incompatible/)
})
