import { prepareFiles } from './control/attachments.mjs'
import { modules } from './modules.mjs'

// Keep the provider key and the SDK's signed requests on the paired machine.
export async function inference(
  { endpoint, action, requestId, input },
  queue,
  adapter = modules['fal-queue'],
  env = process.env,
) {
  if (
    !/^[a-z0-9_-]+(?:\/[a-z0-9_.-]+)+$/i.test(endpoint) ||
    endpoint.split('/').some((x) => x.startsWith('.'))
  )
    throw Error('Invalid endpoint')
  if (!queue) {
    if (!env.FAL_KEY) throw Error('Configure FAL_KEY and restart the runner.')
    queue = await adapter.createQueue(env.FAL_KEY)
  }
  if (action === 'submit') {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw Error('Provide a JSON input object')
    return queue.submit(endpoint, { input: prepareFiles(input) })
  }
  if (!/^[a-z0-9_-]{1,128}$/i.test(requestId || '')) throw Error('Invalid request ID')
  if (action === 'status') return queue.status(endpoint, { requestId })
  if (action === 'result') return queue.result(endpoint, { requestId })
  if (action === 'cancel') {
    await queue.cancel(endpoint, { requestId })
    return { status: 'Cancellation requested' }
  }
  throw Error('Unknown queue action')
}
