// The account response is never saved. Keep only amounts for the exact local
// request, after all pages of /v1/models/billing-events have been read.
const money = (value) => Number.isFinite(value) && value >= 0
const day = 86400000
const same = (row, event) => event?.request_id === row.external && event.endpoint_id === row.endpoint

export function chargesFor(row, events, checkedAt = Date.now()) {
  const matching = events.filter((event) => same(row, event))
  if (!matching.length) return null
  const lines = matching.map(({ cost_total, quantity, output_units, unit, timestamp }) => {
    if (!money(cost_total) || !Number.isFinite(Date.parse(timestamp)))
      throw Error('The provider sent incomplete charge information. Try again later.')
    const amount = quantity ?? output_units
    return {
      at: Date.parse(timestamp), total: cost_total,
      quantity: money(amount) ? amount : null,
      unit: typeof unit === 'string' && unit.length <= 64 ? unit : null,
    }
  })
  return { checkedAt, lines, total: lines.reduce((sum, line) => sum + line.total, 0) }
}

export async function fetchCharges(row, platform, signal, now = Date.now()) {
  if (row.provider !== 'fal' || !row.external || !row.endpoint || !Number.isFinite(row.at))
    throw Error('A saved fal request ID and start time are required.')
  const start = row.recovered ? now - 89 * day : row.at - day
  const end = Math.min(now, start + 89 * day)
  const params = {
    source: 'billed', endpoint_id: row.endpoint, request_id: row.external,
    start: new Date(start).toISOString(), end: new Date(end).toISOString(), limit: 100,
  }
  const events = []
  const seen = new Set()
  for (;;) {
    const response = await platform({ operation: 'getBillingEvents', params: { ...params } }, signal)
    if (!response.ok)
      throw Error(response.status === 403 ? 'Use a key with billing read access.' :
        'Could not check billing. Check your provider connection and try again.')
    const page = await response.json()
    if (!Array.isArray(page.billing_events) || typeof page.has_more !== 'boolean')
      throw Error('The billing response is incomplete.')
    events.push(...page.billing_events)
    if (!page.has_more) return chargesFor(row, events, now)
    if (!page.next_cursor || seen.has(page.next_cursor) || seen.size >= 10)
      throw Error('Some charge details are missing. Check the provider report.')
    seen.add(page.next_cursor)
    params.cursor = page.next_cursor
  }
}

export function outputCount(data) {
  // Count actual primary media returned, never the requested count, thumbnails
  // or billed units (a single picture can consume several megapixels).
  const file = (value) => typeof value?.url === 'string' && /^(https:\/\/|data:)/.test(value.url)
  for (const key of ['images', 'videos', 'audios', 'files']) {
    const list = data?.[key]
    if (Array.isArray(list) && list.length && list.every(file)) return list.length
  }
  if (['image', 'video', 'audio', 'model_mesh', 'file'].some((key) => file(data?.[key]))) return 1
  return null
}

export function quoted(row) {
  if (money(row.quote?.total)) return row.quote.total
  return row.estimate > 0 && money(row.estimate) ? row.estimate : null
}

export function telemetry(rows) {
  const jobs = rows.filter((r) => r.billable || (r.recovered && r.provider === 'fal'))
  const priced = jobs.filter((r) => quoted(r) !== null)
  const charged = jobs.filter((r) => money(r.charge?.total))
  return {
    count: jobs.length, priced: priced.length, charged: charged.length,
    estimated: priced.length ? priced.reduce((n, r) => n + quoted(r), 0) : null,
    total: charged.length ? charged.reduce((n, r) => n + r.charge.total, 0) : null,
  }
}
