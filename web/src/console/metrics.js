import { quoted } from '../models/charges.js'

// Queue times are observed intervals, never inferred from end-to-end latency.
export function waiting(row) {
  if (Number.isFinite(row.waitMs)) return row.waitMs / 1000
  let start, total = 0, measured = false
  for (const { at, state } of row.events || []) {
    if (['queued', 'in_queue'].includes(state)) start ??= at
    else if (start != null && ['running', 'in_progress'].includes(state) && at >= start) {
      total += at - start
      measured = true
      start = undefined
    }
  }
  return measured ? total / 1000 : null
}

export const metrics = {
  requests: ['Requests', () => 1],
  duration: ['Mean completion time (s)', r => r.state === 'completed' && r.ended >= r.at ? (r.ended - r.at) / 1000 : null, 'mean'],
  waiting: ['Mean queue wait (s)', waiting, 'mean'],
  failed: ['Failed requests', r => Number(r.state === 'failed')],
  estimate: ['Estimated spend (USD)', r => r.executionMs != null ? r.estimate : r.billable || r.recovered ? quoted(r) : null],
  charge: ['Confirmed charges (USD)', r => r.charge?.total],
}

export function series(rows, metric, group) {
  const [, read, average] = metrics[metric]
  const days = new Set(), groups = new Map()
  let measured = 0
  for (const row of rows) {
    const value = read(row)
    if (!Number.isFinite(value)) continue
    measured++
    const date = new Date(row.at).toISOString().slice(0, 10)
    days.add(date)
    const name = row[group]
    if (!groups.has(name)) groups.set(name, new Map())
    const points = groups.get(name)
    if (!points.has(date)) points.set(date, { count: 0, total: 0 })
    const point = points.get(date)
    point.count++
    point.total += value
  }
  const labels = [...days].sort()
  const datasets = Array.from(groups, ([label, points]) => ({
    label,
    data: labels.map(day => {
      const point = points.get(day)
      return point ? point.total / (average ? point.count : 1) : null
    }),
  }))
  return { labels, datasets, measured, stacked: !average }
}
