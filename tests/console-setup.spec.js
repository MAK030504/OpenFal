import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

for (const width of [390, 1440]) {
  test('compare computer options and rental terms without connecting at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/#compute')
    const plan = page.getByRole('region', { name: 'Rental calculator' })
    await page.getByRole('button', { name: 'Rental estimate' }).click()
    await expect(plan.getByRole('heading')).toBeFocused()
    await plan.getByLabel('USD per hour per machine').fill('2.50')
    await plan.getByLabel('Minutes').fill('45')
    await plan.getByLabel('Machines').fill('2')
    await plan.getByRole('button', { name: 'Estimate' }).click()
    await expect(plan.locator('output')).toHaveText('$3.750 estimated')
    await plan.getByLabel('Minutes').fill('60')
    await expect(plan.locator('output')).toBeEmpty()
    for (const name of ['This computer', 'Cloud GPUs', 'Hosted compute']) {
      await page.getByRole('button', { name, exact: true }).click()
      await expect(page.getByRole('heading', { name, exact: true })).toBeFocused()
    }
    await expect(page.getByText('Download notebook')).toHaveAttribute('href', './Studio-Colab.ipynb')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })

  test('download local client settings and compose calls without any token at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/#mcp')
    await page.getByText('Advanced · Set up the local server').click()
    const path = page.getByLabel('Local server script')
    const button = page.getByRole('button', { name: 'Download local settings' })
    await path.fill('runtime/mcp.mjs')
    await expect(button).toHaveCount(0)
    const script = '/Users/Me/My tools/OpenFal/runtime/mcp.mjs'
    await path.fill(script)
    const file = page.waitForEvent('download')
    await button.click()
    expect(JSON.parse(await readFile(await (await file).path(), 'utf8'))).toEqual({
      mcpServers: { openfal: { command: 'node', args: [script] } },
    })
    const calls = page.locator('details').filter({ hasText: 'Prepare a local tool call' })
    await calls.locator('summary').click()
    const tool = calls.getByLabel('Local tool')
    const value = async () => JSON.parse(await calls.locator('pre').textContent())
    await calls.getByLabel('Find image models').fill('blue sky')
    expect((await value()).arguments.query).toBe('blue sky')
    await tool.selectOption('endpoints')
    expect(await value()).toEqual({ name: 'endpoints', arguments: {} })
    await tool.selectOption('submit')
    await expect(calls.locator('pre')).toHaveCount(0)
    await calls.getByLabel('Deployment name').fill('hillside')
    await calls.getByLabel('Seed').fill('42')
    expect((await value()).arguments).toMatchObject({ name: 'hillside', seed: 42 })
    await tool.selectOption('result')
    const id = '986d47c8-46a2-48b8-8d6a-c9b162d197a0'
    await calls.getByLabel('Job ID').fill(id)
    expect(await value()).toEqual({ name: 'result', arguments: { id } })
    await expect(calls.getByRole('link')).toHaveAttribute('href', '#local/' + id)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
}
