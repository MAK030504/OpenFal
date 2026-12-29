import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

for (const width of [390, 1440]) {
  test('compare real local crops, reopen an edited draft and export all files at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('https://**', (request) => request.abort())
    await page.goto('/#sandbox')
    const root = page.locator('#sandbox')
    const photo = root.getByAltText('Input 1')
    const undo = root.getByRole('button', { name: 'Undo', exact: true })
    const redo = root.getByRole('button', { name: 'Redo', exact: true })
    const dialog = root.getByRole('dialog')
    const zoom = dialog.getByLabel('Zoom (%)').first()
    await root.getByLabel('Task').selectOption({ label: 'Color and crop' })
    await root.getByLabel('Input images').setInputFiles('web/public/portrait.jpg')
    await expect(photo).toBeVisible()
    const original = await photo.getAttribute('src')
    await undo.click()
    await expect(photo).toHaveCount(0)
    await redo.click()
    await expect(photo).toHaveAttribute('src', original)
    await root.getByLabel('Comparison caption').fill('Portrait study')
    await root.getByLabel('Aspect ratio').selectOption('9:16')
    await root.getByText('Crop settings').click()
    await zoom.fill('160')
    await dialog.getByText('Apply settings').click()
    await undo.click()
    await root.getByText('Crop settings').click()
    await expect(zoom).toHaveValue('')
    await dialog.getByText('Cancel').click()
    await redo.click()
    await root.getByText('Save draft').click()
    await expect(root.getByRole('status')).toContainText('Draft saved')
    await page.reload()
    await expect(photo).toHaveAttribute('src', original)
    await expect(root.getByLabel('Aspect ratio')).toHaveValue('9:16')
    await expect(root.getByLabel('Comparison caption')).toHaveValue('Portrait study')
    await undo.click()
    await root.getByText('Crop settings').click()
    await expect(zoom).toHaveValue('')
    await dialog.getByText('Cancel').click()
    await redo.click()
    await root.getByText('Crop settings').click()
    await expect(zoom).toHaveValue('160')
    await dialog.getByText('Cancel').click()
    await root.getByText('Apply edits').click()
    await expect(root.getByRole('status')).toContainText('2 of 2 completed')
    const results = await root.locator('.sb-tile img').evaluateAll((images) => images.map((img) => img.src))
    expect(results).toHaveLength(2)
    expect(results[0]).not.toBe(results[1])
    const download = page.waitForEvent('download')
    page.once('dialog', (dialog) => dialog.accept())
    await root.getByText('Save gallery').click()
    const files = unzipSync(await readFile(await (await download).path()))
    expect(Buffer.from(files['input-1.jpg'])).toEqual(await readFile('web/public/portrait.jpg'))
    const settings = JSON.parse(strFromU8(files['settings.json']))
    expect(settings).toMatchObject({
      prompt: 'Portrait study',
      ratio: '9:16',
      references: ['input-1.jpg'],
      settings: { 'look:Monochrome': { zoom: 160 } },
    })
    for (const [index, url] of results.entries()) {
      const pixels = Buffer.from(files['output-' + (index + 1) + '.png'])
      expect(pixels).toEqual(Buffer.from(url.split(',')[1], 'base64'))
      expect([pixels.readUInt32BE(16), pixels.readUInt32BE(20)]).toEqual([576, 1024])
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}
