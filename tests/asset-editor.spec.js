import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

const input = 'docs/real-runs/zimage.png'
const capture = async (page, state, width) => {
  if (process.env.SCREEN_EDITOR)
    await page.screenshot({
      path: process.env.SCREEN_EDITOR + '/' + state + '-' + width + '.jpg',
      quality: 90,
      fullPage: true,
    })
}
async function checkLayout(page, width, edited) {
  await page.evaluate(() => document.fonts.ready)
  const root = page.locator('.oe-editor')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  const title = await root.locator('h1').boundingBox()
  const sidebar = page.locator('#console .oc-sidebar')
  if (width === 1440) {
    expect((await sidebar.boundingBox()).width).toBe(226)
    expect(title.x).toBe(258)
  } else {
    await expect(sidebar).toBeHidden()
    expect(title.x).toBe(13)
  }
  if (!edited) return
  const preview = await root.locator('.oe-stage').boundingBox()
  const form = await root.locator('form').boundingBox()
  if (width === 1440) {
    expect(form.x).toBeGreaterThan(preview.x + preview.width)
    expect(preview.width).toBeGreaterThan(660)
    expect(form.width).toBeGreaterThan(340)
    expect(form.y + form.height).toBeLessThan(900)
  } else {
    expect(form.y).toBeGreaterThan(preview.y + preview.height)
    expect(form.width).toBe(width - 26)
    expect(preview.width).toBeGreaterThan(310)
    expect(preview.y + preview.height).toBeLessThan(520)
    const footer = await root.locator('.oe-actions').boundingBox()
    expect(footer.y + footer.height).toBeLessThan(844)
  }
  for (const action of await root.locator('button:enabled, a[href]').all()) {
    await action.scrollIntoViewIfNeeded()
    const ok = await action.evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect()
      return (
        height >= 18 &&
        x >= 0 &&
        x + width <= innerWidth &&
        el.contains(document.elementFromPoint(x + width / 2, y + height / 2))
      )
    })
    expect(ok, await action.innerText()).toBe(true)
  }
}
for (const width of [1440, 390]) {
  test(
    'asset editor imports, crops, compares, exports and reopens the same copy at ' + width,
    async ({ page }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await page.route('https://**', (route) => route.abort())
      await page.goto('/#editor')
      const root = page.locator('.oe-editor')
      const picker = root.getByLabel('Upload a picture')
      await expect(root.getByRole('heading', { name: 'Choose a picture to edit' })).toBeVisible()
      await checkLayout(page, width, false)
      await capture(page, 'empty', width)
      await picker.setInputFiles({ name: 'bad.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
      await expect(page.locator('.oc-message')).toContainText('cannot be read')
      await expect(root.locator('form')).toHaveCount(0)
      const [file] = await Promise.all([
        page.waitForEvent('filechooser'),
        root.getByText('Choose a file').click(),
      ])
      await file.setFiles(input)
      await expect(page).toHaveURL(/#editor\/.+/)
      const original = page.url()
      const preview = root.locator('.oe-stage img')
      const source = 'data:image/png;base64,' + (await readFile(input)).toString('base64')
      await expect(root.locator('.oe-size')).toHaveText('768 × 768 px')
      expect((await preview.getAttribute('src')) === source).toBe(true)
      const save = root.getByRole('button', { name: 'Save a copy' })
      const download = root.locator('[download]')
      const apply = root.getByRole('button', { name: 'Apply' })
      await expect(save).toBeDisabled()
      await expect(download).not.toHaveAttribute('href', /.+/)
      const cutout = root.getByRole('checkbox')
      await cutout.check()
      await expect(root.getByText(/downloads a model from Google/)).toBeVisible()
      await cutout.uncheck()
      await root.getByLabel('Output width').fill('480')
      await root.getByLabel('Crop').selectOption('4:5')
      await root.getByLabel('Contrast').press('ArrowRight')
      await expect(root.getByText('101%')).toBeVisible()
      await apply.click()
      await expect(save).toBeEnabled()
      await expect(root.locator('.oe-size')).toHaveText('480 × 600 px')
      const result = await preview.getAttribute('src')
      expect(result === source).toBe(false)
      await root.getByRole('button', { name: 'Original' }).click()
      await expect(root.locator('.oe-size')).toHaveText('768 × 768 px')
      expect((await preview.getAttribute('src')) === source).toBe(true)
      await root.getByRole('button', { name: 'Edited' }).click()
      await expect(root.locator('.oe-size')).toHaveText('480 × 600 px')
      await checkLayout(page, width, true)
      await page.evaluate(() => window.scrollTo(0, 0))
      await capture(page, 'edited', width)
      const [saved] = await Promise.all([page.waitForEvent('download'), download.click()])
      expect(saved.suggestedFilename()).toBe('Edit-zimage.png')
      const bytes = await readFile(await saved.path())
      expect(bytes.readUInt32BE(16)).toBe(480)
      expect(bytes.readUInt32BE(20)).toBe(600)
      expect(bytes.toString('base64') === result.split(',')[1]).toBe(true)
      await root.getByLabel('Output width').fill('500')
      await expect(save).toBeDisabled()
      await expect(download).not.toHaveAttribute('href', /.+/)
      await root.getByRole('button', { name: 'Reset' }).click()
      await expect(root.getByLabel('Output width')).toHaveValue('1024')
      await expect(root.getByLabel('Crop')).toHaveValue('')
      await expect(root.getByLabel('Contrast')).toHaveValue('100')
      await root.getByLabel('Output width').fill('480')
      await root.getByLabel('Crop').selectOption('4:5')
      await root.getByLabel('Contrast').press('ArrowRight')
      await apply.click()
      await save.click()
      const details = page.locator('.oc-detail')
      await expect(details.getByText('Originals', { exact: true })).toBeVisible()
      await page.reload()
      await details.getByText('Edit', { exact: true }).click()
      await expect(root.locator('.oe-size')).toHaveText('480 × 600 px')
      expect((await preview.getAttribute('src')) === result).toBe(true)
      await root.getByLabel('Source').selectOption(original.split('/').pop())
      await expect(page).toHaveURL(original)
      await page.reload()
      await expect(root.locator('.oe-size')).toHaveText('768 × 768 px')
      expect((await preview.getAttribute('src')) === source).toBe(true)
      await page.goto('/#editor/unavailable')
      await expect(root.getByRole('heading', { name: 'This picture is unavailable' })).toBeVisible()
      await expect(preview).toHaveCount(0)
      await root.getByText('Browse Assets', { exact: false }).click()
      await expect(page.locator('.oc-grid button')).toHaveCount(2)
      expect(errors).toEqual([])
    },
  )
}

test('dropping an image and deleting the source in another tab keeps the download but prevents orphaned copies', async ({
  page,
  context,
}) => {
  await context.route('https://**', (route) => route.abort())
  await page.goto('/#editor')
  const root = page.locator('.oe-editor')
  const drag = await page.evaluateHandle(async (src) => {
    const blob = await (await fetch(src)).blob()
    const transfer = new DataTransfer()
    transfer.items.add(new File([blob], 'dunes.jpg', { type: 'image/jpeg' }))
    return transfer
  }, './studio-art/amber-dunes.jpg')
  await root.dispatchEvent('drop', { dataTransfer: drag })
  await expect(page).toHaveURL(/#editor\/.+/)
  await root.getByLabel('Output width').fill('256')
  await root.getByLabel('Crop').selectOption('1:1')
  await root.getByRole('button', { name: 'Apply' }).click()
  await expect(root.locator('.oe-size')).toHaveText('256 × 256 px')
  const other = await context.newPage()
  await other.goto(page.url().replace('#editor/', '#assets/'))
  other.once('dialog', (d) => d.accept())
  await other.locator('.oc-detail').getByText('Delete', { exact: true }).click()
  await expect(other.locator('.oc-detail')).toHaveCount(0)
  await root.getByText('Save a copy').click()
  await expect(page.locator('.oc-message')).toContainText('removed from Assets')
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    root.getByRole('link', { name: 'Download PNG' }).click(),
  ])
  expect(file.suggestedFilename()).toBe('Edit-dunes.png')
  const bytes = await readFile(await file.path())
  expect(bytes.readUInt32BE(16)).toBe(256)
  await page.reload()
  await expect(root.getByText('This picture is unavailable')).toBeVisible()
  await other.reload()
  await expect(other.locator('.oa-library')).toContainText('No images here yet')
})
