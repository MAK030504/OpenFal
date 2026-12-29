// Jobs use OpenFal's paired @fal-ai/client queue. Only the local runner receives credentials.
import { falOperations } from '../models/fal.js'

export async function attachment(blob, signal) {
  if (!blob?.size || blob.size > 10 * 1024 * 1024) throw Error('Choose a file up to 10 MiB.')
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    const cancel = () => reader.abort()
    signal.addEventListener('abort', cancel, { once: true })
    reader.onloadend = () => signal.removeEventListener('abort', cancel)
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(Error('Could not read your file. Choose it again.'))
    reader.onabort = () => reject(signal.reason)
    reader.readAsDataURL(blob)
  })
}

export async function mediaRequest(runner, { endpoint, input, signal, status, approve = confirm }) {
  const queue = falOperations(runner)
  signal.throwIfAborted()
  if (!queue.ready(endpoint)) {
    runner.open(true)
    return
  }
  if (!approve('Send this input to ' + endpoint + ' using your paid key? Your provider may charge you.')) return
  status('Sending to the provider…')
  const id = await queue.submit(endpoint, input)
  const stop = async () => {
    try {
      const result = await queue.cancel(endpoint, id)
      status((result?.status || 'Cancellation requested') + ' · Check Queue for ' + id)
    } catch {
      status('Cancellation could not be confirmed. Check Queue for ' + id + ' before submitting again.')
    }
  }
  if (signal.aborted) {
    await stop()
    signal.throwIfAborted()
  }
  signal.addEventListener('abort', stop, { once: true })
  try {
    for (;;) {
      const state = await queue.status(endpoint, id)
      signal.throwIfAborted()
      if (state.complete) {
        status('Retrieving result · ' + id)
        const result = await queue.result(endpoint, id)
        signal.throwIfAborted()
        if (!result) throw Error('The provider returned an empty result.')
        return result
      }
      if (!state.pending) throw Error('The provider returned ' + state.label + '.')
      const position = state.data.queue_position
      status((state.label === 'IN_QUEUE' ? 'Waiting' + (Number.isInteger(position) ? ' · Queue position ' + position : '') : 'Processing') + ' · ' + id)
      await new Promise((ok) => setTimeout(ok, 1800))
      signal.throwIfAborted()
    }
  } catch (error) {
    signal.throwIfAborted()
    throw Error(error.message + ' Check Queue for ' + id + ' before submitting again.')
  } finally {
    signal.removeEventListener('abort', stop)
  }
}
