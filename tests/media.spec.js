import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { checkGlb } from '../web/src/media/geometry.js'
const errors = new WeakMap()
test.beforeEach(async ({ page }) => {
  errors.set(page, [])
  page.on('pageerror', (e) => errors.get(page).push(e.message))
  await page.route('https://**', (r) => r.abort())
  await page.route('https://api.fal.ai/v1/models?**', (r) => {
    const id = new URL(r.request().url()).searchParams.get('endpoint_id')
    const speech = id.includes('kokoro')
    const properties = speech
      ? { prompt: { type: 'string' }, voice: { type: 'string' }, speed: { type: 'number' } }
      : id.endsWith('whisper')
        ? { audio_url: { type: 'string' } }
        : { image_url: { type: 'string' } }
    const schema = { type: 'object', properties, required: Object.keys(properties) }
    const openapi = {
      paths: { ['/' + id]: { post: { requestBody: { content: { 'application/json': { schema } } } } } },
    }
    return r.fulfill({
      json: {
        models: [
          {
            endpoint_id: id,
            metadata: {
              category: speech ? 'text-to-audio' : id.endsWith('whisper') ? 'speech-to-text' : 'image-to-3d',
            },
            openapi,
          },
        ],
      },
    })
  })
})
test.afterEach(({ page }) => expect(errors.get(page)).toEqual([]))
async function save(page, selector) {
  const downloaded = page.waitForEvent('download')
  await page.locator(selector).click()
  return readFile(await (await downloaded).path())
}
test('audio selection survives a failed import, fades, exports PCM and transfers just the selection to Whisper', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#audio')
  const el = page.locator('.mf')
  await expect(el.locator('[data-export]')).toBeEnabled()
  const left = el.getByLabel('Start (s)'),
    right = el.getByLabel('End (s)')
  await left.fill('0.25')
  await left.press('Tab')
  await right.fill('1.25')
  await right.press('Tab')
  await expect(el.locator('output')).toHaveText('1.00 s')
  await el.locator('[data-fade]').check()
  await el
    .locator('[type=file]')
    .setInputFiles({ name: 'bad.wav', mimeType: 'audio/wav', buffer: Buffer.from('bad') })
  await expect(el.locator('[role=alert]')).not.toBeEmpty()
  const bytes = await save(page, '.mf [data-export]')
  expect(bytes.length).toBe(44 + bytes.readUInt32LE(24) * 2)
  expect(bytes.readInt16LE(44)).toBe(0)
  expect(bytes.readInt16LE(bytes.length - 2)).toBe(0)
  expect(bytes.subarray(3000, 19000).some((x) => x > 0)).toBe(true)
  await el.locator('[data-hosted]').click()
  await page.locator('#mode').selectOption('JSON')
  const { audio_url } = JSON.parse(await page.getByLabel('Model input JSON').inputValue())
  expect(Buffer.from(audio_url.split(',')[1], 'base64').equals(bytes)).toBe(true)
})
test('phone speech voice and draft survive accent and hosted round trip, cancellation recovers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#speech')
  const el = page.locator('.mf')
  await el.locator('textarea').fill('Morning light.')
  await el.getByLabel('Accent').selectOption('british')
  await expect(page).toHaveURL(/speech\/british/)
  await el.locator('summary').click()
  await el.getByLabel('Voice').selectOption('bf_lily')
  await el.locator('[data-hosted]').click()
  await page.locator('#mode').selectOption('JSON')
  expect(JSON.parse(await page.getByLabel('Model input JSON').inputValue())).toMatchObject({
    voice: 'bf_lily',
    prompt: 'Morning light.',
  })
  await page.getByText('Run in browser', { exact: true }).click()
  await expect(el.locator('textarea')).toHaveValue('Morning light.')
  await expect(el.getByLabel('Voice')).toHaveValue('bf_lily')
  await el.locator('[data-run]').click()
  await el.locator('[data-stop]').click()
  await expect(el.locator('.mf-note')).toContainText('Stopped')
  await el.locator('textarea').fill('')
  await el.locator('[data-run]').click()
  await expect(el.locator('[role=alert]')).toContainText('350')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
test('3D image to GLB to interactive viewer, snapshot, rejected input and reset', async ({ page }) => {
  await page.goto('/#mesh')
  const el = page.locator('.mf')
  await expect(el.locator('.mf-note')).toContainText('triangles', { timeout: 14000 })
  await el.locator('[data-wire]').check()
  await el.locator('[data-wire]').uncheck()
  const bytes = await save(page, '[data-glb]')
  const doc = checkGlb(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength))
  expect(doc.meshes).toHaveLength(1)
  expect(doc.images).toHaveLength(1)
  const file = el.locator('[type=file]')
  await file.setInputFiles({ name: 'relief.glb', mimeType: 'model/gltf-binary', buffer: bytes })
  await expect(el.locator('pre')).toContainText('Binary glTF')
  await expect(el.locator('[data-depth]')).toBeDisabled()
  await file.setInputFiles({ name: 'bad.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('invalid') })
  await expect(el.locator('[role=alert]')).toContainText('glTF')
  const png = await save(page, '[data-shot]')
  expect(png.toString('ascii', 1, 4)).toBe('PNG')
  await el.locator('[data-reset]').click()
  await expect(el.locator('[data-depth]')).toBeEnabled()
  await el.locator('[data-depth]').click()
  await el.locator('[data-stop]').click()
  await expect(el.locator('.mf-note')).toHaveText('Stopped.')
  await el.locator('[data-hosted]').click()
  await expect(page.locator('.attachment-previews img')).toBeVisible()
})

test('setup starts with a model choice and keeps technical setup optional', async ({ page }) => {
  await page.goto('/#setup')
  await expect(page.locator('#automaticChoice')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#token')).toBeHidden()
  await expect(page.locator('#getApp a')).toHaveAttribute(
    'href',
    /^https:\/\/github.com\/imagine-art\/OpenFal\/releases\/latest/,
  )
  await page.locator('#manualChoice').click()
  await expect(page.locator('#ownModels')).toBeVisible()
  await page.locator('#ownModels a[href="#models"]').click()
  await expect(page.locator('#models .result-grid article').first()).toBeVisible()
  await expect(page.locator('body > dialog')).toBeHidden()
})
