import { runningSteps } from '../web/src/workflows/events.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { platformClient } from '../runtime/control/platform-api.mjs'
import { hostedBody, toHosted, address, withFallback, runInput } from '../web/src/workflows/hosted-document.js'
import { template } from '../web/src/workflows/graph.js'
import fields from '../web/src/models/bundled-fields.json' with { type: 'json' }
const schema = { load: async (id) => fields[id] }
const shared = template('remix')
Object.assign(shared.nodes[1], { type: 'fal', model: 'fal-ai/flux/schnell' })
shared.nodes.push({ id: 6, type: 'output', x: 0, y: 0 })
shared.edges.push([2, 6])

test('one shared model is submitted once in the document and both result fields point to live steps', async () => {
  const { body, inputs } = await toHosted(shared, schema)
  const { nodes, output } = body.contents
  assert.deepEqual(Object.keys(nodes), ['node_2', 'node_4'])
  assert.equal(nodes.node_2.input.prompt, '$input.prompt_1')
  assert.deepEqual(nodes.node_4.depends, ['input', 'node_2'])
  assert.equal(nodes.node_4.input.image_url, '$node_2.images.0.url')
  assert.deepEqual(output, { output_5: '$node_4.images.0.url', output_6: '$node_2.images.0.url' })
  assert.equal(inputs.prompt_1, shared.nodes[0].prompt)
  assert.ok(!JSON.stringify(body).includes(inputs.prompt_1))
  assert.equal(body.is_public, false)
  await assert.rejects(toHosted(template('remix'), schema), /local editor/)
})

test('create, search, and retrieve use the platform contracts and the correct visibility', async () => {
  const calls = []
  const client = platformClient({ key: 'test', transport: async (req) => {
    calls.push(req)
    return Response.json({})
  } })
  const { body } = await toHosted(shared, schema)
  body.is_public = true
  await client({ operation: 'createWorkflow', params: {}, body, confirm: true })
  assert.deepEqual(await calls[0].json(), body)
  await client({ operation: 'listWorkflows', params: { search: 'demo', limit: 20 } })
  await client({ operation: 'getWorkflow', params: address('https://fal.run/workflows/team/project') })
  assert.equal(calls[2].url, 'https://api.fal.ai/v1/workflows/team/project')
  assert.throws(() => address('workflows/team/../../project'))
})

test('one scoped backup preserves settings and invalid dependencies, triggers and cycles are rejected', async () => {
  const { body } = await toHosted(shared, schema)
  const original = body.contents
  const backup = { endpoint: 'fal-ai/flux/dev', on: ['server_error'], input: { prompt: '$input.prompt_1' } }
  const next = withFallback(original, 'node_2', backup)
  assert.deepEqual(next.nodes.node_2.config.fallbacks, [backup])
  assert.equal(original.nodes.node_2.config, undefined)
  assert.throws(() => withFallback(original, 'node_2', { ...backup, on: ['timeout'] }))
  next.nodes.node_2.config.fallbacks.push(backup)
  assert.throws(() => hostedBody({ ...body, contents: next }), /one backup/)
  const cleaned = withFallback(next, 'node_2')
  cleaned.nodes.node_2.depends = ['node_4']
  assert.throws(() => hostedBody({ ...body, contents: cleaned }), /loop/)
  cleaned.nodes.node_2.depends = ['missing']
  assert.throws(() => hostedBody({ ...body, contents: cleaned }), /Missing dependency/)
})

test('asset values stay outside the definition and missing values stop a paid request', async () => {
  const graph = template('remix')
  graph.nodes.splice(0, 2, { id: 2, type: 'asset', model: 'mine', x: 20, y: 30 })
  graph.edges.shift()
  const data = 'data:image/png;base64,AQID'
  const { body, inputs } = await toHosted(graph, schema, async id => id === 'mine' && { data })
  assert.equal(inputs.image_2, data)
  assert.equal(body.contents.nodes.node_4.input.image_url, '$input.image_2')
  assert.ok(!JSON.stringify(body).includes(data))
  assert.equal(runInput(body.contents, inputs).image_2, data)
  assert.throws(() => runInput(body.contents, { ...inputs, image_2: '' }), /image_2/)
  await assert.rejects(toHosted(graph, schema, async () => null), /saved image/)
})

test('references on backups and final outputs cannot point at absent nodes', async () => {
  const { body } = await toHosted(shared, schema)
  const broken = withFallback(body.contents, 'node_2', {
    endpoint: 'fal-ai/flux/dev', input: { prompt: '$missing.result' },
  })
  assert.throws(() => hostedBody({ ...body, contents: broken }), /Missing dependency/)
  body.contents.output.output_5 = '$gone.image.url'
  assert.throws(() => hostedBody(body), /final output/)
})

test('an independent submitted step can still be stopped after a different branch fails', () => {
  const request = (node_id, request_id) => ({ type: 'submit', node_id, request_id, app_id: 'fal-ai/flux/dev' })
  const initial = request('a', 'request-1'), other = request('b', 'request-2'), retry = request('a', 'request-3')
  const events = [initial, other, { type: 'recovery', node_id: 'a' }, retry]
  assert.deepEqual(runningSteps(events), [other, retry])
  events.push({ type: 'error', node_id: 'a' })
  assert.deepEqual(runningSteps(events), [other])
  assert.deepEqual(runningSteps([...events, { type: 'completion', node_id: 'b' }]), [])
  assert.deepEqual(runningSteps([...events, { type: 'output' }]), [])
})
