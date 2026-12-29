import assert from 'node:assert/strict'
import test from 'node:test'
import { projectFrom, newChat, buildPlan, refinement, snapshot } from '../web/src/console/agent-project.js'

test('old projects keep original local images and new prompts are scoped to the selected chat', () => {
  const project = projectFrom({ name: 'Spring', turns: [{ prompt: 'A leaf', image: 'image' }] })
  const chat = project.chats[0]
  assert.equal(chat.turns[0].image, 'image')
  chat.draft = 'A meadow'
  project.memory = 'Use watercolors'
  assert.deepEqual(refinement(project, chat).map((m) => m.role), ['user', 'assistant', 'user'])
  const next = newChat()
  project.chats.push(next)
  next.draft = 'A tree'
  assert(!JSON.stringify(refinement(project, next)).includes('A leaf'))
  project.active = next.id
  assert.equal(projectFrom(structuredClone(project)).active, next.id)
})

test('a local plan saves the exact reference, prompt, strength, shape, model and seed for review and retry', () => {
  const chat = newChat()
  chat.draft = 'The forest'
  chat.reference = 'input'
  assert.throws(() => buildPlan(chat), /local image model/)
  Object.assign(chat, { engine: 'comfyui', strength: 0.2, ratio: '2:3' })
  const plan = buildPlan(chat, 'model')
  assert.equal(plan.width, 512)
  assert.equal(plan.height, 768)
  assert.equal(plan.image, 'input')
  assert.equal(plan.strength, 0.2)
  assert.equal(plan.model, 'model')
  const turn = snapshot(chat, plan)
  assert.equal(chat.plan, undefined)
  assert.equal(turn.state, 'running')
  assert.deepEqual(structuredClone(chat).turns[0].body, plan)
})
