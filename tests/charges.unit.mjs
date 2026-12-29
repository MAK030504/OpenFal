import test from 'node:test'
import assert from 'node:assert/strict'
import { chargesFor, fetchCharges, outputCount, quoted, telemetry } from '../web/src/models/charges.js'
import operations from '../runtime/control/platform-api.json' with { type: 'json' }

const now = Date.parse('2026-12-29T08:15:00Z')
const row = { provider: 'fal', endpoint: 'example/photo', external: 'r1', at: now - 3600, billable: true }
const event = { request_id: row.external, endpoint_id: row.endpoint, timestamp: new Date(now).toISOString(),
  quantity: 2, unit: 'megapixel', cost_total: 0.05, cost_subtotal: 0.1, cost_discount: 0.05 }

test('read the billed source across pages by request ID and model without leaking identity details', async () => {
  const calls = []
  const charge = await fetchCharges(row, async ({ operation, params }) => {
    const contract = operations.find((op) => op.id === operation)
    assert.equal(contract.path, '/models/billing-events')
    assert.equal(contract.method, 'GET')
    for (const key of Object.keys(params)) assert.ok(contract.params.some((p) => p.name === key))
    assert.equal(params.source, 'billed')
    assert.equal(params.request_id, row.external)
    assert.equal(params.endpoint_id, row.endpoint)
    calls.push(params.cursor)
    return Response.json(params.cursor
      ? { billing_events: [{ ...event, unit: null, quantity: null, cost_total: 0 }], has_more: false }
      : { billing_events: [{ ...event, auth_method: 'private' }, { ...event, request_id: 'other' },
        { ...event, endpoint_id: 'ignored' }], has_more: true, next_cursor: 'another' })
  }, undefined, now)
  assert.deepEqual(calls, [undefined, 'another'])
  assert.equal(charge.total, 0.05)
  assert.equal(charge.lines.length, 2)
  assert.equal(charge.lines[0].quantity, 2)
  assert.equal(charge.lines[1].quantity, null)
  assert.equal(charge.checkedAt, now)
  assert.doesNotMatch(JSON.stringify(charge), /private/)
})
test('no charge, zero, partial metrics and malformed or repeated responses are distinct', async () => {
  assert.equal(chargesFor(row, []), null)
  assert.throws(() => chargesFor(row, [{...event, cost_total: null}]))
  await assert.rejects(fetchCharges(row, () => Response.json({billing_events: [event], has_more: true, next_cursor: 'again'})), /missing/)
  await assert.rejects(fetchCharges(row, () => Response.json({}, { status: 403 })), /billing read/)
  assert.equal(quoted({ estimate: 0 }), null)
  assert.equal(quoted({ quote: { total: 0 }, estimate: 5 }), 0)
  assert.equal(telemetry([]).total, null)
  assert.equal(telemetry([row]).total, null)
  assert.deepEqual(telemetry([row, { ...row, quote: { total: 0.1 }, charge: { total: 0 } }]),
    { count: 2, priced: 1, charged: 1, estimated: 0.1, total: 0 })
  assert.equal(outputCount({ images: [{url:'https://example.org/a'}, {url:'https://example.org/b'}], thumbnail: {} }), 2)
  assert.equal(outputCount({ num_images: 3 }), null)
  assert.equal(outputCount({ video: { url: 'https://example.org/a' } }), 1)
})
