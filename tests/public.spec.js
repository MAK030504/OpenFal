import { test, expect } from '@playwright/test'

for (const width of [1440, 390]) {
  test('open public screens and return to console at ' + width, async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/#infrastructure')
    for (const route of ['infrastructure', 'rates', 'enterprise-hub']) {
      await page.evaluate((route) => (location.hash = route), route)
      const host = page.locator('#public-pages')
      await expect(page).toHaveTitle(
        { infrastructure: 'Serverless', rates: 'Pricing', 'enterprise-hub': 'Enterprise hub' }[route] +
          ' · OpenFal',
      )
      await expect(host.locator('h1').first()).toBeVisible()
      await expect(host.locator('a[href^="#"]').first()).toBeVisible()
      await expect(page.locator('body > header')).toBeHidden()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(width)
    }
    await page.evaluate(() => (location.hash = 'dashboard'))
    await expect(page.locator('#console h1')).toHaveText('Dashboard')
    await expect(page.locator('#public-pages')).toBeEmpty()
    await page.evaluate(() => (location.hash = 'home'))
    await expect(page.locator('#home h1')).toBeVisible()
    expect(errors).toEqual([])
  })
}

test('MCP guide separates hosted connectors and local config, copies examples and opens settings', async ({
  page,
  context,
}) => {
  const { readFile } = await import('node:fs/promises')
  await context.grantPermissions(['clipboard-write', 'clipboard-read'])
  await page.route('https://**', (r) => r.abort())
  await page.goto('/#connectors')
  const host = page.locator('#mc-guide')
  await host.getByText('Hosted connections ↗').click()
  await expect(host.getByText('Open ChatGPT setup ↗')).toHaveAttribute(
    'href',
    'https://chatgpt.com/plugins/fal',
  )
  await host.locator('.mc-tabs').getByText('OpenFal', { exact: true }).click()
  await host.getByLabel('Server script path').fill('--help')
  await expect(host.getByText('Download config')).toBeDisabled()
  const path = 'C:\\My Server\\OpenFal\\runtime\\mcp.mjs'
  await host.getByLabel('Server script path').fill(path)
  const file = page.waitForEvent('download')
  await host.getByText('Download config').click()
  expect(JSON.parse(await readFile(await (await file).path()))).toEqual({
    mcpServers: { openfal: { command: 'node', args: [path] } },
  })
  await host.getByText('submit', { exact: true }).click()
  await host.getByText('Copy example').click()
  await expect(host.getByText('Copied', { exact: true })).toBeVisible()
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText())).name).toBe('submit')
  for (const width of [1440, 390, 320]) {
    await page.setViewportSize({ width, height: 840 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(
      await host
        .locator('.mc-guide')
        .first()
        .evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true)
  }
  await host.getByText('Runner settings →').click()
  await expect(page.locator('#console h1')).toContainText('MCP')
})
