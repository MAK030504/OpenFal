import { test, expect } from '@playwright/test'

const selectors = [
  '#home',
  '.fal-band',
  '.fal-products',
  '.fal-discover',
  '.fal-reasons',
  '.fal-business',
  '.fal-stories',
  '.fal-directory',
]
const positions = {
  1440: [0, 800, 988, 1899, 2939, 4144, 5404, 6662],
  390: [0, 700, 870, 1685, 2707, 4232, 5392, 6889],
}
for (const width of [1440, 390])
  test('home section order, actions and keyboard at ' + width, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('https://**', (r) => r.abort())
    await page.goto('/#home')
    await page.locator('.fal-switch button').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    const actual = await page.evaluate(
      (list) =>
        list.map((q) => {
          const rect = document.querySelector(q).getBoundingClientRect()
          return [Math.round(rect.y), Math.round(rect.width)]
        }),
      selectors,
    )
    for (const [index, [y, w]] of actual.entries()) {
      expect(Math.abs(y - positions[width][index]), selectors[index]).toBeLessThanOrEqual(3)
      expect(w).toBe(width)
    }
    const title = await page.locator('#home h1').boundingBox()
    expect(Math.abs(title.y - (width === 390 ? 215 : 298))).toBeLessThan(3)
    await expect(page.locator('#home')).toHaveCSS('background-color', 'rgb(64, 55, 0)')
    await expect(page.locator('.fal-directory')).toHaveCSS('background-color', 'rgb(255, 196, 216)')
    await expect(page.locator('.fal-benefits article')).toHaveCount(4)
    await expect(page.locator('.fal-business > a')).toHaveCount(4)
    await expect(page.locator('.fal-cases > a')).toHaveCount(3)
    await expect(page.locator('.fal-directory > div')).toHaveCount(7)
    if (process.env.SCREEN_REVIEW) {
      await page.evaluate(async () => {
        await Promise.all(
          [...document.querySelectorAll('.fal-front img')].map((el) => {
            el.loading = 'eager'
            return el.decode()
          }),
        )
      })
      await page.screenshot({ path: 'docs/review/home-' + width + '.jpg', fullPage: true, quality: 80 })
    }
    await page.locator('.fal-switch button').first().focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.locator('.fal-panel a')).toHaveAttribute('href', '#infrastructure')
    await page.keyboard.press('End')
    await expect(page.locator('.fal-panel a')).toHaveAttribute('href', '#playground/comfyui')
    await page.keyboard.press('Home')
    await expect(page.locator('.fal-panel a')).toHaveAttribute('href', '#explore')
    const sections = page.locator('.fal-groups button')
    await expect(sections).toHaveCount(6)
    for (const b of await sections.all()) {
      await b.click()
      await expect(b).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.fal-cards a').first()).toHaveAttribute('href', /^#detail\//)
      const img = page.locator('.fal-cards img').first()
      await expect(img).toHaveAttribute('src', /^\.\/studio-art\//)
      await img.evaluate((e) => {
        e.loading = 'eager'
        return e.decode()
      })
    }
    const card = page.locator('.fal-cards a').first()
    await page.locator('.fal-window').scrollIntoViewIfNeeded()
    const x = (await card.boundingBox()).x
    await page.getByRole('button', { name: 'Next models' }).click()
    await expect.poll(async () => Math.abs((await card.boundingBox()).x - x)).toBeGreaterThan(60)
    await page.getByRole('button', { name: 'Previous models' }).click()
    const advanced = page.locator('.fal-benefits details')
    const request = advanced.locator('pre')
    await expect(request).toBeHidden()
    expect(await page.locator('body').innerText()).not.toMatch(/127\.0\.0\.1|STUDIO_TOKEN|npm ci/)
    await advanced.locator('summary').focus()
    await page.keyboard.press('Enter')
    await expect(request).toBeVisible()
    await expect(request).toContainText('curl http://127.0.0.1:8789/generate')
    await expect(request).toContainText('$STUDIO_TOKEN')
    expect(await request.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await context.grantPermissions(['clipboard-write', 'clipboard-read'])
    await page.getByRole('button', { name: 'Copy request' }).click()
    await expect(page.locator('.fal-benefits pre')).toHaveText(
      await page.evaluate(() => navigator.clipboard.readText()),
    )
    await advanced.locator('summary').click()
    await expect(request).toBeHidden()
    await page.locator('.fal-directory a[href="#models/lab=meta"]').click()
    await expect(page.locator('#models')).toBeVisible()
    await page.goBack()
    await expect(page.locator('#home')).toBeVisible()
  })
