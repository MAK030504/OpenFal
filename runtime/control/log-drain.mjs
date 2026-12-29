import PQueue from 'p-queue'
import { severity } from './run-events.mjs'

// OTLP/HTTP JSON adapter for OpenTelemetry Collector. Only local state changes
// enter this path. Never forward a hosted receipt, error body, prompt or token.
export function logDrain({ env = {}, transport = fetch } = {}) {
  if (!env.OPENFAL_LOG_DRAIN) return
  const url = URL.parse(env.OPENFAL_LOG_DRAIN)
  if (!url || url.username || url.password || url.hash ||
    !(url.protocol === 'https:' || url.protocol === 'http:' && url.hostname === '127.0.0.1'))
    return { status: { issue: 'Use an HTTPS collector address without a password, or HTTP on 127.0.0.1.' } }
  const status = { host: url.host, sent: 0, rejected: 0 }
  const queue = new PQueue({ concurrency: 1 })
  const controller = new AbortController()
  return {
    status,
    close() { controller.abort(); queue.clear() },
    push(id, kind) {
      if (queue.size >= 128 || controller.signal.aborted) { status.rejected++; return }
      const level = severity(kind)
      const record = {
        timeUnixNano: String(Date.now()) + '000000',
        severityNumber: { error: 17, warning: 13, info: 9 }[level],
        severityText: level.toUpperCase(), body: { stringValue: kind },
        attributes: [{ key: 'openfal.id', value: { stringValue: id } }],
      }
      const body = JSON.stringify({ resourceLogs: [{
        resource: { attributes: [{ key: 'service.name', value: { stringValue: 'openfal-runner' } }] },
        scopeLogs: [{ logRecords: [record] }],
      }] })
      return queue.add(async () => {
        const response = await transport(url, {
          method: 'POST', redirect: 'error',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
          headers: { 'Content-Type': 'application/json' }, body,
        })
        if (!response.ok) { await response.body?.cancel(); status.rejected++; return }
        const reply = await response.text()
        if (reply && Number(JSON.parse(reply)?.partialSuccess?.rejectedLogRecords) > 0) status.rejected++
        else status.sent++
      }).catch(() => { status.rejected++ })
    },
  }
}
