import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

for (const width of [1440, 390]) {
  test(
    'Colab uses the permissive model, rejects damaged video and keeps good clips at ' + width,
    async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.route('https://**', (r) => r.abort())
      await page.setViewportSize({ width, height: width === 390 ? 844 : 1000 })
      await page.goto('/#colab')
      const root = page.locator('#colab')
      const model = root.getByLabel('Notebook model')
      await expect(model).toHaveValue('Z-Image Turbo')
      await expect(root).toContainText('12.17 GB')
      await expect(root).toContainText('Apache-2.0')
      await model.selectOption('SDXL Base 1.0')
      await expect(root).toContainText('use restrictions')
      await root.locator('a[href="#sandbox"]').click()
      await page.getByLabel('Shared prompt').fill('Hills after snow')
      await page.locator('#sandbox a[href="#colab"]').click()
      await expect(model).toHaveValue('Z-Image Turbo')
      const received = page.waitForEvent('download')
      await root.getByText('Download notebook').click()
      const nb = JSON.parse(await readFile(await (await received).path()))
      expect(nb.cells[1].source[1]).toContain('model = "Z-Image Turbo"')
      expect(nb.cells[3].source[1]).toContain('"Hills after snow"')
      const upload = root.getByLabel('Import Colab result')
      const library = root.locator('.cb-library')
      await upload.setInputFiles({
        name: 'broken.mp4',
        mimeType: 'video/mp4',
        buffer: Buffer.from('broken'),
      })
      await expect(library.getByRole('status')).toContainText('Try another video')
      await expect(root.locator('video')).toHaveCount(0)
      const original = await readFile('docs/real-runs/story.mp4')
      await upload.setInputFiles({
        name: 'story.mp4',
        mimeType: 'video/mp4',
        buffer: original,
      })
      await expect(library.getByRole('status')).toContainText('Video saved')
      await expect(library.locator('video')).toHaveJSProperty('readyState', 4)
      const fits = () =>
        expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await fits()
      if (process.env.CAPTURE_COLAB)
        await root.screenshot({
          path: 'docs/colab/library-' + width + '.jpg',
          quality: 83,
        })
      await page.reload()
      await root.getByRole('button', { name: /story\.mp4/ }).click()
      const mp4 = page.waitForEvent('download')
      await root.getByText('Download MP4').click()
      const bytes = await readFile(await (await mp4).path())
      expect(bytes.equals(original)).toBe(true)
      await expect(library.locator('video')).toHaveJSProperty('readyState', 4)
      await root.getByText('Save frame to Assets').click()
      await expect(page).toHaveURL(/#assets\//)
      await expect(page.getByRole('img', { name: 'story.mp4 · 0.00s.png' }).last()).toBeVisible()
      await page.goto('/#colab')
      await library.getByText('Remove', { exact: true }).click()
      await library.getByText('Cancel', { exact: true }).click()
      await expect(library.locator('video')).toBeVisible()
      await library.getByText('Remove', { exact: true }).click()
      await library.getByText('Confirm removal').click()
      await expect(library.getByRole('status')).toContainText('Removed')
      await page.reload()
      await expect(upload).toBeEnabled()
      await expect(library).not.toContainText('story.mp4')
      await fits()
      expect(errors).toEqual([])
    },
  )
}
