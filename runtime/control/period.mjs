export function periodStart(period, now = Date.now()) {
  const d = new Date(now)
  d.setUTCHours(0, 0, 0, 0)
  if (period === 'Weekly') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  if (period === 'Monthly') d.setUTCDate(1)
  return d.getTime()
}
