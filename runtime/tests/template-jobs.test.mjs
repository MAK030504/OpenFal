import test from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { runner } from '../server.mjs'

function solid(width, height, color) {
  const canvas = createCanvas(width, height)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
  return canvas.toDataURL('image/png')
}
const pictures = [solid(142, 358, 'red'), solid(312, 111, 'blue')]
const payload = { images: pictures, animate: false }
async function serve(t, overrides = {}) {
  const app = runner('session', { env: {}, ...overrides })
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve))
  t.after(() => new Promise((resolve) => app.close(resolve)))
  const url = 'http://127.0.0.1:' + app.address().port + '/templates/pair/'
  const call = (path, data, token = 'session') =>
    fetch(url + path, {
      method: path.endsWith('/cancel') ? 'PUT' : data ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: data && JSON.stringify(data),
    })
  async function wait(id) {
    for (let i = 0; i < 200; i++) {
      const row = await (await call(id + '/result')).json()
      if (['completed', 'failed', 'cancelled'].includes(row.state)) return row
      await delay(10)
    }
    throw Error('Template did not finish')
  }
  return { call, wait, url }
}

test('authenticated interactive and queued pair outputs agree on two complete crops', async (t) => {
  const { call, wait } = await serve(t)
  assert.equal((await call('stream', payload, 'unknown')).status, 401)
  for (const data of [
    { ...payload, images: [pictures[0]] },
    { ...payload, images: ['http://invalid.test', pictures[1]] },
    { ...payload, seconds: 12 },
    { ...payload, model: 'other' },
  ]) {
    assert.equal((await call('queue', data)).status, 400)
  }
  const response = await call('stream', payload)
  assert.equal(response.status, 200)
  assert.match(response.headers.get('content-type'), /ndjson/)
  const messages = (await response.text())
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  assert.deepEqual(
    messages.map((m) => m.state),
    ['queued', 'running', 'running', 'completed'],
  )
  const result = messages.at(-1)
  const picture = await loadImage(Buffer.from(result.image.split(',')[1], 'base64'))
  assert.deepEqual([picture.width, picture.height], [1024, 576])
  const ctx = createCanvas(1024, 576).getContext('2d')
  ctx.drawImage(picture, 0, 0)
  const color = (x) => [...ctx.getImageData(x, 300, 1, 1).data]
  assert.deepEqual(color(410), [255, 0, 0, 255])
  assert.deepEqual(color(720), [0, 0, 255, 255])
  assert.equal((await call(result.id)).status, 404)
  const submit = await call('queue', payload)
  assert.equal(submit.status, 202)
  const { id } = await submit.json()
  const queued = await wait(id)
  assert.equal(queued.image, result.image)
  assert.equal(queued.video, undefined)
  assert.equal((await call(id, undefined, 'other')).status, 401)
  assert.equal((await call(id + '/cancel')).status, 409)
  assert.equal((await call(id + '/result', payload)).status, 405)
})

test('no implicit installation or cloud fallback if video is unavailable', async (t) => {
  let checked = 0
  const { call, wait } = await serve(t, {
    hardware: async () => ({}),
    checkpointDir: async () => null,
    inventory: async () => ({ comfy: false, models: [], devices: [] }),
    wan: {
      inspect: async () => {
        checked++
        return { ready: false, reason: 'Start the local video model.' }
      },
    },
  })
  const { id } = await (await call('queue', { ...payload, animate: true })).json()
  const result = await wait(id)
  assert.equal(checked, 1)
  assert.equal(result.state, 'failed')
  assert.match(result.error, /local video model/)
  assert.equal(result.image, undefined)
})

test('cancel an active and a waiting template without running the second model', async (t) => {
  const held = Promise.withResolvers(),
    start = Promise.withResolvers()
  let checks = 0
  const { call, wait } = await serve(t, {
    hardware: async () => ({}),
    checkpointDir: async () => null,
    inventory: async () => ({ comfy: false, models: [], devices: [] }),
    wan: {
      inspect: async () => {
        checks++
        start.resolve()
        await held.promise
        return { ready: false, reason: 'Stopped' }
      },
    },
  })
  const first = await (await call('queue', { ...payload, animate: true })).json()
  await start.promise
  const second = await (await call('queue', { ...payload, animate: true })).json()
  assert.equal((await call(second.id + '/cancel')).status, 202)
  assert.equal((await call(first.id + '/cancel')).status, 202)
  held.resolve()
  assert.equal((await wait(first.id)).state, 'cancelled')
  assert.equal((await wait(second.id)).state, 'cancelled')
  assert.equal(checks, 1)
  const recovery = await (await call('queue', payload)).json()
  assert.equal((await wait(recovery.id)).state, 'completed')
})

import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { example } from '../../web/src/workflows/template-samples.js'

test('all six documented clients create the exact same PNG on a local runner', async (t) => {
  const { url } = await serve(t)
  let expected
  for (const mode of ['stream', 'queue'])
    for (const [lang, cmd, file] of [
      ['JavaScript', process.execPath, 'run.mjs'],
      ['Python', 'python3', 'run.py'],
      ['cURL', 'sh', 'run.sh'],
    ]) {
      const cwd = await mkdtemp(join(tmpdir(), 'openfal-example-'))
      t.after(() => rm(cwd, { force: true, recursive: true }))
      const sample = example(mode, lang).replace('http://127.0.0.1:8789/templates/pair/', url)
      await writeFile(join(cwd, 'pair.json'), JSON.stringify(payload))
      await writeFile(join(cwd, file), sample)
      await promisify(execFile)(cmd, [file], {
        cwd,
        env: { PATH: process.env.PATH, STUDIO_TOKEN: 'session', NO_PROXY: '127.0.0.1' },
        timeout: 18000,
      })
      const image = await readFile(join(cwd, 'frame.png'))
      expected ??= image
      assert.equal(image.subarray(1, 4).toString(), 'PNG')
      assert.ok(image.equals(expected), mode + ' ' + lang)
    }
})
