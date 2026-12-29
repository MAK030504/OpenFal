import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { imageSize } from 'image-size'
import { runner } from '../server.mjs'
import { modules } from '../modules.mjs'
import { template } from '../../web/src/workflows/graph.js'
import { serverNodes, workflowService } from '../control/workflow-api.mjs'
import { workflowContract, bindRelease } from '../../web/src/workflows/release.js'

async function serve(options) {
  const app = runner('session', options)
  await new Promise((r) => app.listen(0, '127.0.0.1', r))
  return {
    close: () => new Promise((r) => app.close(r)),
    async call(path = '', body, token = 'session') {
      const response = await fetch('http://127.0.0.1:' + app.address().port + '/workflows' + path, {
        method: body ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: body ? JSON.stringify(body) : undefined,
      })
      return { status: response.status, ...(await response.json()) }
    },
  }
}
test('publish a graph, invoke both size branches, retain revisions across restarts and revoke only one', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'openfal-versions-'))
  const options = { env: { OPENFAL_DB: join(folder, 'flows.sqlite') } }
  let app = await serve(options)
  t.after(async () => {
    await app.close()
    await rm(folder, { recursive: true, force: true })
  })
  const graph = template('variants')
  const publish = { action: 'publish', name: 'lake', graph }
  assert.equal((await app.call('', publish, 'wrong')).status, 401)
  const first = await app.call('', publish)
  assert.equal(first.status, 201)
  assert.equal(first.revision, 1)
  assert.equal(first.pins.browser.version, '1.0.0')
  assert.equal(first.example.input.prompt_1, graph.nodes[0].prompt)
  graph.nodes[1].seed = 501
  assert.equal((await app.call('', publish)).revision, 2)
  await app.close()
  app = await serve(options)
  assert.equal((await app.call()).releases.length, 2)
  const original = await app.call('/lake/1')
  assert.equal(original.graph.nodes[1].seed, 18)
  assert.equal((await app.call('/lake/1', { input: { prompt_1: ' ' } })).status, 400)
  assert.equal(
    (await app.call('/lake/1', { input: { ...first.example.input, extra: 'unbound' } })).status,
    400,
  )
  const result = await app.call('/lake/1', { input: { prompt_1: 'A red forest at dawn' } })
  assert.deepEqual(result.errors, [])
  assert.equal(result.events.filter((e) => e.state === 'Done').length, 6)
  for (const [key, expected] of [
    ['output_5', [1024, 1024]],
    ['output_6', [576, 1024]],
  ]) {
    const { width, height } = imageSize(Buffer.from(result.output[key].split(',')[1], 'base64'))
    assert.deepEqual([width, height], expected)
  }
  await app.call('', { action: 'revoke', name: 'lake', revision: 1 })
  assert.equal((await app.call('/lake/1', first.example)).status, 400)
  assert.equal((await app.call('/lake/2')).revision, 2)
  assert.equal((await app.call('', publish)).revision, 3)
})
test('a remote and local edit require the exact approved steps and an installed model', async (t) => {
  const calls = []
  const png =
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const app = await serve({
    env: {},
    configured: () => ['replicate'],
    inventory: async () => ({ comfy: true, models: ['Z-Image Turbo'] }),
    generate: async (body) => {
      calls.push(body)
      return png
    },
  })
  t.after(() => app.close())
  const graph = template('localEdit')
  graph.nodes[1].type = 'replicate'
  graph.nodes[3].model = 'Z-Image Turbo'
  graph.nodes[3].size = 'square'
  const published = await app.call('', { action: 'publish', name: 'edit', graph })
  const { input } = published.example
  assert.deepEqual(published.approvals, [{ step: 2, provider: 'replicate', endpoint: 'replicate' }])
  assert.equal((await app.call('/edit/1', { input })).status, 400)
  assert.equal(
    (
      await app.call('/edit/1', {
        input,
        approve: [{ step: 2, provider: 'fal', endpoint: 'fal-ai/flux/schnell' }],
      })
    ).status,
    400,
  )
  assert.equal(calls.length, 0)
  const run = await app.call('/edit/1', { input, approve: published.approvals })
  assert.deepEqual(run.errors, [])
  assert.equal(run.output.output_5, png)
  assert.equal(calls.length, 2)
  assert.equal(calls[0].provider, 'replicate')
  assert.equal(calls[1].image, png)
  assert.equal(calls[1].width, 768)
  assert.equal(calls[1].quality, 'full')
})
test('adapter pin drift, invalid cycles, unused files and unknown endpoints fail before invoking modules', () => {
  const registry = serverNodes({}, modules)
  const service = workflowService(':memory:', registry, () => [])
  try {
    const invalid = template('movie')
    assert.throws(() => service.publish({ name: 'invalid', graph: invalid }), /unavailable/)
    const remote = template('fal')
    remote.nodes[1].model = 'other/untrusted'
    assert.throws(() => service.publish({ name: 'unsupported', graph: remote }), /supported/)
    const graph = template('browser')
    const release = workflowContract(graph, registry)
    const replacement = { ...registry, browser: { ...registry.browser, version: '2.0.0' } }
    assert.throws(() => bindRelease(release, replacement, { prompt_1: 'Sky' }), /different modules/)
    graph.edges.push([1, 3])
    assert.throws(() => service.publish({ name: 'broken', graph }), /Incompatible/)
  } finally {
    service.close()
  }
})
test('reject an unconfigured provider and a declined edit before any remote call', async (t) => {
  let calls = 0
  const app = await serve({
    env: {},
    inference: async () => {
      calls++
      throw Error('Unexpected request')
    },
  })
  t.after(() => app.close())
  const release = await app.call('', { action: 'publish', name: 'hosted', graph: template('remix') })
  assert.equal(release.status, 201)
  assert.match((await app.call('/hosted/1', release.example)).error, /approve/)
  assert.match(
    (await app.call('/hosted/1', { ...release.example, approve: release.approvals })).error,
    /Configure/,
  )
  assert.equal(calls, 0)
})

test('disconnecting an API run prevents the next paid step and never logs an unsubmitted result', async () => {
  const controller = new AbortController()
  const calls = []
  const registry = serverNodes(
    {
      generate: async (body) => {
        calls.push(body)
        controller.abort()
        return 'data:image/png;base64,YQ=='
      },
    },
    modules,
  )
  const api = workflowService(':memory:', registry, () => ['replicate', 'imagineart'])
  try {
    const graph = template('replicate')
    graph.nodes.push({ id: 4, type: 'imagineart', x: 230, y: 400 }, { id: 5, type: 'output', x: 540, y: 400 })
    graph.edges.push([1, 4], [4, 5])
    const release = api.publish({ name: 'double', graph })
    await assert.rejects(
      api.run(
        { name: 'double', revision: 1 },
        { ...release.example, approve: release.approvals },
        controller.signal,
      ),
      /stopped/,
    )
    assert.deepEqual(
      calls.map((c) => c.provider),
      ['replicate'],
    )
  } finally {
    api.close()
  }
})
