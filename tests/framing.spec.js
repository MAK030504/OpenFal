import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
for (const width of [1440, 390])
  test('drag a crop, zoom and save exact JPEG and WebP bytes at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('https://**', (r) => r.abort())
    await page.goto('/#tools/resize-image')
    const work = page.locator('.ft-work')
    await work.getByLabel('Upload image').setInputFiles('docs/real-runs/subjects/portrait.jpg')
    await expect(work.getByRole('status')).toContainText('portrait.jpg')
    await work.getByLabel('Preset').selectOption('1280×720')
    await work.getByLabel('Zoom').focus()
    await work.getByLabel('Zoom').press('End')
    await expect(work.locator('.ft-readout')).toContainText('400%')
    const crop = work.locator('cropper-selection')
    await expect(crop).toBeVisible()
    await crop.scrollIntoViewIfNeeded()
    const rect = await crop.boundingBox()
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + 35, y + 40, { steps: 8 })
    await page.mouse.up()
    expect(Number(await work.getByLabel('Horizontal position').inputValue())).toBeGreaterThan(50)
    expect(Number(await work.getByLabel('Vertical position').inputValue())).toBeGreaterThan(50)
    for (const [format, extension] of [
      ['jpeg', 'jpg'],
      ['webp', 'webp'],
    ]) {
      await work.getByLabel('File type').selectOption(format)
      const quality = work.getByLabel('Quality')
      await quality.focus()
      await quality.press('ArrowLeft')
      await expect(work.locator('.ft-readout')).toContainText('Quality ' + (await quality.inputValue()))
      await work.getByText('Apply', { exact: true }).click()
      await expect(work.getByRole('status')).toContainText('Ready')
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        work.locator('a[download]').click(),
      ])
      const bytes = await readFile(await download.path())
      expect(download.suggestedFilename()).toBe('openfal.' + extension)
      if (format === 'jpeg') expect(bytes.readUInt16BE(0)).toBe(0xffd8)
      else expect(bytes.toString('ascii', 8, 12)).toBe('WEBP')
      await expect(work.locator('.ft-readout')).toHaveText(
        '1280 × 720 px · ' + bytes.length.toLocaleString('en-US') + ' bytes',
      )
      expect(
        await work.locator('img[alt=Processed]').evaluate(async (img) => {
          await img.decode()
          return [img.naturalWidth, img.naturalHeight]
        }),
      ).toEqual([1280, 720])
      await work.getByText('Back to editing').click()
      await expect(crop).toBeVisible()
      await expect(work.getByLabel('Zoom')).toHaveValue('400')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  })
