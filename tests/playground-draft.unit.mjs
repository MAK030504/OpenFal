import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkDraft, sameDraft } from '../web/src/playground/draft.js'

const draft = {
  provider: 'comfyui', prompt: 'A paper house', model: 'Turbo',
  ratio: 'tall', quality: 'full', strength: '0.65', seed: '0', image: 'data:image/png;base64,AA==',
}
const validate = d => checkDraft(d, 'comfyui', false, ['Turbo'])

test('an exported draft restores the local model and exact settings', () => {
  const copy = validate(JSON.parse(JSON.stringify(draft)))
  assert.ok(sameDraft(draft, copy))
  for (let step = 1; step <= 20; step++) validate({ ...draft, strength: String(step / 20) })
  for (const key of Object.keys(draft)) assert.equal(sameDraft(draft, { ...copy, [key]: '' }), false)
  assert.throws(() => validate({ ...draft, strength: '0.19' }))
  assert.throws(() => validate({ ...draft, seed: '2147483648' }))
  assert.throws(() => validate({ ...draft, model: 'another' }), /Reconnect/)
})

test('a reference cannot silently migrate to another provider or restore a paid confirmation', () => {
  const cloud = { ...draft, provider: 'fal', model: '' }
  assert.deepEqual(checkDraft(cloud, 'fal', true, []), cloud)
  assert.throws(() => checkDraft(cloud, 'replicate', true, []), /same model/)
  assert.throws(() => checkDraft(cloud, 'fal', false, []), /Connect/)
  assert.throws(() => validate({ ...draft, image: 'https://example.invalid/photo' }))
  assert.throws(() => validate({ ...draft, confirmed: true }))
  assert.throws(() => validate({ ...draft, token: 'secret' }))
})
