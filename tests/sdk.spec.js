import { test, expect } from '@playwright/test'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import { runner } from '../runtime/server.mjs'
import { sdkClient } from '../runtime/sdk/client.mjs'

test('issue, use and revoke a scoped SDK token without including it in the MCP download', async ({ page }) => {
  const service = runner('owner', {
    env: {},
    inventory: async () => ({ comfy: false, models: [] }),
    checkpointDir: async () => null,
  })
  service.listen(0, '127.0.0.1')
  await once(service, 'listening')
  try {
    const port = service.address().port
    const origin = 'http://127.0.0.1:' + port
    await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'owner', origin } }, origin)
    await page.goto('/#deployments')
    await page.getByText('Deploy locally').click()
    await page.getByPlaceholder('Test a prompt').waitFor()
    await page.locator('.oc-top select').selectOption('mcp')
    await page.getByText('Create SDK token').click()
    await page.getByText('Reveal new token').click()
    const token = await page.locator('.oc-actions details pre').innerText()
    const client = await sdkClient({ token, port })
    const job = await client.submit({ prompt: 'Shoreline' })
    await page.getByText('Refresh grants').click()
    await expect(page.getByText(job.request_id, { exact: false })).toBeVisible()
    await page.getByText('MCP client configuration').click()
    await page.getByLabel('Absolute script path').fill('/home/studio/runtime/mcp.mjs')
    const file = page.waitForEvent('download')
    await page.getByText('Download scoped config').click()
    const contents = await readFile(await (await file).path(), 'utf8')
    expect(contents).not.toContain(token)
    expect(JSON.parse(contents).mcpServers.openfal.env).toEqual({ OPENFAL_SDK_PORT: String(port) })
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    await page.getByText('Revoke token').click()
    await expect(page.getByText('No active SDK tokens.')).toBeVisible()
    await expect(client.info()).rejects.toThrow('OPENFAL_SDK_TOKEN')
  } finally {
    service.close()
    service.closeAllConnections()
  }
})
