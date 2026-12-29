import test from 'node:test'
import assert from 'node:assert/strict'
import { lambdaCloud } from '../control/lambda.mjs'
import { fixture, region, machine, access, volume, workspace_id, review, item } from './lambda-fixture.mjs'

test('Lists capacity, scopes storage and key, launches once and verifies the exact machine before termination', async () => {
  const { call, state } = fixture()
  const options = await call({ action: 'options' })
  assert.deepEqual(options.machines[0].regions, [region.name])
  assert.equal(options.machines[0].specs.storage_gib, 512)
  assert.doesNotMatch(JSON.stringify(options), /sensitive|local-only/)
  const quote = await call(review)
  assert.equal(quote.cents, 240)
  assert.equal(quote.storage, volume.name)
  assert.equal(state.writes.length, 0)
  const launch = { action: 'launch', confirm: true, review: quote.review }
  await assert.rejects(call({ ...launch, confirm: false }), /confirm/)
  await assert.rejects(call({ ...launch, machine: 'another' }), /confirm/)
  const [started, duplicate] = await Promise.allSettled([call(launch), call(launch)])
  assert.equal(started.value.id, item.id)
  assert.equal(duplicate.status, 'rejected')
  assert.deepEqual(state.writes, [['/api/v1/instance-operations/launch', {
    instance_type_name: machine.name, region_name: region.name, ssh_key_names: [access.name],
    file_system_names: [volume.name], name: 'Render A', workspace_id,
  }]])
  const boot = await call({ action: 'status', id: item.id })
  assert.equal(boot.status, 'booting')
  assert.equal(boot.ssh, undefined)
  state.listed.status = 'active'
  const list = await call({ action: 'instances' })
  assert.doesNotMatch(JSON.stringify(list), /sensitive|local-only/)
  assert.equal(list.instances[0].ssh, 'ssh ubuntu@192.0.2.52')
  assert.deepEqual(await call({ action: 'instances', page: list.page }), { page: null, instances: [] })
  const stop = { action: 'terminate', id: item.id, confirm: item.id }
  await assert.rejects(call({ ...stop, confirm: 'another' }), /full ID/)
  state.listed.actions = { terminate: { available: false } }
  await assert.rejects(call(stop), /cannot terminate/)
  assert.equal(state.writes.length, 1)
  state.listed.actions = item.actions
  const terminated = await call(stop)
  assert.equal(terminated.status, 'terminating')
  assert.doesNotMatch(JSON.stringify(terminated), /sensitive|local-only/)
  assert.deepEqual(state.writes[1], ['/api/v1/instance-operations/terminate', { instance_ids: [item.id] }])
})

test('Missing permissions, quota, changed capacity and stale prices stop before launch', async () => {
  await assert.rejects(lambdaCloud({}).call(review), /Connect/)
  const read = fixture(false)
  await assert.rejects(read.call(review), /Read-only/)
  await assert.rejects(read.call({ action: 'terminate', id: item.id, confirm: item.id }), /Read-only/)
  assert.equal(read.state.reads.length, 0)
  const { call, state } = fixture()
  await assert.rejects(call({ ...review, budget: 239 }), /exceeds/)
  await assert.rejects(call({ ...review, ssh: 'missing' }), /access key/)
  state.storage = [{ ...volume, workspace_id: 'other' }]
  await assert.rejects(call(review), /workspace/)
  state.storage = [volume]
  const request = async () => ({ action: 'launch', review: (await call(review)).review, confirm: true })
  const stale = await request()
  state.price = 250
  await assert.rejects(call(stale), /rate changed/)
  state.price = 240
  const unavailable = await request()
  state.capacity = []
  await assert.rejects(call(unavailable), /Capacity changed/)
  state.capacity = [region]
  const expired = await request()
  state.times += 120001
  await assert.rejects(call(expired), /expired/)
  for (const error of [401, 403, 429]) {
    state.error = error
    await assert.rejects(call(review), e => e.message.includes(String(error)) && !e.message.includes('sensitive'))
  }
  assert.equal(state.writes.length, 0)
})

test('Ambiguous launch is never retried and connection instructions only contain real IP addresses', async () => {
  const { call, state } = fixture()
  const quote = await call({ ...review, storage: undefined })
  state.fail = true
  const launch = { action: 'launch', confirm: true, review: quote.review }
  await assert.rejects(call(launch), /Check your machines/)
  await assert.rejects(call(launch), /already used/)
  assert.equal(state.writes.length, 1)
  assert.deepEqual(state.writes[0][1].file_system_names, [])
  state.listed.ip = 'invalid host'
  assert.equal((await call({ action: 'status', id: item.id })).ssh, undefined)
})
