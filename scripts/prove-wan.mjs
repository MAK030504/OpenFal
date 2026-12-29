// --inspect stops at the real launcher offer. --capture requires preinstalled
// weights and an idle local queue. Without arguments, check the saved evidence.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { wan, compactWan } from '../runtime/workflows/wan.mjs'
import { measurePlayback } from './video-playback.mjs'

const folder = new URL('../docs/real-runs/', import.meta.url)
const path = (ext) => new URL('wan.' + ext, folder)
const digest = (data) => createHash('sha256').update(data).digest('hex')
const prompt =
  'An orange sailboat races through sparkling turquoise waves past a rocky island, sea spray, wide sunny tracking shot.'
const route = '#tools/ai-video-generator'
function validate(meta, data) {
  const pack = [wan, compactWan].find((p) => p.name === meta.model)
  assert(pack)
  assert.equal(meta.revision, pack.files[0].revision || pack.revision)
  assert.equal(meta.license, 'Apache-2.0')
  assert.equal(meta.prompt, prompt)
  assert.equal(meta.route, route)
  assert.equal(meta.file, 'wan.mp4')
  assert.equal(meta.platform, 'darwin arm64')
  assert(meta.seconds > 0 && meta.polls > 0 && Number.isSafeInteger(meta.seed))
  assert.equal(data.length, meta.bytes)
  assert(data.length > 100000)
  assert.equal(meta.sha256, digest(data))
  assert.equal(meta.responseSha256, meta.sha256)
  assert.equal(data.toString('ascii', 4, 8), 'ftyp')
  const stats = meta.playback
  assert(stats.duration >= 2.9 && stats.duration < 3.3)
  assert.equal(stats.width, 512)
  assert.equal(stats.height, 288)
  assert(stats.motion > 0.7 && stats.samples >= 5 && stats.contrast > 20)
}

async function fromScreen(generate) {
  const { launch } = await import('../runtime/launch.mjs')
  const temp = await mkdtemp(join(tmpdir(), 'openfal-video-'))
  process.env.STUDIO_NO_OPEN = '1'
  process.env.OPENFAL_DB = join(temp, 'jobs.sqlite')
  let browser, app
  try {
    app = await launch({ localPort: 0 })
    browser = await chromium.launch({
      channel: process.env.SCREEN_BROWSER || 'chrome',
      args: [
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--proxy-server=http://127.0.0.1:1',
        '--proxy-bypass-list=127.0.0.1',
      ],
    })
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' })
    const errors = [],
      responses = []
    let submit, offer
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('dialog', (d) => d.dismiss())
    await page.route('**/*', (r) => {
      const req = r.request()
      const url = new URL(req.url())
      if (url.hostname !== '127.0.0.1') return r.abort()
      if (req.method() !== 'POST') return r.continue()
      if (url.pathname === '/local-video') {
        const body = req.postDataJSON()
        if (body.model === wan.id) {
          if (body.action === 'inspect') return r.continue()
          if (
            generate &&
            body.action === 'submit' &&
            !submit &&
            body.prompt === prompt &&
            body.ratio === '16:9' &&
            body.seconds === 3 &&
            body.images.length === 0
          ) {
            submit = body
            return r.continue()
          }
          if (generate && submit && body.action === 'status') return r.continue()
        }
      }
      errors.push('Unexpected request to ' + url.pathname)
      return r.abort()
    })
    page.on('response', (response) => {
      const req = response.request()
      if (
        req.url().endsWith('/local-video') &&
        req.method() === 'POST' &&
        req.postDataJSON().action === 'status'
      )
        responses.push(response.json().catch(() => null))
    })
    await page.goto(app.url)
    await page.locator('#automaticChoice').waitFor()
    await page.locator('#hardware').waitFor({ state: 'attached' })
    await page.waitForFunction(() => document.querySelector('#hardware')?.hidden === false)
    await page.locator('#close').click()
    await page.goto(app.url + route)
    const panel = page.locator('.ft-wan')
    await page.getByLabel('Video prompt').fill(prompt)
    await panel.getByLabel('Shape').selectOption('16:9')
    await panel.getByLabel('Length').selectOption('3')
    const inspection = page.waitForResponse(
      (r) =>
        r.url().endsWith('/local-video') &&
        r.request().method() === 'POST' &&
        r.request().postDataJSON().action === 'inspect',
    )
    await panel.getByText('Check this computer', { exact: true }).click()
    offer = await (await inspection).json()
    const pack = offer.variant === 'compact' ? compactWan : wan
    assert.equal(offer.model, pack.id)
    assert.equal(offer.name, pack.name)
    assert.equal(offer.license, 'Apache-2.0')
    assert.equal(offer.gb, Math.ceil(pack.size / 1e8) / 10)
    await page.waitForFunction(() => !document.querySelector('.ft-wan fieldset').disabled)
    const summary = await panel.locator('[role=status]').first().textContent()
    if (offer.canInstall) assert(summary.includes(offer.gb + ' GB'))
    if (offer.ready) assert(summary.includes('is ready'))
    console.log(offer, summary)
    if (!generate) {
      assert(!submit)
      assert.deepEqual(errors, [])
      return
    }
    assert(offer.ready && offer.installed)
    const start = performance.now()
    await panel.getByText('Make video', { exact: true }).click()
    await panel
      .getByText('Make video', { exact: true })
      .evaluate((button) => button.scrollIntoView({ block: 'center' }))
    await page.waitForFunction(
      () => !document.querySelector('.ft-wan fieldset').disabled || !!document.querySelector('.ft-wan video'),
      null,
      { timeout: 3700000 },
    )
    const seconds = Math.round((performance.now() - start) / 10) / 100
    assert.equal(await panel.locator('[role=status]').first().textContent(), 'Your clip is ready.')
    const result = await responses.at(-1)
    assert.equal(result?.state, 'completed')
    const playback = await panel.locator('video').evaluate(measurePlayback)
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      panel.getByRole('button', { name: 'Download', exact: true }).click(),
    ])
    const data = await readFile(await download.path())
    const meta = {
      file: 'wan.mp4',
      model: pack.name,
      license: pack.license,
      revision: pack.files[0].revision || pack.revision,
      platform: process.platform + ' ' + process.arch,
      browser: browser.version(),
      date: new Date().toISOString(),
      prompt,
      route,
      seed: submit.seed,
      seconds,
      polls: responses.length,
      playback,
      bytes: data.length,
      sha256: digest(data),
      responseSha256: digest(Buffer.from(result.video.split(',')[1], 'base64')),
    }
    assert.deepEqual(errors, [])
    validate(meta, data)
    await mkdir(folder, { recursive: true })
    await writeFile(path('mp4'), data)
    await writeFile(path('json'), JSON.stringify(meta, null, 2) + '\n')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
      await panel.locator('video').evaluate((v) => v.scrollIntoView({ block: 'center' }))
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: 'docs/real-runs/wan-' + width + '.jpg', quality: 90 })
    }
    console.log(meta)
  } finally {
    await browser?.close()
    app?.stop()
    await rm(temp, { recursive: true, force: true })
  }
}
const mode = process.argv[2]
if (!mode) {
  validate(JSON.parse(await readFile(path('json'))), await readFile(path('mp4')))
  console.log('Verified original Wan output and measured playback')
} else {
  assert(['--capture', '--inspect'].includes(mode))
  await fromScreen(mode === '--capture')
}
