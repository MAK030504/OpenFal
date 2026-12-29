import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { generators } from '../web/src/tools/generator-catalog.js'

const editors = {
  'ai-image-generator': {
    desktop: [57, 842, 558],
    phone: [33, 634, 324],
    examples: 10,
    endpoints: 2,
    faq: 14,
  },
  'minimax-h3-image': { desktop: [127, 631, 496], phone: [37, 551, 316], examples: 6, endpoints: 4, faq: 13 },
  'kling-image-4': { desktop: [127, 656, 496], phone: [37, 571, 316], examples: 8, endpoints: 2, faq: 13 },
  'mai-image-2.7': { desktop: [127, 656, 496], phone: [37, 571, 316], examples: 8, endpoints: 4, faq: 11 },
}
const screens = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
]
const guideTops = {
  'minimax-h3-image': [[1980,3729,4986,6728,9466,10520,11816,13063,13580], [1965,3405,4339,6727,10123,11628,12488,13451,13764]],
  'kling-image-4': [[2005,5105,6180,10040,11358,12515,13762,14280], [1985,4695,6313,11792,12669,13913,14838,15152]],
  'mai-image-2.7': [[2005,5077,6088,9743,11000,12602,13740,14257], [1985,4652,6158,11227,12038,14257,15105,15419]]
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('https://**', (route) => route.abort())
  await page.route('http://127.0.0.1:8789/**', (route) => route.abort())
})

for (const tool of generators.filter((item) => !item.video)) {
  const { slug } = tool
  for (const screen of screens)
    test(slug + ' · image editor and guide · ' + screen.width, async ({ page }) => {
      await page.setViewportSize(screen)
      await page.goto('/#tools/' + slug)
      const root = page.locator('[data-generator="' + slug + '"]')
      await expect(root.locator('h1')).toHaveText(tool.title)
      await page.evaluate(() => document.fonts.ready)
      const phone = screen.width === 390
      const spec = editors[slug]
      const [x, y, width] = phone ? spec.phone : spec.desktop
      const prompt = root.getByLabel('Image prompt')
      const button = root.getByRole('button', { name: 'Generate image', exact: true })
      const input = await prompt.boundingBox(),
        submit = await button.boundingBox()
      expect(Math.abs(input.x - x)).toBeLessThan(3)
      expect(Math.abs(input.y - y)).toBeLessThan(12)
      expect(Math.abs(input.width - width)).toBeLessThan(3)
      expect(input.height).toBe(130)
      expect(Math.abs(submit.y - y - 434)).toBeLessThan(12)
      expect(submit.width).toBeCloseTo(input.width)
      expect(submit.height).toBe(52)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(screen.width)
      const output = await root.locator('.fg-gallery,.fg-output:not([hidden])').boundingBox()
      if (phone) expect(output.y).toBeGreaterThan(submit.y + 52)
      else expect(output.x).toBeGreaterThan(input.x + input.width)
      await expect(root.locator('.fg-ratios input')).toHaveCount(3)
      await root.locator('.fg-ratios label').nth(2).click()
      await expect(root.locator('.fg-ratios input:checked')).toHaveValue('3:4')
      await expect(root.locator('.fg-examples button')).toHaveCount(3)
      await root.locator('.fg-examples button').first().click()
      await expect(prompt).not.toHaveValue('')
      const ref = root.getByLabel('Reference image', { exact: true })
      await ref.setInputFiles('web/public/portrait.jpg')
      await expect(root.locator('.fg-doc')).toHaveAttribute(
        'href',
        '#detail/' + encodeURIComponent(tool.reference) + '/api',
      )
      await root.getByRole('button', { name: 'Remove image' }).click()
      await expect(root.locator('.fg-model a')).toHaveAttribute(
        'href',
        '#detail/' + encodeURIComponent(tool.endpoint),
      )
      if (slug === 'ai-image-generator') {
        const starts = phone
          ? [1668, 4288, 5119, 10889, 11883, 13487, 14280, 15598, 16558, 16872, 20498]
          : [1476, 4549, 5353, 9730, 11058, 12158, 13396, 14584, 15817, 16334, 18675]
        const positions = await root
          .locator('.fg-guide > section')
          .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top + scrollY))
        expect(positions).toHaveLength(starts.length)
        positions.forEach((position, i) => {
          expect(Math.abs(position - starts[i])).toBeLessThan(phone ? 95 : 60)
        })
        const gallery = root.locator('.fg-gallery')
        await expect(gallery.locator('img')).toHaveCount(10)
        await gallery.getByLabel('Next idea').click()
        await expect(gallery.locator('.fg-index')).toHaveText('2 / 10')
        await gallery.getByText('Use this prompt').click()
        await expect(prompt).toHaveValue(/amber perfume/)
        await gallery.getByLabel('Previous idea').click()
        await gallery.getByLabel('Previous idea').press('ArrowLeft')
        await expect(gallery.locator('.fg-index')).toHaveText('10 / 10')
        if (!phone) {
          await gallery.getByLabel('Show Orbital crossing').click()
          await expect(gallery.locator('.fg-index')).toHaveText('6 / 10')
        }
        await expect(root.locator('.fg-table tbody tr')).toHaveCount(11)
        await expect(root.locator('.ft-related .ft-cards a')).toHaveCount(15)
      } else {
        const expected = guideTops[slug][Number(phone)]
        const actual = await root.locator('.fg-guide > section').evaluateAll(els =>
          els.map(el=>el.getBoundingClientRect().top+scrollY))
        expect(actual).toHaveLength(expected.length)
        actual.forEach((y,i)=>expect(Math.abs(y-expected[i])).toBeLessThan(i<3?48:125))
        const film = root.locator('.fg-tour video')
        await expect(film).toHaveJSProperty('muted', true)
        await root.getByLabel('Unmute example').click()
        await expect(film).toHaveJSProperty('muted', false)
        await root.getByLabel('Mute example', { exact: true }).click()
        await film.evaluate(async (el) => {
          await el.play()
          el.pause()
        })
        await expect(film).toHaveJSProperty('videoWidth', 1280)
        await expect(root.locator('.fg-launch a')).toHaveCount(3)
        await expect(root.locator('.fg-launch a').nth(1)).toHaveAttribute(
          'href',
          '#detail/' + encodeURIComponent(tool.reference),
        )
        await expect(root.locator('.fg-techniques article')).toHaveCount(slug === 'minimax-h3-image' ? 3 : 6)
        await expect(root.locator('.fg-advice article')).toHaveCount(6)
        if (slug === 'minimax-h3-image') await expect(root.locator('.fg-specs tr')).toHaveCount(11)
      }
      await expect(root.locator('.fg-ideas article')).toHaveCount(spec.examples)
      await expect(root.locator('.fg-endpoints .fg-grid a')).toHaveCount(spec.endpoints)
      await expect(root.locator('.fg-other a')).toHaveCount(16)
      await expect(root.locator('.ft-faq details')).toHaveCount(spec.faq)
      const card = root.locator('.fg-ideas article').first()
      await card.getByText('Try this idea', { exact: false }).click()
      await expect(prompt).toBeFocused()
      await expect(prompt).toHaveValue(await card.locator('p').innerText())
      const api = root.locator('.fg-api')
      await expect(api.locator('pre')).toContainText('fal.subscribe')
      await api.getByText('Python', { exact: true }).click()
      await api.getByText('From a picture', { exact: true }).click()
      await expect(api.locator('pre')).toContainText('fal_client.subscribe')
      await expect(api.locator('pre')).toContainText(tool.reference)
      await expect(api.locator('pre')).toContainText('image_urls')
      if (['kling-image-4', 'mai-image-2.7'].includes(slug))
        await expect(api.locator('pre')).toContainText('SECOND_IMAGE_URL')
      await api.getByText('From text', { exact: true }).click()
      await expect(api.locator('pre')).toContainText(tool.endpoint)
      if (slug === 'kling-image-4') await expect(api.locator('pre')).toContainText('series')
      await root.locator('.ft-faq summary').first().click()
      await expect(root.locator('.ft-faq details').first().locator('p')).toBeVisible()
      await root.locator('.ft-crumb a[href="#tools"]').click()
      await expect(page.locator('.ft-intro')).toBeVisible()
    })
}

test('ai-image-generator · private project brief and copy actions', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const sent = []
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push(request.url())
  })
  await page.goto('/#tools/ai-image-generator')
  const root = page.locator('.fg-guide')
  await root.locator('.fg-code .fg-copy').click()
  await expect(root.locator('.fg-code .fg-copy')).toHaveText('Copied')
  await root.locator('.fg-brief [name=Project]').fill('Catalog still life')
  const pending = page.waitForEvent('download')
  await root.getByText('Download brief').click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('image-project.txt')
  expect(await readFile(await download.path(), 'utf8')).toContain('Catalog still life')
  expect(sent).toEqual([])
})
