// Opt-in after installing the pinned trainer and base from Training → Advanced.
// Uses a fresh browser and only the real local runner, never a hosted provider.
import assert from 'node:assert/strict'
import { readFile, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'

assert(process.argv.includes('--local'), 'Pass --local only when this Mac is free for model training.')
const temporary = await mkdtemp(join(tmpdir(), 'openfal-training-'))
process.env.STUDIO_NO_OPEN = '1'
process.env.OPENFAL_DB = join(temporary, 'training.sqlite')
let app, browser
try {
  app = await launch({ localPort: 0 })
  browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome' })
  const page = await browser.newPage({ serviceWorkers: 'block' })
  const saved = [], issues = []
  page.on('pageerror', (e) => issues.push(e.message))
  await page.route('**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.hostname !== '127.0.0.1') return route.abort()
    if (request.method() === 'POST') {
      if (url.pathname !== '/training') {
        issues.push('Unexpected request ' + url.pathname)
        return route.abort()
      }
      saved.push(request.postDataJSON().action)
    }
    return route.continue()
  })
  const button = (name) => page.getByRole('button', { name, exact:true })
  const open = async () => {
    await page.goto(app.url)
    await page.locator('#hardware').waitFor({state:'visible'})
    await page.locator('#close').click()
    await page.goto(app.url + '#training')
  }
  const finish = async (start) => {
    await start()
    await page.locator('.oc-form [role=status]').filter({hasText:/training|generating/}).waitFor()
    const state = page.locator('.oc-form [role=status]').filter({hasText:/ready|failed|cancelled|interrupted/})
    await state.waitFor({timeout: 60 * 60 * 1000})
    assert.match(await state.innerText(), /ready/)
    assert(await page.locator('img[alt^="Last saved sample"]').evaluate(async (img) => {
      await img.decode()
      return img.naturalWidth === 512 && img.naturalHeight === 512
    }))
  }
  await open()
  await button('Try sample landscapes').click()
  await page.getByLabel('Trigger word').fill('COASTSTYLE')
  await page.getByLabel('Base model').selectOption('local')
  await page.getByLabel('Passes over each picture').selectOption('1')
  await page.getByLabel('I have permission to train on these pictures.').check()
  await finish(() => button('Train locally').click())
  await page.locator('canvas.training-loss').waitFor()
  const download = async (label) => {
    const got = page.waitForEvent('download')
    await button(label).click()
    return readFile(await (await got).path())
  }
  const weights = await download('Download adapter')
  const n = Number(weights.readBigUInt64LE())
  assert(n > 0 && n + 8 < weights.length)
  const header = JSON.parse(weights.subarray(8, 8 + n))
  assert.equal(header.__metadata__.model, 'z-image')
  assert(Object.keys(header).length > 1)
  assert.equal((await download('Download checkpoint')).readUInt32LE(), 0x04034b50)
  await page.reload()
  if (await page.locator('#close').isVisible()) await page.locator('#close').click()
  if (await button('Check this Mac').isVisible()) await button('Check this Mac').click()
  await button('Generate with this style').waitFor()
  await page.getByLabel('Sample description').fill('A tiny fishing boat beside a lighthouse')
  await finish(() => button('Generate with this style').click())
  await button('Save sample to Assets').click()
  await page.getByText('Sample saved to Assets.').waitFor()
  assert.equal(saved.filter((x) => x === 'submit').length, 1)
  assert.equal(saved.filter((x) => x === 'render').length, 1)
  assert.deepEqual(issues, [])
} finally {
  await browser?.close()
  app?.stop()
  await rm(temporary, { recursive:true, force:true })
}
