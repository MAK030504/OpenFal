import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { platform } from '../control/platform.mjs'

async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'admin-'))
  const start = () => platform({ file: join(dir, 'control.sqlite'), available: () => false })
  let service = start()
  t.after(() => {
    service.close()
    rmSync(dir, { recursive: true })
  })
  const call = (input, secret) => service.call(input, secret)
  const manage = (change, fields) => call({ action: 'teams', change, ...fields })
  const team = manage('create', { name: 'Studio' }).team
  const admin = (change, fields) => manage(change, { team, ...fields })
  const snapshot = () => admin('list')
  for (const name of ['posters','albums']) await call({ action:'deploy', name, config:{ engine:'landscape' } })
  const add = name => {
    admin('member', { name, role:'creator' })
    return snapshot().members.find(m => m.name === name).id
  }
  const member = add('Aya')
  const issue = (id = member, endpoint = 'posters') => admin('issue', {
    id, endpoint, name:'Render', days:2,
  }).secret
  const submit = (secret, name='posters') => call({ action:'submit', name, input:{prompt:'Do not log me'} }, secret)
  return { call, admin, snapshot, add, member, issue, submit, team,
    live: secret => service.hasKey(secret),
    restart() {
      service.close()
      service = start()
    },
  }
}

test('team grants isolate members, teams and endpoints, including queued work and later role changes', async t => {
  const { call, admin, snapshot, add, member, issue, submit, live } = await setup(t)
  const secret = issue(), other = issue(add('Rae')), otherApp = issue(member,'albums')
  const job = submit(secret)
  const result = { action:'result', id:job.id }
  assert.equal(call(result,secret).status,'queued')
  assert.throws(() => call(result,other), /cannot/)
  assert.throws(() => call(result,otherApp), /cannot/)
  assert.throws(() => submit(secret,'albums'), /cannot/)
  assert.throws(() => call({ action:'submit', name:'posters', rev:1, input:{prompt:'spring'} },secret), /cannot/)
  assert.throws(() => call({action:'teams',change:'list',id:job.id},secret), /cannot/)
  assert.throws(() => call({action:'summary'},secret), /cannot/)
  const another = admin('create',{name:'Second'}).team
  assert.throws(() => admin('issue', { team:another, id:member, name:'Key', endpoint:'posters', days:3 }))
  assert.deepEqual(admin('list',{team:another}).usage,[])
  admin('role',{id:member,role:'submitter'})
  assert.throws(() => call(result,secret), /cannot/)
  admin('role',{id:member,role:'reader'})
  assert.throws(() => submit(secret), /cannot/)
  assert.throws(() => call({...result,action:'cancel'},secret), /cannot/)
  assert.equal(call(result,secret).status,'queued')
  admin('role',{id:member,role:'creator'})
  call({...result,action:'cancel'},secret)
  assert.equal(snapshot().usage[0].cancelled,1)
  assert.ok(snapshot().audit.some(row => row.event === 'Denied access'))
  assert.ok(!JSON.stringify(snapshot()).includes(secret))
  assert.ok(!JSON.stringify(snapshot()).includes('Do not log me'))
  admin('remove',{id:member})
  assert.equal(live(secret),false)
  assert.equal(live(otherApp),false)
  assert.equal(live(other),true)
  assert.throws(() => call(result,secret), /revoked/)
})

test('limits persist across restart and deletion, check each submission and reset on UTC boundaries', async t => {
  let now = Date.UTC(2026,10,30,23,59)
  t.mock.method(Date,'now',() => now)
  const { call, admin, snapshot, member, issue, submit, restart, team, live } = await setup(t)
  admin('profile',{owner:'Ada',organization:'Field Studio'})
  const first = issue(), key = snapshot().grants[0].id
  const second = issue()
  admin('limit',{id:key,period:'Weekly',threshold:1,block:false})
  admin('limit',{id:member,period:'Daily',threshold:2,block:true})
  admin('limit',{id:team,period:'Monthly',threshold:3,block:true})
  assert.throws(() => call({ action:'submit',name:'posters',input:{prompt:''} }, first))
  assert.equal(snapshot().usage.length,0)
  const job = submit(first)
  assert.ok(snapshot().audit.some(row => row.event === 'Alert triggered'))
  call({ action:'cancel', id:job.id },first)
  call({ action:'remove', id:job.id })
  restart()
  assert.equal(snapshot().profile.organization,'Field Studio')
  assert.equal(snapshot().usage[0].deleted,1)
  submit(second)
  assert.throws(() => submit(first), /paused/)
  assert.throws(() => submit(second), /paused/)
  assert.equal(snapshot().usage.reduce((n,r) => n + r.requests,0),2)
  now += 120000
  assert.equal(snapshot().usage.length,0)
  assert.equal(snapshot().limits.find(l => l.period === 'Weekly').used,1)
  submit(first)
  admin('lock',{locked:true})
  assert.throws(() => submit(first), /paused/)
  admin('lock',{locked:false})
  admin('unlimit',{id:member,period:'Daily'})
  admin('revoke',{id:key})
  assert.equal(live(first),false)
  assert.throws(() => submit(first), /revoked/)
  assert.ok(live(second))
  submit(second)
  submit(second)
  assert.throws(() => submit(second), /paused/)
  now += 2 * 86400000
  assert.equal(live(second),false)
  assert.throws(() => submit(second), /expired/)
})

test('a burst across keys competes for the last team slot while another team still has access', async t => {
  const { admin, snapshot, submit, issue, team, call } = await setup(t)
  const first = issue(), key = snapshot().grants[0].id, second = issue()
  admin('limit', { id: team, period: 'Daily', threshold: 1, block: true })
  const other = admin('create', { name: 'Independent' }).team
  admin('member', { team: other, name: 'Aya', role: 'creator' })
  const member = admin('list', { team: other }).members[0].id
  const independent = admin('issue', { team: other, id: member, name: 'Independent key',
    endpoint: 'posters', days: 1 }).secret
  const results = await Promise.allSettled([first, second, independent].map(async secret => submit(secret)))
  assert.equal(results.slice(0, 2).filter(r => r.status === 'fulfilled').length, 1)
  assert.match(results.slice(0, 2).find(r => r.status === 'rejected').reason.message, /paused/)
  assert.equal(results[2].status, 'fulfilled')
  assert.equal(snapshot().limits[0].used, 1)
  assert.equal(admin('list', { team: other }).usage[0].requests, 1)
  const job = results[2].value.id
  assert.throws(() => call({ action: 'result', id: job }, first), /cannot/)
  admin('revoke', { id: key })
  admin('unlimit', { id: team, period: 'Daily' })
  assert.throws(() => submit(first), /revoked/)
  assert.ok(submit(second).id)
})
