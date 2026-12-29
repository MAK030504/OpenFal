import test from 'node:test'
import assert from 'node:assert/strict'
import { createFalClient } from '@openfal/agent-sdk'
import { hostedAgent } from '../adapters/hosted-agent.mjs'
import agent from '../adapters/agent.mjs'

function service() {
  const requests = []
  const client = createFalClient({
    credentials: () => undefined,
    retry: { maxRetries: 0 },
    async fetch(url, options) {
      assert(url.startsWith('https://fal.ai/api/agent-v2/sdk/'))
      requests.push({ url, method: options.method, key: options.headers['Idempotency-Key'], body: options.body && JSON.parse(options.body) })
      if (options.method === 'PATCH') return Response.json({ id: 'plan', revision: 4 })
      return Response.json({
        id: 'response', status: 'in_progress',
        output: [
          { id: 'msg', type: 'message', content: [{ type: 'output_text', text: 'Review the draft' }] },
          { id: 'approve', type: 'fal.input_request', kind: 'approval', status: 'pending', accepted_answers: ['approve', 'reject'] },
          { id: 'art', type: 'fal.artifact', kind: 'media', media_type: 'image' },
        ],
        fal: { phase: 'waiting_for_input', conversation_id: 'chat', sequence_number: 2,
          pending_input_ids: ['approve'], final_artifact_ids: ['art'], activities: [{ arguments: 'private' }] },
      })
    },
  })
  return { requests, call: (body) => hostedAgent(body, client) }
}
test('real SDK preserves the same command on reconnect and serializes derived response fields', async () => {
  const { requests, call } = service()
  const cmd = { action: 'send', confirmed: true, text: 'A boat', key: crypto.randomUUID(), chat: 'chat',
    files: [{ type: 'fal.input_artifact', artifact_id: 'wave' }], skills: ['watercolor'] }
  const { data } = await call(cmd)
  await call(cmd)
  assert.deepEqual(requests[0], requests[1])
  assert.equal(requests[0].key, cmd.key)
  assert.equal(requests[0].body.background, true)
  assert.equal(requests[0].body.fal.generation_settings_overrides.reviewBeforeGenerating, true)
  assert.deepEqual(requests[0].body.input[0].content[1], cmd.files[0])
  assert.equal(data.text, 'Review the draft')
  assert.equal(data.pending[0].id, 'approve')
  assert.equal(data.artifacts[0].id, 'art')
  assert(!JSON.stringify(data).includes('private'))
  await call({ action: 'check', id: data.id })
  await call({ action: 'answer', id: data.id, confirmed: true, key: crypto.randomUUID(),
    request: 'approve', answer: { kind: 'approval', decision: 'reject' } })
  await call({ action: 'cancel', id: data.id, confirmed: true, key: crypto.randomUUID() })
  assert.match(requests[2].url, /responses\/response$/)
  assert.equal(requests[2].method, 'GET')
  assert.equal(requests[3].body.input_request_id, 'approve')
  assert.match(requests[4].url, /response\/cancel$/)
})

test('edits and execution address the reviewed plan revision', async () => {
  const { requests, call } = service()
  const cmd = { action: 'editPlan', confirmed: true, key: crypto.randomUUID(), id: 'plan',
    chat: 'chat', revision: 3, steps: [{ id: 'step', label: 'A fox', model_pinned: false, requires_approval: true }] }
  const { data } = await call(cmd)
  await call({ ...cmd, action: 'runPlan', key: crypto.randomUUID(), revision: data.revision })
  assert.equal(requests[0].method, 'PATCH')
  assert.equal(requests[0].body.expected_revision, 3)
  assert.equal(requests[1].body.expected_revision, 4)
  assert.notEqual(requests[0].key, requests[1].key)
})

test('no credential, unconfirmed action, invalid ID and arbitrary web targets never reach the SDK', async () => {
  const { requests, call } = service()
  await assert.rejects(agent.run({ hosted: true }, {}), /Agent permission/)
  const cmd = { action: 'send', chat: 'chat', text: 'A boat', key: crypto.randomUUID() }
  await assert.rejects(call(cmd), /Review/)
  await assert.rejects(call({ ...cmd, confirmed: true, files: [{ type: 'input_image', image_url: 'https://example.org/x' }] }))
  await assert.rejects(call({ action: 'check', id: '../response' }))
  await assert.rejects(call({ action: 'constructor' }))
  assert.deepEqual(requests, [])
})

test('resources use scoped SDK methods, and skill instructions remain plain data', async () => {
  const { requests, call } = service()
  const project = 'test-project'
  const mutate = (action, fields) => call({ project, action, confirmed: true, ...fields })
  await mutate('newChat', { name: 'Draft' })
  await mutate('addMemory', { text: 'Use warm light' })
  await mutate('pinMemory', { id: 'note', pinned: true })
  await call({ action: 'previewDocument', project, id: 'asset' })
  const skill = { name: 'light', description: 'Light guide', text: 'Use the hosted sandbox to arrange images.' }
  await mutate('skill', skill)
  await mutate('skill', { ...skill, id: 'light' })
  await mutate('removeSkill', { id: 'light' })
  assert.match(requests[0].url, /projects\/test-project\/conversations$/)
  assert.deepEqual(requests[0].body, { title: 'Draft' })
  assert.equal(requests[1].body.kind, 'preference')
  assert.deepEqual(requests[2].body, { pinned: true })
  assert.match(requests[3].url, /projects\/test-project\/documents\/asset$/)
  assert.equal(requests[4].body.body, skill.text)
  assert.equal(requests[5].method, 'PATCH')
  assert.equal(requests[6].method, 'DELETE')
  assert.equal(requests[6].url, requests[5].url)
})

test('media references and the sequencer preference use separate, approved SDK calls', async () => {
  const { requests, call } = service()
  const file = { type: 'input_file', file_url: 'https://v3.fal.media/files/movie.mp4', mime_type: 'video/mp4' }
  const cmd = { action: 'send', chat: 'chat', text: 'Cut this clip', key: crypto.randomUUID(), confirmed: true }
  await assert.rejects(call({ ...cmd, files: [{ ...file, file_url: 'https://fal.media.invalid/a' }] }))
  await assert.rejects(call({ action: 'sequenceSetting', enabled: true }), /Review/)
  await call({ ...cmd, files: [file] })
  assert.deepEqual(requests[0].body.input[0].content[1], file)
  await call({ action: 'sequenceSetting' })
  await call({ action: 'sequenceSetting', confirmed: true, enabled: false })
  assert.match(requests[1].url, /agent\/preferences$/)
  assert.match(requests[2].url, /agent\/preferences\/general$/)
  assert.equal(requests[2].method, 'PATCH')
  assert.deepEqual(requests[2].body, { sequencerEnabled: false })
})
