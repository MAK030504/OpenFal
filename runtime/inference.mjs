import { falCallback } from './control/webhooks.mjs'
import { prepareFiles } from './control/attachments.mjs'
import { modules } from './modules.mjs'

// A bounded window of the provider's status stream. Ending the read never
// cancels generation. This stays on the owner's authenticated connection.
async function readLog(queue, endpoint, requestId) {
  const stream = await queue.streamStatus(endpoint, { requestId, logs: true })
  const events = []
  const stop = setTimeout(() => stream.abort(), 5000)
  try {
    stream.on('data', (event) => {
      if (event.request_id !== requestId || events.length >= 32) return stream.abort()
      events.push({ status: event.status, queue_position: event.queue_position,
        logs: Array.isArray(event.logs) ? event.logs.slice(-32).map(({ timestamp, level, message }) =>
          ({ timestamp, level, message: String(message).slice(0, 1024) })) : [] })
      if (event.status === 'COMPLETED') stream.abort()
    })
    await stream.done()
    return { events }
  } catch {
    throw Error('Stream unavailable. Check your connection or log permissions.')
  } finally {
    clearTimeout(stop)
    stream.abort()
  }
}

// Keep the provider key and the SDK's signed requests on the paired machine.
export async function inference(
  { endpoint, action, requestId, input, confirmed },
  queue,
  adapter = modules['fal-queue'],
  env = process.env,
  abortSignal,
) {
  if (
    typeof endpoint !== 'string' || endpoint.length > 250 ||
    !/^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(endpoint)
  ) throw Error('Invalid endpoint')
  if (!queue) {
    if (!env.FAL_KEY) throw Error('Configure FAL_KEY and restart the runner.')
    queue = await adapter.createQueue(env.FAL_KEY)
  }
  if (action === 'submit' || action === 'run') {
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw Error('Provide a JSON input object')
    if (action === 'run' && confirmed !== true) throw Error('Confirm provider charges before sending.')
    return queue[action](endpoint, {
      input: prepareFiles(input),
      ...(action === 'submit' && falCallback(env)),
      ...(abortSignal && { abortSignal }),
    })
  }
  if (typeof requestId !== 'string' || !/^[a-z0-9_-]{1,128}$/i.test(requestId))
    throw Error('Invalid request ID')
  if (action === 'stream') return readLog(queue, endpoint, requestId)
  if (action === 'status') return queue.status(endpoint, { requestId })
  if (action === 'result') return queue.result(endpoint, { requestId })
  if (action === 'cancel') {
    const receipt = await queue.cancel(endpoint, { requestId })
    return { status: receipt?.httpStatus === 200 ? 'Cancelled' : 'Cancellation requested' }
  }
  throw Error('Unknown queue action')
}
