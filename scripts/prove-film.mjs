// Opt-in native run. Requires a production build, an idle local ComfyUI,
// already installed image, motion and speech files, and an exclusive GPU lock.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, rmdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { strFromU8, unzipSync } from 'fflate'
import { measurePlayback } from './video-playback.mjs'
import { readGraph, plan, template } from '../web/src/workflows/graph.js'

const folder = new URL('../docs/real-runs/film/', import.meta.url)
const path = (file) => new URL(file, folder)
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const project = 'Lake at dawn'
const film = readGraph(template('film'))
const byID = (id) => film.nodes.find((n) => n.id === id)
const size = (image) => [image.readUInt32BE(16), image.readUInt32BE(20)]
const b64 = (value) => Buffer.from(value.split(',')[1], 'base64')

function verify(meta, raw, zip) {
  assert.equal(meta.license, 'Apache-2.0')
  assert.equal(meta.route, '#workflows/film')
  assert(meta.seconds > 0 && meta.polls > 0 && meta.videoModel.startsWith('Wan 2.1 VACE'))
  assert.equal(meta.source, digest(raw))
  assert.equal(meta.response, meta.source)
  assert.equal(meta.archive, digest(zip))
  assert.equal(raw.toString('ascii', 4, 8), 'ftyp')
  assert(raw.length > 100000)
  const files = unzipSync(zip)
  const final = 'outputs/13.' + meta.format
  assert(['webm', 'mp4'].includes(meta.format))
  assert.deepEqual(Object.keys(files).sort(), ['outputs/11.wav', final, 'outputs/5.png', 'project.json'])
  const { graph } = JSON.parse(strFromU8(files['project.json']))
  assert.equal(plan(graph).length, 13)
  const expected = structuredClone(film)
  expected.name = project
  expected.nodes.find((node) => node.id === 2).model = 'Z-Image Turbo'
  const ordered = (g) => ({ ...g, edges: g.edges.toSorted((a, b) => String(a).localeCompare(String(b))) })
  assert.deepEqual(ordered(graph), ordered(expected))
  assert.deepEqual(size(Buffer.from(files['outputs/5.png'])), [1536, 1536])
  assert.equal(strFromU8(files['outputs/11.wav'].slice(0, 4)), 'RIFF')
  assert.equal(meta.final, digest(files[final]))
  assert.equal(meta.speech, digest(files['outputs/11.wav']))
  assert.equal(meta.image, digest(files['outputs/5.png']))
  assert.notEqual(meta.final, meta.source)
  for (const clip of [meta.originalPlayback, meta.finalPlayback]) {
    assert.equal(clip.width, 512)
    assert.equal(clip.height, 288)
    assert(clip.duration >= 2.9 && clip.duration <= 12)
    assert(clip.motion > 0.7 && clip.contrast > 20 && clip.samples >= 5)
  }
  assert(meta.originalPlayback.duration < 3.3)
  assert(meta.voiceSeconds > 0.2 && meta.voicePeak > 0.01 && meta.moviePeak > 0.01)
  assert(Math.abs(meta.finalPlayback.duration - Math.max(meta.voiceSeconds, meta.originalPlayback.duration)) < 0.2)
}

async function capture() {
  const { launch } = await import('../runtime/launch.mjs')
  const { chromium } = await import('playwright-core')
  const temp = await mkdtemp(join(process.cwd(), '.film-check-'))
  process.env.STUDIO_NO_OPEN = '1'
  process.env.OPENFAL_DB = join(temp, 'jobs.sqlite')
  let app, browser
  try {
    app = await launch({ localPort: 0 })
    const { comfyOrigin, request } = await import('../runtime/transport.mjs')
    const queue = await request(comfyOrigin + '/queue')
    assert.deepEqual([queue.queue_running, queue.queue_pending], [[], []], 'The local queue is busy')
    browser = await chromium.launch({
      channel: process.env.SCREEN_BROWSER || 'chrome',
      args: [
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--proxy-server=http://127.0.0.1:1',
        '--proxy-bypass-list=127.0.0.1',
      ],
    })
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, serviceWorkers: 'block' })
    const errors = [], polls = []
    let image, submit, offer
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('dialog', (d) => {
      if (d.type() === 'confirm' && d.message().startsWith('Use these prompts and pictures on your connected computer?'))
        return d.accept()
      errors.push(d.message())
      return d.dismiss()
    })
    await page.route('**/*', (route) => {
      const req = route.request()
      const url = new URL(req.url())
      if (url.hostname !== '127.0.0.1') return route.abort()
      if (req.method() !== 'POST') return route.continue()
      const b = req.postDataJSON()
      if (url.pathname === '/generate' && !image && b.provider === 'comfyui' && b.model === 'Z-Image Turbo' &&
          b.quality === 'full' && b.width === 768 && b.height === 768 && b.prompt === byID(1).prompt &&
          b.seed === byID(2).seed && !b.image) {
        image = b
        return route.continue()
      }
      if (url.pathname === '/local-video' && b.model === 'wan-t2v') {
        if (b.action === 'inspect' || (submit && b.action === 'status')) return route.continue()
        if (b.action === 'submit' && !submit && image && b.prompt === byID(7).prompt && b.seed === byID(8).seed &&
            b.ratio === '16:9' && b.seconds === 3 && b.images.length === 1 && b.images[0].startsWith('data:image/png;')) {
          submit = b
          return route.continue()
        }
      }
      errors.push('Unexpected request to ' + url.pathname)
      return route.abort()
    })
    page.on('response', (res) => {
      const req = res.request()
      if (req.method() !== 'POST' || !req.url().endsWith('/local-video')) return
      const action = req.postDataJSON().action
      if (action === 'status') polls.push(res.json().catch(() => null))
      if (action === 'inspect') offer = res.json().catch(() => null)
    })
    await page.goto(app.url)
    await page.waitForFunction(() => document.querySelector('#hardware')?.hidden === false)
    await page.locator('#close').click()
    for (const file of ['onnx/model_quantized.onnx', 'voices/af_heart.bin', 'cmudict.dict']) {
      const present = await page.evaluate(async (file) => {
        const response = await fetch('/__models/kokoro/' + file, { method: 'HEAD' })
        return response.ok && Number(response.headers.get('content-length')) > 0
      }, file)
      assert(present, 'Missing local speech file ' + file)
    }
    await page.goto(app.url + '#workflows/film')
    const root = page.locator('#workflows')
    await root.locator('.wan').waitFor()
    await root.getByLabel('Workflow name').fill(project)
    await root.locator('[data-save]').click()
    await root.locator('.wf-note').filter({ hasText: 'Saved' }).waitFor()
    await page.goto(app.url + '#home')
    await page.reload()
    await page.waitForFunction(() => document.querySelector('#hardware')?.hidden === false)
    if (await page.locator('#close').isVisible()) await page.locator('#close').click()
    await page.goto(app.url + '#workflows')
    await root.getByLabel('Open workflow').selectOption({ label: project })
    assert.equal(await root.locator('.drawflow-node').count(), 13)
    assert.equal(await root.locator('.main-path').count(), film.edges.length)
    const start = performance.now()
    await root.locator('[data-run]').click()
    await page.waitForFunction(
      () => !document.querySelector('#workflows [data-run]').disabled,
      null,
      { timeout: 5500000 },
    )
    const seconds = Math.round((performance.now() - start) / 10) / 100
    assert.match(await root.locator('.wf-note').textContent(), /^Completed · 3 outputs · 0 reused/)
    assert.equal(await root.locator('.wf-trace [data-state=Done]').count(), 13)
    assert.deepEqual(size(b64(submit.images[0])), [1024, 576])
    const info = await offer
    assert(info?.installed && info.ready)
    const result = await polls.at(-1)
    assert.equal(result?.state, 'completed')
    const download = async (selector) => {
      const [file] = await Promise.all([page.waitForEvent('download'), root.locator(selector).click()])
      return readFile(await file.path())
    }
    const raw = await download('.wan [data-original]')
    const final = await download('.videoOutput a')
    const speech = await download('.audioOutput a')
    const still = await download('.output a[download]')
    const zip = await download('[data-pack]')
    const format = (await root.locator('.videoOutput a').getAttribute('download')).split('.').pop()
    const player = root.locator('.videoOutput video')
    await player.evaluate((v) => { v.muted = true })
    const finalPlayback = await player.evaluate(measurePlayback)
    const audio = await root.evaluate(async (root) => {
      const decode = async (selector) => {
        const bytes = await (await fetch(root.querySelector(selector).src)).arrayBuffer()
        const audio = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(bytes)
        return { seconds: audio.duration, peak: audio.getChannelData(0).reduce((n, v) => Math.max(n, Math.abs(v)), 0) }
      }
      const voice = await decode('.audioOutput audio')
      const movie = await decode('.videoOutput video')
      return { voiceSeconds: voice.seconds, voicePeak: voice.peak, moviePeak: movie.peak }
    })
    await player.evaluate((v) => { v.src = document.querySelector('#workflows .wan [data-original]').href })
    const originalPlayback = await player.evaluate(measurePlayback)
    assert.deepEqual(errors, [])
    const meta = {
      route: '#workflows/film', seconds, polls: polls.length, date: new Date().toISOString(),
      videoModel: info.name, license: info.license, imageModel: image.model, voice: 'Kokoro Heart',
      source: digest(raw), response: digest(b64(result.video)), final: digest(final), format,
      archive: digest(zip), speech: digest(speech), image: digest(still), originalPlayback, finalPlayback, ...audio,
    }
    verify(meta, raw, zip)
    await mkdir(folder, { recursive: true })
    await writeFile(path('source.mp4'), raw)
    await writeFile(path('project.zip'), zip)
    await writeFile(path('run.json'), JSON.stringify(meta, null, 2) + '\n')
  } finally {
    await browser?.close()
    app?.stop()
    await rm(temp, { recursive: true, force: true })
  }
}

if (process.argv[2] === '--capture') {
  const lock = process.env.OPENFAL_GPU_LOCK
  assert(lock, 'Set OPENFAL_GPU_LOCK to the shared GPU lock directory path.')
  await mkdir(lock)
  try {
    await capture()
  } finally {
    await rmdir(lock)
  }
} else {
  verify(JSON.parse(await readFile(path('run.json'))), await readFile(path('source.mp4')), await readFile(path('project.zip')))
}
