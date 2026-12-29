// A provider owns a submitted job until it reports a terminal state. Keep the
// accepted ID through connection failures, page reloads and result downloads.
import { submissionKey } from '../history/submissions.js'

export async function jobTracker(provider, endpoint, input, { request, track = async () => {} }) {
  const key = await submissionKey(provider, endpoint, input)
  if (request && request.key !== key)
    throw Error('These inputs have changed. Check the previous job in Queue, then use Run workflow for a fresh run.')
  return {
    resume: request?.id,
    async accepted(id) {
      if (!id) throw Error('Missing request ID. Check Queue before trying again.')
      await track({ key, id })
      return id
    },
    clear: () => track(),
  }
}

export function resumeOperations(operations, job) {
  return {
    async submit(endpoint, input) {
      return job.resume || job.accepted(await operations.submit(endpoint, input))
    },
    async status(endpoint, id) {
      const state = await operations.status(endpoint, id)
      if (!state.pending && !state.complete) await job.clear()
      return state
    },
    result: (...args) => operations.result(...args),
    cancel: (...args) => operations.cancel(...args),
  }
}

export function resumeVideo(runner, job) {
  return async (body) => {
    const result = await runner.localVideo(body)
    if (body.action === 'submit') await job.accepted(result.id)
    if (result.state === 'cancelled' ||
      (body.action === 'status' && result.state && !['pending', 'completed'].includes(result.state)))
      await job.clear()
    return result
  }
}
