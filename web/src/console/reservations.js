import { periodStart } from '../../../runtime/control/period.mjs'

// The form accepts six places. Compare integer millionths so e.g. a $0.10
// and a $0.20 reservation fit exactly into a $0.30 limit.
const micros = amount => Math.round(amount * 1000000)
export const validAmount = amount =>
  amount > 0 && Number.isSafeInteger(micros(amount)) && micros(amount) / 1000000 === amount
export function resetAt(period, now = Date.now()) {
  const reset = new Date(periodStart(period, now))
  if (period === 'Monthly') reset.setUTCMonth(reset.getUTCMonth() + 1)
  else reset.setUTCDate(reset.getUTCDate() + (period === 'Weekly' ? 7 : 1))
  return reset.getTime()
}
export const oldest = now => Math.min(periodStart('Monthly', now), periodStart('Weekly', now))

export function reservation({ id, at, provider, estimate, quote }) {
  const amount = Math.max(estimate || 0, quote?.total || 0)
  return { id, at, provider, amount: Number.isFinite(amount) ? amount : 0 }
}

export function balance(rule, rows, now = Date.now(), next = rule.reserve) {
  const start = periodStart(rule.period, now)
  const reset = resetAt(rule.period, now)
  const used = rows.reduce((sum, row) => row.provider === rule.provider && row.at >= start && row.at < reset
    ? sum + micros(row.amount) : sum, 0)
  const released = rule.released === start
  const acknowledged = rule.acknowledged === start
  const projected = used + micros(next)
  return {
    used: used / 1000000, start, reset, released, acknowledged,
    triggered: used >= micros(rule.limit),
    blocked: !!rule.lock && !released && projected > micros(rule.limit),
    warn: !rule.lock && !acknowledged && projected >= micros(rule.limit),
  }
}

// Run inside the same Dexie write transaction that admits the request.
// Return any warning to the caller so a modal never holds a database lock.
export function checkBudget(policies, ledger, row, confirmed = []) {
  const scoped = policies.filter(p => p.provider === row.provider)
  row.estimate = scoped[0]?.reserve ?? 0
  const entry = reservation(row)
  const warnings = []
  for (const p of scoped) {
    const current = balance(p, ledger, row.at, entry.amount)
    if (current.blocked) throw Error('Local spending lock would be exceeded. Review Spending controls.')
    if (current.warn) warnings.push({ ...p, acknowledged: current.start })
  }
  const key = p => JSON.stringify([p.id, p.limit, p.reserve, p.acknowledged])
  const ask = warnings.filter(p => !confirmed.some(prev => key(prev) === key(p)))
  return { entry, ask, warnings }
}
