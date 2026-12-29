import test from 'node:test'
import assert from 'node:assert/strict'
import { execute, schedule } from '../web/src/workflows/execute.js'
import { readGraph, template } from '../web/src/workflows/graph.js'
import { mediaNodes } from '../web/src/workflows/media-nodes.js'
import { jobTracker, resumeOperations } from '../web/src/workflows/jobs.js'
const moduleFor = (run) => ({ contract: 1, version: '1', run })
const base = {
  prompt: moduleFor(({ node }) => node.prompt),
  browser: moduleFor(() => 'data:image/png;base64,AAAA'),
}

for (const model of ['ltx', 'wan']) {
  test(model + ' restores accepted job and cached inputs after a polling interruption', async () => {
    const calls = []
    let offline = true
    const runner = {
      async localVideo(body) {
        calls.push(body.action)
        if (body.action === 'inspect') return { ready: true }
        if (body.action === 'submit') return { id: 'accepted' }
        assert.equal(body.id, 'accepted')
        if (offline) throw Error('offline')
        return { state: 'completed', video: 'data:video/mp4;base64,AAAA' }
      },
    }
    const graph = readGraph(template('ltx'))
    graph.nodes.find((n) => n.type === 'ltx').type = model
    const modules = { ...base, ...mediaNodes({ moduleFor, runner }) }
    const cache = new Map(), requests = new Map(), writes = []
    const first = await execute(schedule(graph, cache), cache, modules, {
      requests,
      checkpoint(id) { writes.push([id, requests.get(id)?.id]) },
    })
    assert.equal(first.errors[0].error, 'offline')
    assert.deepEqual(writes.at(-1), [4, 'accepted'])
    const previous = structuredClone(cache)
    const pending = structuredClone(requests)
    offline = false
    const second = await execute(schedule(graph, previous, true), previous, modules, { requests: pending })
    assert.deepEqual(second.errors, [])
    assert.equal(second.results[0].video.type, 'video/mp4')
    assert.equal(pending.size, 0)
    assert.deepEqual(calls, ['inspect', 'submit', 'status', 'status'])
  })
}

test('a changed payload cannot attach or resubmit an existing fal request', async () => {
  let submissions = 0
  const operations = {
    submit() { submissions++; return 'external' },
    status() { return { pending: false, complete: false } },
  }
  const context = { track(request) { context.request = request } }
  const input = { prompt: 'start' }
  const restored = async () => resumeOperations(operations, await jobTracker('fal', 'owner/model', input, context))
  const id = await (await restored()).submit('owner/model', input)
  assert.equal(id, 'external')
  assert.equal(await (await restored()).submit('owner/model', input), id)
  await assert.rejects(jobTracker('fal', 'owner/model', { prompt: 'new' }, context), /changed/)
  assert.equal(submissions, 1)
  await (await restored()).status('owner/model', id)
  assert.equal(context.request, undefined)
})

test('reference images are verified before reuse', async () => {
  const graph = readGraph(template('photo'))
  const cache = new Map(schedule(graph, new Map()).map((s) => [s.node.id, { key: s.key }]))
  assert.ok(schedule(graph, cache, true).every((s) => !s.reuse))
  const id = graph.nodes.find((n) => n.type === 'asset').id
  assert.ok(schedule(graph, cache, true, new Set([id])).every((s) => s.reuse))
})
