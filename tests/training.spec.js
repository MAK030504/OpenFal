import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { unzipSync, strFromU8 } from 'fflate'

test('edit, undo, restore, export and delete the dataset without uploading private pictures', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const uploads = []
  page.on('request', (request) => { if (request.method() === 'POST') uploads.push(request.url()) })
  await page.goto('/#training')
  await page.getByRole('button', { name: 'Try sample landscapes' }).click()
  await expect(page.getByLabel('Caption')).toHaveCount(3)
  await page.getByLabel('Trigger word').fill('MY_ART')
  await page.getByLabel('Caption').first().fill('Distant hills')
  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(page.getByLabel('Caption').first()).not.toHaveValue('Distant hills')
  await page.getByRole('button', { name: 'Redo', exact: true }).click()
  await page.reload()
  await expect(page.getByLabel('Caption').first()).toHaveValue('Distant hills')
  const next = page.waitForEvent('download')
  await page.getByRole('button', { name: /Export dataset/ }).click()
  const files = unzipSync(await readFile(await (await next).path()))
  expect(Object.entries(files).some(([name, file]) => name.endsWith('.txt') && strFromU8(file) === 'MY_ART Distant hills')).toBe(true)
  await page.getByLabel('Base model').selectOption('local')
  await expect(page.getByText('Check this Mac', {exact: true})).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete dataset' }).click()
  await page.reload()
  await expect(page.getByLabel('Caption')).toHaveCount(0)
  await expect(page.getByText('Include image')).toHaveCount(3)
  expect(uploads).toEqual([])
})
