// Queue protocol for locally deployed slugs. Only the control plane owns job state.
const pathPattern = /^\/local\/([a-z][a-z0-9-]{0,47})(?:\/requests\/([a-f0-9-]{36})(?:\/(status|cancel))?)?$/
const notFound = { error: 'Unknown endpoint or request.' }
export const httpQueue = {
  contract: 1,
  version: '1.0.0',
  async handle({ method, path, port, read, control, reply, res }) {
    const url = new URL('http://127.0.0.1:' + port + path)
    const match = pathPattern.exec(url.pathname)
    if (!match) return reply(404, notFound)
    const [, name, request, op] = match
    if (!request && method !== 'POST') return reply(405, { error: 'Use POST to submit.' })
    if (request && method !== (op === 'cancel' ? 'PUT' : 'GET'))
      return reply(405, { error: 'Invalid method.' })
    const call = (action, fields) => control.call({ action, ...fields })
    const id = request || call('submit', { name, input: await read() }).id
    let job
    try {
      job = call('result', { id })
    } catch {
      return reply(404, notFound)
    }
    if (job.name !== name) return reply(404, notFound)
    res.setHeader('x-fal-request-id', id)
    const target = url.origin + '/local/' + name + '/requests/' + id
    const response = {
      request_id: id,
      response_url: target,
      status_url: target + '/status',
      cancel_url: target + '/cancel',
    }
    if (op === 'cancel') {
      if (job.status !== 'queued') return reply(409, { error: 'Only waiting jobs can be cancelled.' })
      call('cancel', { id })
      return reply(202, { status: 'CANCELLATION_REQUESTED', request_id: id })
    }
    if (job.status === 'cancelled') return reply(410, { ...response, error: 'Request cancelled.' })
    if (['interrupted', 'failed'].includes(job.status)) return reply(422, { ...response, error: job.error })
    if (!request || op === 'status') {
      response.status = { queued: 'IN_QUEUE', running: 'IN_PROGRESS', completed: 'COMPLETED' }[job.status]
      if (job.status === 'queued') response.queue_position = control.position(id)
      if (job.finished && job.started)
        response.metrics = { inference_time: (job.finished - job.started) / 1000 }
      if (url.searchParams.get('logs') === '1') {
        response.logs = [
          ['queued', job.submitted],
          ['running', job.started],
          ['completed', job.finished],
        ]
          .filter(([, at]) => at != null)
          .map(([message, at]) => ({
            timestamp: new Date(at).toISOString(),
            level: 'INFO',
            source: 'USER',
            message,
          }))
      }
      return reply(200, response)
    }
    if (job.status !== 'completed') return reply(409, { ...response, error: 'Wait for completion.' })
    return reply(200, {
      images: [{ url: job.image, content_type: job.image.split(';')[0].slice(5) }],
      revision: job.rev,
    })
  },
}
