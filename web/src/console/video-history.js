import { addEvent } from '../history/lifecycle.js'
import { wanModel } from '../tools/wan.js'

const names = { [wanModel]: 'Wan 2.1', ltx: 'LTX 2.5' }
const terminal = ['completed', 'failed', 'cancelled']
const key = (model, id) => 'video-' + model + '-' + id

function rememberStart(body, at, result, error) {
  const model = body.model || 'ltx'
  const external = result?.id
  const row = {
    id: key(model, external || crypto.randomUUID()),
    at,
    provider: 'comfyui',
    endpoint: names[model],
    localVideo: model,
    external,
    billable: false,
    estimate: 0,
    input: {
      model: names[model],
      prompt: body.prompt,
      ratio: body.ratio,
      seed: body.seed,
      seconds: body.seconds,
      usedReference: !!body.images?.length,
    },
    events: [],
  }
  if (error) row.error = error.message
  addEvent(row, error ? 'failed' : 'queued', error ? Date.now() : at)
  return row
}

function transition(body, result) {
  if (terminal.includes(result?.state)) return result.state
  if (body.action === 'status' && result?.state === 'pending') {
    if (result.phase === 'queued') return 'queued'
    if (result.phase === 'running') return 'running'
  }
}

// Requests can stop a clip after its original tool has closed. Clear the
// matching tab reminder even if the dialog closes before the runner replies.
function forgetCancelledClip({ model, id }) {
  if (!id) return
  try {
    const keys = model === wanModel
      ? ['openfal:wan:pending']
      : ['openfal.ltx.request', ...Object.keys(sessionStorage).filter((name) => name.startsWith('openfal.local-video.'))]
    for (const name of keys)
      if (sessionStorage.getItem(name) === id) sessionStorage.removeItem(name)
  } catch {
    // Storage can be unavailable even though the runner confirmed cancellation.
  }
}

// Keep runner operations independent of log availability. In particular, always
// send cancellation before accessing IndexedDB, even if the original log was deleted.
export function videoRecorder(client, runs, warn) {
  return async (body) => {
    if (!['submit', 'status', 'cancel'].includes(body.action)) return client.localVideo(body)
    const at = Date.now()
    let result, error
    try {
      result = await client.localVideo(body)
    } catch (cause) {
      error = cause
    }
    if (result?.state === 'cancelled') forgetCancelledClip(body)
    try {
      if (body.action === 'submit') {
        await runs.add(rememberStart(body, at, result, error))
      } else {
        const model = body.model || 'ltx'
        // LTX reports terminal execution failures as errors. Connection failures
        // are recoverable and don't mean that the job itself has failed.
        const failed = body.action === 'status' && model === 'ltx' &&
          /^(Video generation failed|No MP4 found)/.test(error?.message)
        const next = failed ? 'failed' : transition(body, result)
        if (next) {
          await runs.where('id').equals(key(model, body.id)).modify((row) => {
            if (terminal.includes(row.state) || row.state === next) return false
            addEvent(row, next)
            if (next === 'failed') row.error = result?.reason || error?.message
          })
        }
      }
    } catch {
      warn('The video request log could not be updated. Keep this tab open and check browser storage.')
    }
    if (error) throw error
    return result
  }
}
