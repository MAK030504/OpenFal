import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mediaNodes } from '../web/src/workflows/media-nodes.js'
import { execute } from '../web/src/workflows/execute.js'

for (const state of ['cancelled', 'pending']) {
  test('the local movie step reports the runner stop response ' + state, async () => {
    const calls = [], reports = []
    let stopping = false
    const runner = {
      async localVideo(request) {
        calls.push(request)
        if (request.action === 'inspect') return { ready: true }
        if (request.action === 'submit') {
          stopping = true
          return { id: 'clip-9' }
        }
        return { state }
      },
    }
    const modules = mediaNodes({ moduleFor: (run) => ({ contract: 1, version: '1', run }), runner })
    const node = { id: 4, type: 'ltx', seconds: 4, seed: 8, ratio: '16:9' }
    const result = await execute([{ node, frames: [] }], new Map(), modules, {
      stopped: () => stopping,
      report: (step, status, phase) => reports.push({ status, phase }),
    })
    assert.deepEqual(result, { results: [], errors: [] })
    assert.deepEqual(calls.map((call) => call.action), ['inspect', 'submit', 'cancel'])
    assert.deepEqual(calls.at(-1), { action: 'cancel', id: 'clip-9' })
    assert.equal(reports.at(-1).phase, 'Stopped')
    assert.match(reports.at(-1).status, state === 'cancelled' ? /Cancelled/ : /Could not confirm/)
  })
}
