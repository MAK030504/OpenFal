// Final native checks only. The caller holds the shared GPU lock. No downloads or paid calls.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'
import { measurePlayback } from './video-playback.mjs'

const mode = process.argv[2]
assert(['upscale', 'ltx'].includes(mode), 'Choose upscale or ltx')
const work = await mkdtemp(join(tmpdir(), 'openfal-tools-'))
process.env.OPENFAL_DB = join(work, 'studio.sqlite')
process.env.STUDIO_NO_OPEN = '1'
let browser, app
try {
  app = await launch({ localPort: 0 })
  browser = await chromium.launch({
    channel: process.env.SCREEN_BROWSER || 'chrome',
    args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
  })
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  let submitted = 0
  await page.route('**/*', (route) => {
    const r = route.request()
    const url = new URL(r.url())
    if (url.hostname !== '127.0.0.1') return route.abort()
    if (['GET', 'HEAD', 'OPTIONS'].includes(r.method())) return route.continue()
    const body = r.postDataJSON()
    if (mode === 'upscale' && url.pathname === '/upscale') {
      if (body.action === 'inspect') return route.continue()
      if (!body.action && body.image && !submitted++) return route.continue()
    }
    if (mode === 'ltx' && url.pathname === '/local-video' && !body.model) {
      if (['inspect', 'status'].includes(body.action)) return route.continue()
      if (body.action === 'submit' && body.seconds === 3 && body.images.length === 1 && !submitted++)
        return route.continue()
    }
    errors.push('Unexpected route ' + url.pathname)
    return route.abort()
  })
  await page.goto(app.url)
  await page.waitForFunction(() => document.querySelector('#hardware')?.hidden === false)
  await page.locator('#close').click()
  if (mode === 'upscale') {
    await page.goto(app.url + '#tools/image-upscaler')
    const form = page.locator('.ft-work')
    await form.getByLabel('Upload image').setInputFiles('web/public/example-cuts/headshot.png')
    await form.getByRole('status').filter({ hasText: 'headshot.png' }).waitFor()
    await form.locator('[name=factor]').selectOption('GPU 2×')
    await form.locator('.ft-go').click()
    await form.getByRole('status').filter({ hasText: /Ready|skipped|failed|setup/i }).waitFor({ timeout: 600000 })
    const img = form.locator('img[alt=Processed]')
    const size = await img.evaluate(async (im) => {
      await im.decode()
      const ctx = Object.assign(document.createElement('canvas'), {
        width: im.naturalWidth, height: im.naturalHeight,
      }).getContext('2d')
      ctx.drawImage(im, 0, 0)
      const px = ctx.getImageData(0, 0, im.naturalWidth, im.naturalHeight).data
      const alpha = px.filter((_, i) => i % 4 === 3)
      return [im.naturalWidth, im.naturalHeight, alpha.some((n) => n === 0),
        alpha.some((n) => n > 0 && n < 255), alpha.some((n) => n > 249)]
    })
    assert.deepEqual(size, [1200, 1280, true, true, true])
    const [download] = await Promise.all([page.waitForEvent('download'), form.locator('a[download]').click()])
    const bytes = await readFile(await download.path())
    assert.equal(bytes.toString('ascii', 1, 4), 'PNG')
    await form.locator('.ft-save').click()
    await page.waitForURL(/#assets\//)
  } else {
    await page.goto(app.url + '#tools/text-to-video')
    await page.getByLabel('Video prompt').fill('The subject turns slowly towards the window in warm light.')
    const panel = page.locator('.ft-local-video')
    await panel.locator('summary').click()
    await panel.getByLabel('Start frame').setInputFiles('docs/real-runs/subjects/portrait.jpg')
    await panel.getByLabel('Duration').selectOption('3')
    page.on('dialog', (d) => d.message().includes('local ComfyUI') ? d.accept() : d.dismiss())
    await panel.getByText('Generate locally', { exact: true }).click()
    await panel.getByRole('status').filter({ hasText: /Ready|missing|failed|Check the ComfyUI queue/i })
      .waitFor({ timeout: 2100000 })
    assert.match(await panel.getByRole('status').innerText(), /Ready/)
    const clip = panel.locator('video')
    const stats = await clip.evaluate(measurePlayback)
    assert(stats.duration >= 2.9 && stats.duration <= 3.3 && stats.motion > 0 && stats.samples >= 5)
    const [download] = await Promise.all([page.waitForEvent('download'), panel.getByText('Download MP4').click()])
    const bytes = await readFile(await download.path())
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp')
    assert.equal(bytes.toString('base64'), (await clip.getAttribute('src')).split(',')[1])
  }
  assert.equal(submitted, 1)
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  app?.stop()
  await rm(work, { recursive: true, force: true })
}
