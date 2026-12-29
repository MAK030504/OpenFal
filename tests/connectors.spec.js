import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test('connector profiles isolate generation, platform inspection and public documentation', async ({ page }) => {
  await page.route('https://**', r => r.abort())
  await page.goto('/#connectors')
  const host = page.locator('#mc-guide')
  await expect(page.locator('#public-pages h2').filter({ hasText: 'FAQ' })).toHaveCount(0)
  await expect(host.getByText('Download config')).toBeDisabled()
  await host.getByText('Hosted connections ↗').click()
  const manual = host.locator('.mc-remote')
  for (const [scope, name, url] of [
    ['platform', 'fal-platform', 'https://api.fal.ai/v1/mcp/platform'],
    ['docs', 'fal-docs', 'https://fal.ai/docs/mcp'],
    ['generation', 'fal', 'https://mcp.fal.ai/mcp-relay'],
  ]) {
    await manual.getByLabel('Connection purpose').selectOption(scope)
    await expect(manual.locator('pre').first()).toHaveText(url)
    if (scope === 'platform') await manual.locator('summary').click()
    const next = page.waitForEvent('download')
    await manual.getByText('Download mcp.json').click()
    const config = JSON.parse(await readFile(await (await next).path()))
    expect(config.servers[name].url).toBe(url)
    expect(!!config.inputs).toBe(scope === 'platform')
    expect(!!config.servers[name].headers).toBe(scope === 'platform')
  }
  await page.goto('/#detail/fal-ai%2Fflux%2Fschnell/mcp')
  const setup = page.locator('.model-setup')
  await setup.getByText('OpenFal', { exact: true }).click()
  await setup.getByText('Offline catalog lookup').click()
  await expect(setup.locator('pre').first()).toContainText('search_models')
  await setup.getByText('Advanced · Terminal and request recovery').click()
  await expect(setup).toContainText('genmedia status fal-ai/flux/schnell')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})
