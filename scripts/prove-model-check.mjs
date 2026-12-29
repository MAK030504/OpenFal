// Requires an idle, paired machine with Z-Image Turbo already installed.
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'

const dir = await mkdtemp(join(tmpdir(), 'openfal-check-'))
process.env.OPENFAL_DB = join(dir, 'test.sqlite')
process.env.STUDIO_NO_OPEN = '1'
let app, browser
try {
  app = await launch({ localPort: 0 })
  browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome' })
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const actions = []
  await page.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') return route.abort()
    if (request.method() === 'POST') {
      const body = request.postDataJSON()
      if (url.pathname !== '/control' || body.action !== 'testModel' || body.model !== 'Z-Image Turbo' || actions.length)
        return route.abort()
      actions.push(body.action)
    }
    return route.continue()
  })
  await page.goto(app.url)
  await page.locator('#hardware').waitFor()
  await page.locator('#close').click()
  await page.goto(app.url + '#compute')
  await page.getByLabel('Installed model', { exact: true }).selectOption('Z-Image Turbo')
  const prompt = 'A red boat on a quiet lake at sunrise'
  await page.getByLabel('Sample prompt').fill(prompt)
  await page.getByRole('button', { name: 'Run model check' }).click()
  const image = page.getByAltText(prompt)
  await image.waitFor({ timeout: 16 * 60 * 1000 })
  const size = await image.evaluate(async el => {
    await el.decode()
    return [el.naturalWidth, el.naturalHeight]
  })
  assert.deepEqual(size, [512, 512])
  assert.deepEqual(actions, ['testModel'])
  await page.getByText('Save sample to assets').click()
  await page.waitForURL(/#assets\//)
  await page.locator('.oc-detail img').first().waitFor()
} finally {
  await browser?.close()
  app?.stop()
  await rm(dir, { recursive: true, force: true })
}
