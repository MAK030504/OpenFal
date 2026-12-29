import { test, expect } from '@playwright/test'
import { runner } from '../runtime/server.mjs'
import { once } from 'node:events'

test('Stream real local renders through HTTP, queue events and a persistent socket', async ({ page }) => {
  const service = runner('local-stream-test', {
    env: {},
    inventory: async () => ({ comfy: false, models: [] }),
    checkpointDir: async () => null,
  })
  service.listen(0, '127.0.0.1')
  await once(service, 'listening')
  try {
    await page.addInitScript((origin) => { window.__OPEN_STUDIO__ = { token: 'local-stream-test', origin } },
      'http://127.0.0.1:' + service.address().port)
    await page.goto('/#deployments')
    await page.getByText('Deploy locally').click()
    await page.getByPlaceholder('Test a prompt').waitFor()
    await page.getByRole('link', {name: 'Local queue'}).click()
    const live = page.getByRole('region', {name: 'Live requests'})
    const sockets = []
    page.on('websocket', (s) => sockets.push(s))
    for (const [mode, prompt, width] of [['stream', 'Ocean', 1440], ['status', 'Coast', 390],
        ['realtime', 'Sunset', 390], ['realtime', 'Night', 1440]]) {
      await page.setViewportSize({width, height: 900})
      await live.getByLabel('Connection').selectOption(mode)
      await live.getByLabel('Live prompt').fill(prompt)
      await live.getByText('Send prompt').click()
      await expect(live.getByRole('status')).toContainText('COMPLETED')
      await expect(live.locator('.live-time')).toContainText(/First update \d+ ms · Completed in \d+ ms/)
      if (mode === 'realtime')
        await expect(live.locator('.live-time')).toContainText(prompt === 'Night' ? 'Reused socket' : 'New socket')
      await expect(live.getByAltText('Streamed result')).toHaveCount(mode === 'status' ? 0 : 1)
      await expect(page.locator('.oc-entry')).toHaveCount(['Ocean', 'Coast', 'Sunset', 'Night'].indexOf(prompt) + 1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    expect(sockets).toHaveLength(1)
    await live.getByText('Disconnect stream').click()
    await expect.poll(() => sockets[0].isClosed()).toBe(true)
  } finally {
    await page.close()
    service.close()
    service.closeAllConnections()
  }
})
