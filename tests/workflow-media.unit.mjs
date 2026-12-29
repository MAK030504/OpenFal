import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, readGraph, template, mediaTemplates } from '../web/src/workflows/graph.js'
import { schedule, execute } from '../web/src/workflows/execute.js'

test('typed video and image graphs reject malformed ports and invalid duration', () => {
  for (const key of Object.keys(mediaTemplates))
    assert.equal(plan(readGraph(template(key))).length, key === 'postcard' ? 7 : 5)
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
