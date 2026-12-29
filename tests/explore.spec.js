import { writeFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
for (const width of [1440, 390])
  test(
    'All Explore shelves, labs, keyboard paging, search and quick models at ' + width,
    async ({ page, context }) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await context.grantPermissions(['clipboard-read', 'clipboard-write'])
      await page.route('https://**', (r) => r.abort())
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/#explore')
      const block = page.locator('#collections .model-block')
      await expect(block).toHaveCount(32)
      await page.evaluate(() => document.fonts.ready)
      await expect(page.locator('#collections .lab-links a')).toHaveCount(22)
      await expect(page.locator('#slides button')).toHaveCount(8)
      await expect(page.locator('#explore .catalog-footer')).toBeVisible()
      const dims = await page.evaluate(() => {
        const box = (q) => {
          const { x, y, width, height } = document.querySelector(q).getBoundingClientRect()
          return [x, y, width, height].map(Math.round)
        }
        return {
          page: document.documentElement.scrollWidth,
          hero: box('#hero'),
          search: box('#explore .finder'),
          first: box('#collections article'),
          rails: [...document.querySelectorAll('.shelf-cards')].map(
            (s) => new Set([...s.children].map((e) => e.offsetTop)).size,
          ),
        }
      })
      expect(dims.page).toBe(width)
      expect(dims.rails).toEqual(Array(32).fill(1))
      expect(dims.hero).toEqual(width === 390 ? [0, 104, 390, 400] : [0, 80, 1440, 480])
      expect(dims.search).toEqual(width === 390 ? [16, 520, 358, 50] : [32, 584, 1376, 62])
      const bounds = width === 390 ? [18, 733, 283, 327] : [34, 815, 325, 351]
      for (const [i, b] of bounds.entries())
        expect(Math.abs(dims.first[i] - b), JSON.stringify(dims)).toBeLessThanOrEqual(2)
      if (process.env.SCREEN_REVIEW) {
        await page.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll('#collections img')].map((img) => {
              img.loading = 'eager'
              return img.decode()
            }),
          ),
        )
        // Stay inside Chromium's 16,384 pixel capture surface at both widths.
        const session = await context.newCDPSession(page)
        const height = await page.evaluate(() => document.body.scrollHeight)
        const shot = await session.send('Page.captureScreenshot', {
          format: 'jpeg',
          quality: 84,
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width, height, scale: 0.76 },
        })
        await writeFile('docs/review/explore-' + width + '.jpg', Buffer.from(shot.data, 'base64'))
        await session.detach()
      }
      const rail = block.first()
      const first = rail.locator('article').first()
      const anchor = first.locator('.modelcard')
      const id = await anchor.getAttribute('title')
      await first.locator('.copy-id').click()
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(id)
      await anchor.focus()
      await anchor.press('ArrowRight')
      await expect.poll(async () => (await first.boundingBox()).x).toBeLessThan(0)
      await page.keyboard.press('ArrowLeft')
      await expect.poll(async () => Math.round((await first.boundingBox()).x)).toBe(bounds[0])
      if (width === 390) {
        await rail.locator('[data-next]').click()
        await expect(rail.locator('[data-prev]')).toBeEnabled()
        await rail.locator('[data-prev]').click()
      } else {
        await page.getByLabel('Models per section').selectOption('12')
        await expect(rail.locator('article')).toHaveCount(12)
        await expect(block.nth(1).locator('article')).toHaveCount(3)
        await page.locator('#market-links summary').last().click()
        await expect(page.locator('#market-links a[href="#release-notes"]')).toBeVisible()
        await expect(page.locator('#market-links .catalog-nav a[href="#models"]')).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.locator('#market-links .catalog-nav a[href="#models"]')).toBeHidden()
        await expect(page.locator('#market-links a[href="#release-notes"]')).toBeHidden()
      }
      await page.locator('#slides button').nth(1).click()
      await expect(page.locator('#slides button').nth(1)).toHaveAttribute('aria-pressed', 'true')
      expect(await page.locator('#see').getAttribute('href')).toBe(
        (await page.locator('#try').getAttribute('href')) + '/api',
      )
      await page.locator('#search').fill('schnell')
      await expect(block.first()).toBeHidden()
      await expect(page.locator('#quick-models')).toHaveJSProperty('open', true)
      await page.locator('#search').press('Enter')
      await expect(page.locator('#models')).toBeVisible()
      await expect(page.locator('#models input').first()).toHaveValue('schnell')
      expect(errors).toEqual([])
    },
  )
