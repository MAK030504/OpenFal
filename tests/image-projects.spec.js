import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function compareDownload(page, link, result) {
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
  const bytes = await readFile(await download.path())
  expect(bytes.toString('base64') === result.split(',')[1]).toBe(true)
  return bytes
}

for (const width of [1440, 390]) {
  test('Image tools restore settings, comparison, pixels and redo after closing at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.route('https://**', (route) => route.abort())
    await page.goto('/#editor')
    const editor = page.locator('.oe-editor')
    await editor.getByLabel('Upload a picture').setInputFiles('web/public/portrait.jpg')
    await editor.getByLabel('Output width').fill('320')
    await editor.getByLabel('Crop').selectOption('4:5')
    await editor.getByLabel('Contrast').fill('140')
    await editor.getByRole('button', { name: 'Apply' }).click()
    await expect(editor.locator('.oe-size')).toHaveText('320 × 400 px')
    const image = editor.locator('.oe-stage img')
    const edited = await image.getAttribute('src')
    await editor.getByRole('button', { name: 'Original' }).click()
    const original = await image.getAttribute('src')
    expect(edited === original).toBe(false)
    await editor.getByRole('button', { name: 'Reset' }).click()
    await editor.getByRole('button', { name: 'Undo' }).click()
    await editor.getByRole('button', { name: 'Save project' }).click()
    await expect(page.locator('.oc-message')).toContainText('Project saved')
    await editor.getByText('Assets', { exact: true }).click()
    await expect(page.locator('.oa-library')).toBeVisible()
    await page.reload()
    await page.goto('/#editor')
    await expect(editor.getByLabel('Output width')).toHaveValue('320')
    await expect(editor.getByLabel('Contrast')).toHaveValue('140')
    await expect(editor.getByLabel('Crop')).toHaveValue('4:5')
    expect((await image.getAttribute('src')) === original).toBe(true)
    await editor.getByRole('button', { name: 'Redo' }).click()
    await expect(editor.getByLabel('Output width')).toHaveValue('1024')
    await expect(editor.locator('[download]')).not.toHaveAttribute('href', /.+/)
    await page.keyboard.press('Control+z')
    await editor.getByRole('button', { name: 'Edited' }).click()
    await expect(editor.locator('.oe-size')).toHaveText('320 × 400 px')
    expect((await image.getAttribute('src')) === edited).toBe(true)
    const bytes = await compareDownload(page, editor.locator('[download]'), edited)
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([320, 400])
  })
}
