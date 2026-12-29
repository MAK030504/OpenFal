import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readGraph, plan, template } from '../web/src/workflows/graph.js'
import { schedule, execute } from '../web/src/workflows/execute.js'
import { parameters, mediaUrl, validPrice, choicesFor } from '../web/src/sandbox/engine.js'

test('typed branches reuse completed work and failed branches are retried independently', async () => {
  const graph = readGraph(template('variants'))
  const cache = new Map(),
    calls = []
  let fail = true
  const modules = Object.fromEntries(
    graph.nodes.map(({ type }) => [
      type,
      {
        version: '1.0.0',
        contract: 1,
        run: ({ node }) => {
          calls.push(node.id)
          if (fail && node.id === 4) throw Error('Fixture failure')
          return type === 'prompt' ? 'sky' : 'data:image/png;base64,YQ=='
        },
      },
    ]),
  )
  const first = await execute(schedule(graph, cache), cache, modules)
  assert.equal(first.results.length, 1)
  assert.equal(first.errors[0].node.id, 4)
  fail = false
  calls.length = 0
  const next = await execute(schedule(graph, cache, true), cache, modules)
  assert.equal(next.results.length, 2)
  assert.deepEqual(calls, [4, 6])
  graph.nodes[1].x = 320
  graph.nodes[2].model = '16:9'
  calls.length = 0
  await execute(schedule(graph, cache, true), cache, modules)
  assert.deepEqual(calls, [3, 5])
  graph.nodes[0].prompt = 'changed'
  await execute(schedule(graph, cache, true), cache, modules, { stopped: () => true })
  assert.equal(cache.size, 0)
})
test('workflow planner rejects incompatible wires, disconnected cycles and invalid transforms', () => {
  const graph = template('variants')
  graph.edges[1] = [1, 3]
  assert.throws(() => plan(readGraph(graph)), /Incompatible/)
  const cycle = template('variants')
  cycle.nodes.push(
    { type: 'filter', id: 7, x: 0, y: 0, model: 'Warm' },
    { type: 'filter', id: 8, x: 0, y: 0, model: 'Cool' },
  )
  cycle.edges.push([7, 8], [8, 7])
  assert.throws(() => plan(readGraph(cycle)), /cycle/)
  cycle.nodes.at(-1).model = 'unsupported'
  assert.throws(() => readGraph(cycle), /preset/)
})
test('multi-image requests, unsupported inputs, hosted media and incomplete estimates', () => {
  const schema = {
    properties: {
      prompt: { type: 'string' },
      image_urls: { type: 'array', items: { type: 'string' }, maxItems: 2 },
      aspect_ratio: { enum: ['16:9', '1:1'] },
      seed: { type: 'integer' },
    },
  }
  const config = { mode: 'image-to-image', images: ['a', 'b'], seed: 9, ratio: '16:9', prompt: 'Test' }
  assert.deepEqual(parameters(schema, config).input, {
    prompt: 'Test',
    seed: 9,
    image_urls: ['a', 'b'],
    aspect_ratio: '16:9',
  })
  assert.throws(() => parameters(schema, { ...config, images: ['a', 'b', 'c'] }), /count/)
  assert.throws(() => parameters({ properties: { prompt: {}, image_url: {} } }, config), /one input/)
  assert.equal(mediaUrl({ video: { url: 'https://example.org/a.mp4' } }), 'https://example.org/a.mp4')
  assert.throws(() => mediaUrl({ image: { url: 'javascript:alert(1)' } }))
  assert.equal(validPrice({ status: 'partial', currency: 'USD', cost_total: '1' }), null)
  assert.equal(validPrice({ status: 'complete', currency: 'USD', cost_total: '.003' }), 0.003)
  assert.deepEqual(
    choicesFor('image-to-image', { models: ['a', 'b'] }, []).map((x) => x.model),
    ['a', 'b'],
  )
})

test('spoken message validates audio ports, skips a failed branch and resumes without repeating synthesis', async () => {
  const graph = readGraph(template('talk'))
  const cache = new Map()
  let spoken = 0,
    leveled = 0
  const node = (run) => ({ version: '1.0.0', contract: 1, run })
  const modules = {
    prompt: node(({ node }) => node.prompt),
    suffix: node(({ node, input }) => input + ', ' + node.prompt),
    speech: node(() => {
      spoken++
      return new Blob([new Uint8Array(100)], { type: 'audio/wav' })
    }),
    level: node(({ input }) => {
      if (!leveled++) throw Error('Check the volume')
      return input
    }),
    audioOutput: node(({ input }) => input),
  }
  const trace = []
  const first = await execute(schedule(graph, cache), cache, modules, {
    report: (n, msg) => trace.push([n.type, msg]),
  })
  assert.equal(first.results.length, 0)
  assert.equal(first.errors[0].error, 'Check the volume')
  assert.deepEqual(trace.at(-1), ['audioOutput', 'Skipped'])
  const next = schedule(graph, cache, true)
  assert.deepEqual(
    next.map((x) => x.reuse),
    [true, true, true, false, false],
  )
  const second = await execute(next, cache, modules)
  assert.equal(spoken, 1)
  assert.equal(leveled, 2)
  assert.equal(second.results[0].audio.type, 'audio/wav')
  graph.edges[3] = [2, 5]
  assert.throws(() => plan(graph), /Incompatible/)
})

test('stopping during inference discards the unfinished output but keeps completed steps', async () => {
  const graph = readGraph(template('sprite'))
  const cache = new Map()
  const controller = new AbortController()
  const node = (run) => ({ version: '1.0.0', contract: 1, run })
  const modules = {
    prompt: node(({ node }) => node.prompt),
    sprite: node(() => {
      controller.abort()
      return 'data:image/png;base64,AA=='
    }),
  }
  const stopped = await execute(schedule(graph, cache), cache, modules, { signal: controller.signal })
  assert.equal(stopped.results.length, 0)
  assert.deepEqual(
    schedule(graph, cache, true).map((x) => x.reuse),
    [true, false, false, false, false],
  )
})

test('an aborted step reports stopped and cannot become a failed billable retry', async () => {
  const controller = new AbortController()
  const reports = []
  const steps = [{ node: { id: 1, type: 'prompt' } }, { node: { id: 2, type: 'browser' }, source: 1 }]
  const modules = {
    prompt: {
      version: '1',
      contract: 1,
      run: async () => {
        controller.abort()
        controller.signal.throwIfAborted()
      },
    },
  }
  const cache = new Map()
  const result = await execute(steps, cache, modules, {
    signal: controller.signal,
    report: (node, state) => reports.push([node.id, state]),
  })
  assert.deepEqual(reports, [
    [1, 'Running'],
    [1, 'Stopped'],
  ])
  assert.deepEqual(result, { results: [], errors: [] })
  assert.equal(cache.size, 0)
})
