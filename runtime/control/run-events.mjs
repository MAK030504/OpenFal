// Shared by the operator view and the OpenTelemetry transport.
export const severity = kind => /failed|interrupted|offline/.test(kind) ? 'error'
  : /cancelled|paused|draining/.test(kind) ? 'warning' : 'info'

export function timeline({ events, jobs }) {
  const requests = new Map(jobs.map(job => [job.id, job]))
  return events.map(({ idx, at, kind, id }) => {
    const job = requests.get(id)
    const worker = job?.worker || (job?.started ? 'local' : id.startsWith('worker/') ? id.slice(7) : '')
    return {
      idx, at, kind, id, level: severity(kind), worker,
      app: job?.name, revision: job?.rev, job: job?.id,
    }
  })
}

export function eventGroups(events) {
  if (!events.length) return []
  const times = events.map(row => row.at)
  const start = Math.min(...times)
  const interval = Math.max(1000, Math.ceil((Math.max(...times) - start + 1) / 12))
  const groups = new Map()
  for (const event of events) {
    const from = start + Math.floor((event.at - start) / interval) * interval
    if (!groups.has(from)) groups.set(from, { from, to: from + interval, total: 0, errors: 0 })
    const group = groups.get(from)
    group.total++
    if (event.level === 'error') group.errors++
  }
  return [...groups.values()].sort((a, b) => a.from - b.from)
}

export function shellCommand(id) {
  if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id))
    throw Error('Copy the runner ID from fal runners list.')
  return 'fal runners shell ' + id
}

// Report only the sampled execution window. A worker can run one task at a time.
// Exclude abandoned requests whose end time was never observed.
export function workerTimes(name, jobs, now = Date.now()) {
  const entries = jobs.filter(job => (job.worker || 'local') === name && Number.isFinite(job.started)
    && (job.status === 'running' || Number.isFinite(job.finished)))
  if (!entries.length) return
  const times = entries.map(job => [job.started, job.finished ?? now]).sort((a, b) => a[0] - b[0])
  const start = times[0][0]
  let until = start
  let busy = 0
  for (const [from, to] of times) {
    busy += Math.max(0, Math.min(now, to) - Math.max(until, from))
    until = Math.max(until, to)
  }
  return { count: entries.length, busy, start, percent: start < now ? 100 * busy / (now - start) : null }
}
