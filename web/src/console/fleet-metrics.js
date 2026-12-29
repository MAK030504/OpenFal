import { mean, quantile, sum } from 'simple-statistics'

// Only timing and attribution data cross into the analytics export. In particular,
// don't export prompts, output images, key labels or error messages by default.
export function fleetRows({ jobs, releases }, hourlyRate) {
  const engines = new Map(releases.map((r) => [r.name + '/' + r.rev, r.config.engine]))
  return jobs.map(({ id, name, rev, status, submitted, started, finished, worker }) => {
    const engine = engines.get(name + '/' + rev) || 'unknown'
    const execution = started != null && finished != null ? Math.max(0, finished - started) : null
    return {
      id, at: submitted, started, ended: finished, state: status,
      endpoint: name + ' v' + rev,
      provider: worker || (started == null ? 'Unassigned' : 'Local · ' + engine),
      engine,
      waitMs: started == null ? null : Math.max(0, started - submitted),
      executionMs: execution,
      estimate: execution != null && hourlyRate != null ? execution * hourlyRate / 3600000 : null,
    }
  })
}

export function metrics(rows) {
  const latency = rows.filter((r) => r.state === 'completed' && r.ended != null).map((r) => r.ended - r.at)
  const waits = rows.map((r) => r.waitMs).filter(Number.isFinite)
  const errors = rows.filter((r) => ['failed', 'interrupted', 'unavailable', 'expired'].includes(r.state)).length
  const terminal = errors + latency.length
  return {
    completed: latency.length,
    errors,
    errorRate: terminal ? errors / terminal : null,
    queued: rows.filter((r) => ['queued', 'in_queue'].includes(r.state)).length,
    running: rows.filter((r) => ['running', 'in_progress'].includes(r.state)).length,
    meanMs: latency.length ? mean(latency) : null,
    p50Ms: latency.length ? quantile(latency, 0.5) : null,
    p90Ms: latency.length ? quantile(latency, 0.9) : null,
    waitP90Ms: waits.length ? quantile(waits, 0.9) : null,
    executionMs: sum(rows.map((r) => r.executionMs).filter(Number.isFinite)),
    estimatedUSD: sum(rows.map((r) => r.estimate).filter(Number.isFinite)),
  }
}
