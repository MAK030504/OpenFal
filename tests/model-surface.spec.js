import { test, expect } from '@playwright/test'
import fields from '../web/src/models/bundled-fields.json' with { type: 'json' }
const entries = Object.keys(fields)
const route = (id, tab = '') => '/#detail/' + encodeURIComponent(id) + (tab ? '/' + tab : '')
async function setup(page, width) {
  const events = { foreign: [], posts: [], loads: [], errors: [] }
  page.on('pageerror', (e) => events.errors.push(e.message))
  page.on('request', (r) => {
    if (r.method() === 'POST') events.posts.push(r.url())
  })
  await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => {
    const u = new URL(r.request().url())
    const id = u.searchParams.get('endpoint_id')
    if (u.hostname !== 'api.fal.ai' || !Object.hasOwn(fields, id)) {
      events.foreign.push(u.hostname)
      return r.abort()
    }
    events.loads.push(id)
    const { input, output, category, description, license } = fields[id]
    const body = (schema) => ({ content: { 'application/json': { schema } } })
    const openapi = {
      paths: { ['/' + id]: { post: { requestBody: body(input), responses: { 200: body(output) } } } },
    }
    return r.fulfill({
      json: {
        models: [{ endpoint_id: id, metadata: { category, description, license_type: license }, openapi }],
      },
    })
  })
  return events
}
async function snapshot(page, name, width) {
  await page.evaluate(() => document.fonts.ready)
  await page.locator('#detail :is(.pg-sample img,.ex-use img)').evaluateAll((imgs) =>
    Promise.all(
      imgs.map((img) => {
        img.loading = 'eager'
        return img.decode()
      }),
    ),
  )
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  if (process.env.SURFACE_CAPTURE)
    await page.screenshot({ path: 'docs/model-pages/' + name + '-' + width + '.jpg', quality: 86 })
}
for (const width of [1440, 390]) {
  test('inspect, edit and compare the three endpoint forms at ' + width, async ({ page }) => {
    const events = await setup(page, width)
    const root = page.locator('#detail')
    for (const [i, id] of entries.entries()) {
      await page.goto(route(id))
      await expect(root.locator('h1')).toHaveText(id)
      await expect(root.locator('.pg-sample figcaption')).toContainText('Studio illustration')
      await expect(root.locator('.pg-price')).toContainText(['$0.003', '$0.04', '$0.15'][i])
      const result = await root.locator('.remoteResult').boundingBox()
      const input = await root.locator('.remoteForm').boundingBox()
      if (width === 390) {
        expect(input.y + input.height).toBe(844)
        expect(input.y).toBe(556)
        expect(result.y).toBeLessThan(input.y)
        await expect(root.locator('.detail-back')).toBeVisible()
      } else {
        expect(Math.abs(result.x - 484)).toBeLessThanOrEqual(1)
        expect(input.width).toBe(448)
        expect(input.y).toBe(result.y)
      }
      if (i === 2) {
        await expect(root.locator('.retiring')).toContainText('January 4, 2027')
        await expect(root.locator('#fields>label').first()).toHaveAttribute('data-field', 'image_url')
      }
      await snapshot(page, ['schnell', 'kontext', 'wan'][i], width)
      if (width === 390) await root.getByRole('button', { name: 'Show all inputs' }).click()
      if (i) {
        await root.locator('input[type=file]').first().setInputFiles('web/public/studio-art/after-hours.jpg')
        await expect(root.locator('.attachment-previews img')).toHaveCount(1)
      }
      const prompt = root.locator('[data-field=prompt] textarea')
      await prompt.fill('Orchard at sunrise')
      await root.locator('#mode').selectOption('JSON')
      const raw = JSON.parse(await root.getByLabel('Model input JSON').inputValue())
      expect(raw.prompt).toBe('Orchard at sunrise')
      if (i) expect(raw.image_url).toMatch(/^data:image\/jpeg/)
      await root.locator('#mode').selectOption('Form')
      await expect(prompt).toHaveValue('Orchard at sunrise')
      await root.locator('.remoteForm .actions button[type=reset]').click()
      await expect(prompt).not.toHaveValue('Orchard at sunrise')
      if (width === 390) await root.locator('.model-grip').click()
      await root.locator('.remoteResult .seg button').last().click()
      await expect(root.locator('#remoteJSON')).toBeVisible()
      await root.locator('.remoteResult .seg button').first().click()
      await expect(root.locator('#remoteOutput')).toBeVisible()
    }
    expect(events).toEqual({ foreign: [], posts: [], loads: entries, errors: [] })
  })
  test(
    'model reference, eleven examples, setup links and return to playground at ' + width,
    async ({ page }) => {
      const events = await setup(page, width)
      const root = page.locator('#detail')
      const id = entries[0]
      const link = async (label) => {
        if (width === 390) await root.getByLabel('Model details and tabs').click()
        await root.locator('.tabs').getByRole('link', { name: label, exact: true }).click()
      }
      await page.goto(route(id, 'api'))
      await expect(root.locator('.am-price')).toContainText('$0.003')
      await snapshot(page, 'api', width)
      await root.getByLabel('Code language').selectOption('Python')
      await expect(root.locator('.am-first pre')).toContainText('fal_client.subscribe')
      await link('MCP')
      await expect(root.locator('.model-setup')).toBeVisible()
      await snapshot(page, 'mcp', width)
      const tabs = root.locator('.setup-clients button')
      await expect(tabs).toHaveCount(9)
      for (const tab of await tabs.all()) {
        await tab.click()
        await expect(tab).toHaveAttribute('aria-pressed', 'true')
        await expect(root.locator('.setup-guide h3')).toContainText((await tab.innerText()).trim())
        await expect(root.locator('.setup-guide')).toContainText(id)
      }
      await tabs.filter({ hasText: 'Codex CLI' }).click()
      await expect(root.locator('.setup-guide pre')).toContainText(
        'codex mcp add fal --url https://mcp.fal.ai/mcp-relay',
      )
      await link('Examples')
      await expect(root.locator('.ex-use')).toHaveCount(11)
      await snapshot(page, 'examples', width)
      const columns = await root
        .locator('.ex-use')
        .evaluateAll((els) => new Set(els.map((el) => el.getBoundingClientRect().x)).size)
      expect(columns).toBe(width === 390 ? 1 : 5)
      const sample = root.locator('.ex-use').nth(4)
      const text = await sample.locator('span').innerText()
      await sample.click()
      await expect(root.locator('[data-field=prompt] textarea')).toHaveValue(text)
      if (width === 390) {
        await expect(root.locator('.model-grip')).toHaveAttribute('aria-expanded', 'true')
        await expect(root.locator('#mode')).toBeVisible()
      }
      await root.locator('.model-compare').click()
      await expect(page.locator('#composer textarea')).toHaveValue(text)
      expect(events).toEqual({ foreign: [], posts: [], loads: [id], errors: [] })
    },
  )
}
