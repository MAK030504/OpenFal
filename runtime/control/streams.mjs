import { WebSocketServer } from 'ws'
import { encode, decode } from '@msgpack/msgpack'
import { encodeData, encodeComment } from 'eventsource-encoder'

export function imageResult(job) {
  return {
    images: [{ url: job.image, content_type: job.image.split(';')[0].slice(5) }],
    revision: job.rev,
  }
}
export function snapshot(job, control, logs) {
  const status = {
    queued: 'IN_QUEUE', running: 'IN_PROGRESS', completed: 'COMPLETED',
    cancelled: 'CANCELLED', failed: 'FAILED', interrupted: 'INTERRUPTED',
  }[job.status]
  const state = { request_id: job.id, status }
  if (job.status === 'queued') state.queue_position = control.position(job.id)
  if (job.error) state.error = job.error
  if (job.finished && job.started) state.metrics = { inference_time: (job.finished - job.started) / 1000 }
  if (logs) {
    state.logs = [['queued', job.submitted], ['running', job.started], [job.status, job.finished]]
      .filter(([, at]) => at != null)
      .map(([message, at]) => ({
        timestamp: new Date(at).toISOString(), level: 'INFO', source: 'USER', message,
      }))
  }
  return state
}

// Subscribe before returning control to the queue. A reconnect receives the current
// durable state even if the job finished while the client was disconnected.
function follow(control, job, push, end) {
  const update = (next) => {
    const done = !['queued', 'running'].includes(next.status)
    if (done) stop()
    push(next)
    if (done) end()
  }
  const stop = control.watch(job.id, () => update(control.call({ action: 'result', id: job.id })))
  update(job)
  return stop
}

// Browser clients opt into incremental image bytes. SDK clients receive the
// complete result in the last event so FalStream.done() remains usable.
function sendImage(res, state, job) {
  const chunkSize = 64 * 1024
  let offset = 0
  function write() {
    while (!res.destroyed && offset < job.image.length) {
      const part = job.image.slice(offset, offset + chunkSize)
      offset += part.length
      const data = { request_id: job.id, part, offset, length: job.image.length }
      if (!res.write(encodeData(JSON.stringify(data)))) return res.once('drain', write)
    }
    if (!res.destroyed) res.end(encodeData(JSON.stringify({ ...state, revision: job.rev })))
  }
  write()
}

export function streamJob({ res, control, job, response, logs, inference, chunks }) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' })
  const heartbeat = setInterval(() => {
    if (!res.writableNeedDrain) res.write(encodeComment('waiting'))
  }, 10000)
  heartbeat.unref()
  let sendingImage = false
  const stop = follow(control, job, (next) => {
    const state = { ...response, ...snapshot(next, control, logs) }
    if (inference && next.status === 'completed') {
      if (chunks) {
        sendingImage = true
        return sendImage(res, state, next)
      }
      Object.assign(state, imageResult(next))
    }
    res.write(encodeData(JSON.stringify(state)))
  }, () => {
    if (!sendingImage) res.end()
  })
  res.once('close', () => {
    clearInterval(heartbeat)
    stop()
  })
}

// Browser sockets use a short authentication deadline and a private first
// frame. Never put credentials in the URL, a subprotocol or a diagnostic.
export function attachRealtime(server, control, token, trusted) {
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024, perMessageDeflate: false })
  server.on('upgrade', (req, socket, head) => {
    const route = /^\/local\/([a-z][a-z0-9-]{0,47})\/realtime$/.exec(req.url)
    if (!route || !trusted(req) || sockets.clients.size >= 32) return socket.destroy()
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const deadline = setTimeout(() => ws.terminate(), 5000)
      let authenticated = false, active, stop
      ws.on('error', () => ws.terminate())
      ws.once('close', () => {
        clearTimeout(deadline)
        stop?.()
      })
      ws.on('message', (bytes, binary) => {
        const send = (data) => {
          if (ws.bufferedAmount > 1024 * 1024) return ws.close(1013, 'Read pending frames first.')
          if (ws.readyState === ws.OPEN) ws.send(binary ? encode(data) : JSON.stringify(data))
        }
        try {
          const input = binary ? decode(bytes) : JSON.parse(bytes.toString())
          if (!authenticated) {
            if (!token || input?.token !== token) return ws.close(1008, 'Pair with the runner.')
            authenticated = true
            clearTimeout(deadline)
            return send({ status: 'READY' })
          }
          if (input?.cancel && input.cancel === active)
            return void control.call({ action: 'cancel', id: active })
          if (active) return send({ error: 'Wait for the current request.', request_id: active })
          const { id } = control.call({ action: 'submit', name: route[1], input })
          active = id
          stop = follow(control, control.call({ action: 'result', id }), (job) => {
            const state = snapshot(job, control)
            if (job.status === 'completed') Object.assign(state, imageResult(job))
            send(state)
          }, () => { active = undefined })
        } catch {
          if (!authenticated) return ws.close(1008, 'Pair with the runner.')
          send({ error: 'Check the prompt, queue and endpoint, then try again.' })
        }
      })
    })
  })
  server.once('close', () => {
    for (const client of sockets.clients) client.terminate()
    sockets.close()
  })
}
