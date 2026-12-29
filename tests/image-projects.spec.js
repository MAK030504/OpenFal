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

async function bands(page) {
  const data = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 160, height: 80 })
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#ff0000'
    ctx.fillRect(0, 0, 80, 80)
    ctx.fillStyle = '#00ff00'
    ctx.fillRect(80, 0, 80, 80)
    return canvas.toDataURL().split(',')[1]
  })
  return { name: 'bands.png', mimeType: 'image/png', buffer: Buffer.from(data, 'base64') }
}

async function checkPixels(work, dimensions, left, right) {
  const values = await work.locator('img[alt=Processed]').evaluate(async (image) => {
    await image.decode()
    const width = image.naturalWidth, height = image.naturalHeight
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixel = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data)
    return [[width, height], pixel(5, 5), pixel(width - 5, height / 2)]
  })
  expect(values).toEqual([dimensions, left, right])
}

async function saveAndReopen(page, work, name) {
  const original = await work.locator('img[alt=Original]').getAttribute('src')
  const result = await work.locator('img[alt=Processed]').getAttribute('src')
  expect(result === original).toBe(false)
  const divider = work.getByLabel('Compare with original')
  await divider.fill('35')
  await work.getByText('Back to editing').click()
  await expect(work.locator('a[download]')).toBeHidden()
  await work.getByRole('button', { name: 'Undo' }).click()
  await expect(divider).toHaveValue('35')
  const projects = work.getByRole('button', { name: 'Projects', exact: true })
  await projects.click()
  await work.getByLabel('Project name').fill(name)
  await work.getByRole('button', { name: 'Save project' }).click()
  await expect(work.getByRole('status')).toContainText('Saved')
  await page.reload()
  await projects.click()
  const select = work.getByLabel('Saved projects')
  await select.selectOption(name)
  await work.getByRole('button', { name: 'Open project' }).click()
  await expect(work.getByRole('status')).toContainText('Opened')
  await work.getByRole('button', { name: 'Redo' }).click()
  await expect(work.locator('a[download]')).toBeHidden()
  await work.getByRole('button', { name: 'Undo' }).click()
  await expect(divider).toHaveValue('35')
  expect((await work.locator('img[alt=Original]').getAttribute('src')) === original).toBe(true)
  expect((await work.locator('img[alt=Processed]').getAttribute('src')) === result).toBe(true)
  const bytes = await compareDownload(page, work.locator('a[download]'), result)
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width)
}

for (const tool of ['resize-image', 'image-extender', 'image-upscaler']) {
  test(tool + ' saves an editable project, reopens the undo point and exports changed pixels', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.route('https://**', (route) => route.abort())
    await page.goto('/#tools/' + tool)
    const work = page.locator('.ft-work')
    await work.getByLabel('Upload image').setInputFiles(await bands(page))
    await expect(work.getByRole('status')).toContainText('bands.png')
    const green = [0, 255, 0, 255], red = [255, 0, 0, 255]
    let dimensions, first
    if (tool === 'resize-image') {
      await work.getByLabel('Width').fill('80')
      await work.getByLabel('Height').fill('80')
      await work.getByLabel('Zoom').fill('200')
      await work.getByLabel('Horizontal position').fill('100')
      await work.getByLabel('Vertical position').fill('25')
      dimensions = [80, 80]
      first = green
    } else if (tool === 'image-extender') {
      await work.getByLabel('Width').fill('160')
      await work.getByLabel('Height').fill('160')
      await work.getByLabel('Fill').selectOption('Color')
      await work.getByLabel('Background').fill('#355fea')
      await work.getByLabel('Vertical position').fill('75')
      dimensions = [160, 160]
      first = [53, 95, 234, 255]
    } else {
      await work.getByLabel('Scale and engine').selectOption('3')
      dimensions = [480, 240]
      first = red
    }
    await work.getByRole('button', { name: 'Apply' }).click()
    await expect(work.getByRole('status')).toContainText('Ready')
    await saveAndReopen(page, work, 'Two colors')
    await checkPixels(work, dimensions, first, green)
    if (tool === 'resize-image') {
      await expect(work.getByLabel('Zoom')).toHaveValue('200')
      await expect(work.getByLabel('Horizontal position')).toHaveValue('100')
      await expect(work.getByLabel('Vertical position')).toHaveValue('25')
    } else if (tool === 'image-extender') {
      await expect(work.getByLabel('Fill')).toHaveValue('Color')
      await expect(work.getByLabel('Background')).toHaveValue('#355fea')
      await expect(work.getByLabel('Vertical position')).toHaveValue('75')
    } else {
      await expect(work.getByLabel('Scale and engine')).toHaveValue('3')
    }
    page.once('dialog', (dialog) => dialog.accept())
    await work.getByRole('button', { name: 'Delete saved copy' }).click()
    await expect(work.getByRole('status')).toContainText('Deleted')
    await checkPixels(work, dimensions, first, green)
  })
}

test('background removal saves actual transparent pixels and reopens offline without another inference', async ({ page }) => {
  test.setTimeout(90000)
  if (process.env.OPENFAL_U2NET)
    await page.context().route('**/__models/u2net/u2netp.onnx', (route) => route.fulfill({ path: process.env.OPENFAL_U2NET }))
  await page.goto('/#tools/background-remover')
  const work = page.locator('.ft-work')
  await work.getByLabel('Upload image').setInputFiles('web/public/studio-art/product-shot.jpg')
  await expect(work.getByRole('status')).toContainText('product-shot.jpg')
  await work.getByLabel('Edge trim').fill('10')
  await work.getByRole('button', { name: 'Apply' }).click()
  await expect(work.getByRole('status')).toContainText('Ready', { timeout: 60000 })
  await page.context().route('**/u2netp.onnx', (route) => route.abort())
  await page.context().route('https://**', (route) => route.abort())
  await saveAndReopen(page, work, 'Product cutout')
  await expect(work.getByLabel('Edge trim')).toHaveValue('10')
  const hasMask = await work.locator('img[alt=Processed]').evaluate(async (image) => {
    await image.decode()
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 })
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, 256, 256)
    const channels = ctx.getImageData(0, 0, 256, 256).data
    const alpha = channels.filter((_, i) => i % 4 === 3)
    return alpha.some((v) => v < 8) && alpha.some((v) => v > 247)
  })
  expect(hasMask).toBe(true)
})
