import { createParser } from 'eventsource-parser'

export async function readEvents(response, receive) {
  if (!response.ok) throw Error((await response.json()).error || 'Check your workflow and key.')
  let output, total = 0
  const parser = createParser({
    maxBufferSize: 8 * 1024 * 1024,
    onError(e) {
      if (e.type === 'max-buffer-size-exceeded') throw Error('Step too large. Check the provider’s results.')
    },
    onEvent({ data }) {
      if (data === '[DONE]') return
      total += data.length
      if (total > 32 * 1024 * 1024) throw Error('Large result. Open the original in provider history.')
      const event = JSON.parse(data)
      receive(event)
      if (event.type === 'error') throw Error(event.message || 'Step failed. Check your request history.')
      if (event.type === 'output') output = event.output
    },
  })
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    parser.feed(chunk)
    if (output !== undefined) return { data: output }
  }
  throw Error('The stream ended without a final result. Check provider history before retrying.')
}

export function describe(event) {
  const step = event.node_id ? event.node_id + ' · ' : ''
  switch (event.type) {
    case 'submit': return step + event.app_id + ' · Submitted ' + event.request_id
    case 'completion': return step + 'Step complete'
    case 'warning': return step + event.message
    case 'error': return step + (event.error?.status || 'Failed') + ' · ' + event.message
    case 'recovery': return step + event.reason + ' · ' + event.failed_app + ' → ' + event.app + ' · ' + event.outcome
    case 'output': return 'Final result'
    default: return step + 'Provider update'
  }
}

// A recovery replaces the failed request. Other submitted branches can keep
// running after one fails, so retain those IDs until completion or final output.
export function runningSteps(events) {
  const active = new Map()
  for (const update of events) {
    if (update.type === 'output') active.clear()
    if (update.type === 'submit' && update.request_id && update.app_id)
      active.set(update.node_id, update)
    if (['recovery', 'completion', 'error'].includes(update.type)) active.delete(update.node_id)
  }
  return [...active.values()]
}
