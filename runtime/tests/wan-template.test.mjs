import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createCanvas } from '@napi-rs/canvas'
import { templateJobs } from '../control/template-jobs.mjs'

const picture = createCanvas(8, 8).toDataURL('image/png')
for (const reply of ['unreachable', 'pending', 'cancelled']) {
  test('Wan template reports ' + reply + ' stop and always releases the local worker', { timeout: 4000 }, async (t) => {
    const polling = Promise.withResolvers()
    const releasePoll = Promise.withResolvers()
    let releases = 0
    const calls = []
    const jobs = templateJobs({
      acquire: () => () => { releases++ },
      async video({ action, id }) {
        calls.push([action, id])
        if (action === 'submit') return { id: 'local-clip' }
        if (action === 'status') {
          polling.resolve()
          await releasePoll.promise
          return { state: 'pending' }
        }
        if (reply === 'unreachable') throw Error('Disconnected')
        return { state: reply }
      },
    })
    t.after(() => jobs.close())
    async function request(method, suffix) {
      let data
      await jobs.handle(
        { method, url: '/templates/pair/' + suffix },
        {},
        (_, row) => { data = row },
        async () => ({ images: [picture, picture], animate: true }),
      )
      return data
    }
    const { id } = await request('POST', 'queue')
    await polling.promise
    assert.equal((await request('PUT', id + '/cancel')).state, 'stopping')
    releasePoll.resolve()
    for (let i = 0; i < 100 && !releases; i++) await delay(5)
    const job = await request('GET', id + '/result')
    assert.equal(releases, 1)
    assert.deepEqual(calls, [['submit', undefined], ['status', 'local-clip'], ['cancel', 'local-clip']])
    if (reply === 'cancelled') {
      assert.equal(job.state, 'cancelled')
      assert.equal(job.error, undefined)
    } else {
      assert.equal(job.state, 'failed')
      assert.match(job.error, /may still be running/)
    }
  })
}
