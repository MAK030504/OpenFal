import { test, expect } from '@playwright/test'

const layouts = {
  'image-upscaler': [
    [1126, 4440, 5341, 6127, 6761, 7611, 10031],
    [1138, 3800, 4769, 5886, 6382, 6960, 10626],
    7,
    '197, 233, 255',
  ],
  'background-remover': [
    [1126, 4440, 5341, 6127, 6761, 7611, 10031],
    [1138, 3868, 4852, 5970, 6465, 7080, 10747],
    7,
    '213, 187, 255',
  ],
  'image-extender': [
    [1126, 4440, 5341, 6128, 6762, 7776, 10197],
    [1196, 3877, 4861, 5979, 6489, 7245, 10911],
    10,
    '255, 196, 216',
  ],
  'resize-image': [
    [1151, 4465, 5341, 6197, 6900, 7859, 10280],
    [1158, 3843, 4812, 5959, 6483, 7163, 10829],
    9,
    '241, 255, 210',
  ],
}
for (const [slug, [desktop, mobile, count, color]] of Object.entries(layouts))
  for (const width of [1440, 390]) {
    test(slug + ' working editor and complete guide at ' + width, async ({ page }) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.route('https://**', (r) => r.abort())
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/#tools/' + slug)
      const root = page.locator('.ft-picture')
      await expect(root.locator('.ft-example')).toHaveCount(4)
      await expect(root.locator('.ft-steps article')).toHaveCount(3)
      await expect(root.locator('.ft-tips article')).toHaveCount(4)
      await expect(root.locator('.ft-faq details')).toHaveCount(count)
      await expect(root.locator('.ft-tips')).toHaveCSS('background-color', 'rgb(' + color + ')')
      await expect(root.locator('.ft-related')).toHaveCSS('background-color', 'rgb(' + color + ')')
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all(
          [...document.querySelectorAll('.ft-photo-guide img')].map((img) => {
            img.loading = 'eager'
            return img.decode()
          }),
        )
      })
      await expect(root.locator('.ft-photo img[alt=Processed]')).toBeVisible({ timeout: 15000 })
      const links = await root
        .locator('.ft-related .ft-cards a')
        .evaluateAll((items) => items.map((e) => e.hash))
      expect(new Set(links).size).toBe(15)
      expect(links).not.toContain('#tools/' + slug)
      const dims = await page.evaluate(() => {
        const box = (selector) => {
          const r = document.querySelector(selector).getBoundingClientRect()
          return [r.x, r.y, r.width, r.height].map(Math.round)
        }
        return {
          title: box('.ft-picture h1'),
          preview: box('.ft-photo'),
          picker: box('.ft-pick'),
          scroll: document.documentElement.scrollWidth,
          sections: [
            '.ft-examples',
            '.ft-steps',
            '.ft-tips',
            '.ft-development',
            '.ft-faq',
            '.ft-related',
            '#public-pages .fal-directory',
          ].map((q) => box(q)[1]),
        }
      })
      expect(dims.scroll).toBe(width)
      expect(Math.abs(dims.title[1] - (width === 390 ? 217 : 288))).toBeLessThanOrEqual(3)
      const extra =
        slug === 'resize-image'
          ? width === 390
            ? 20
            : 25
          : slug === 'image-extender' && width === 390
            ? 58
            : 0
      expect(Math.abs(dims.preview[1] - (width === 390 ? 709 : 583) - extra)).toBeLessThanOrEqual(3)
      expect(Math.abs(dims.picker[1] - (width === 390 ? 430 : 596) - extra)).toBeLessThanOrEqual(3)
      for (const [index, y] of (width === 390 ? mobile : desktop).entries())
        expect(Math.abs(dims.sections[index] - y), JSON.stringify(dims)).toBeLessThanOrEqual(6)
      if (process.env.SCREEN_REVIEW)
        await page.screenshot({
          path: 'docs/review/' + slug + '-' + width + '.jpg',
          fullPage: true,
          quality: 74,
        })
      if (slug === 'background-remover') {
        await root.getByRole('button', { name: 'Play demo' }).click()
        await expect(root.locator('.ft-photo')).toHaveClass(/ft-animating/)
        await root.getByRole('button', { name: 'Pause demo' }).click()
        await expect(root.locator('.ft-photo')).not.toHaveClass(/ft-animating/)
      }
      if (slug !== 'resize-image') {
        const slider = root.locator('img-comparison-slider').first()
        await slider.focus()
        await page.keyboard.down('ArrowRight')
        await expect.poll(() => slider.evaluate((el) => Number(el.value))).toBeGreaterThan(50)
        await page.keyboard.up('ArrowRight')
      }
      const question = root.locator('.ft-faq summary').last()
      await question.click()
      await expect(question.locator('+p')).toBeVisible()
      await question.press('Enter')
      await expect(question.locator('+p')).toBeHidden()
      const file = await root
        .locator('.ft-example img')
        .first()
        .evaluate((img) => img.src.split('/').pop().replace('.avif', '.jpg'))
      await root.locator('.ft-compare button').first().click()
      await expect(root.locator('.ft-work [role=status]')).toContainText(file)
      await expect(root.locator('.ft-settings')).toBeVisible()
      await expect(root.locator('.ft-go')).toBeEnabled()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await root.locator('.ft-development a').first().click()
      await expect(page.locator('#workflows')).toBeVisible()
      expect(errors).toEqual([])
    })
  }
