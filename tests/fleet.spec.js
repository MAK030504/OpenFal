import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { runner } from '../runtime/server.mjs'

test('fleet analytics filter and export real paired CPU jobs, then reopen the result', async ({ page }) => {
  const service = runner('fleet-test', { env: {}, inventory: async () => ({ comfy: false, models: [] }), checkpointDir: async () => null })
  await new Promise((resolve) => service.listen(0, '127.0.0.1', resolve))
  try {
    const origin = 'http://127.0.0.1:' + service.address().port
    await page.addInitScript((origin) => { window.__OPEN_STUDIO__ = { origin, token: 'fleet-test' } }, origin)
    await page.goto('/#deployments')
    await expect(page.getByText('Deploy locally')).toBeVisible()
    for (const name of ['harbor', 'mountain']) {
      await page.getByLabel('Endpoint name').fill(name)
      await page.getByText('Deploy locally').click()
      const panel = page.locator('.oc-panel').filter({ hasText: name + ' · v1' })
      await panel.getByPlaceholder('Test a prompt').fill('Private pine forest')
      await panel.getByText('Submit job').click()
      await expect(page.getByAltText('Local endpoint result')).toBeVisible()
      await page.evaluate(() => location.hash = 'deployments')
    }
    await page.evaluate(() => location.hash = 'usage')
    await page.getByRole('button', { name: 'Fleet analytics' }).click()
    await expect(page.locator('.oc-table tbody tr')).toHaveCount(2)
    await page.getByLabel('Endpoint', { exact: true }).selectOption('harbor v1')
    await page.getByLabel('Runner', { exact: true }).selectOption('Local · landscape')
    await page.getByLabel('USD per execution hour').fill('90')
    await page.getByLabel('USD per execution hour').blur()
    await expect(page.locator('.oc-table tbody tr')).toHaveCount(1)
    await expect(page.locator('.oc-chart canvas')).toBeVisible()
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    const file = page.waitForEvent('download')
    await page.locator('.oc-body').getByRole('button', { name: 'Export JSON' }).click()
    const raw = await readFile(await (await file).path(), 'utf8')
    expect(raw).not.toContain('Private pine forest')
    const { requests, stats } = JSON.parse(raw)
    expect(requests.map((r) => r.endpoint)).toEqual(['harbor v1'])
    expect(stats.completed).toBe(1)
    expect(stats.executionMs).toBeGreaterThan(0)
    expect(stats.estimatedUSD).toBe(stats.executionMs * 90 / 3600000)
    await page.getByRole('button', { name: 'harbor v1' }).click()
    await page.getByText('Inspect in local queue →').click()
    await expect(page.locator('.oc-detail')).toContainText('Private pine forest')
    await expect(page.getByAltText('Local endpoint result')).toBeVisible()
  } finally {
    service.close()
  }
})
