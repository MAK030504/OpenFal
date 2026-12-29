import { test, expect } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { runner } from '../runtime/server.mjs'

test('choose job events, inspect a failure and replay to a local receiver', async ({ page }) => {
  const received = []
  const receiver = createServer(async (req, res) => {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    received.push({ id: req.headers['webhook-id'], key: req.headers['idempotency-key'], body: JSON.parse(Buffer.concat(chunks)), signature: req.headers['webhook-signature'] })
    res.writeHead(received.length % 2 ? 503 : 204).end()
  })
  receiver.listen(0, '127.0.0.1')
  await once(receiver, 'listening')
  const service = runner('hook-test', {
    env: {
      OPENFAL_HOOK: 'http://127.0.0.1:' + receiver.address().port,
      OPENFAL_HOOK_SECRET: randomBytes(32).toString('base64'),
    },
    inventory: async () => ({ comfy: false, models: [] }),
    checkpointDir: async () => null,
  })
  try {
    service.listen(0, '127.0.0.1')
    await once(service, 'listening')
    await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'hook-test', origin } },
      'http://127.0.0.1:' + service.address().port)
    await page.goto('/#hooks')
    const view = page.locator('.oc-body')
    for (const label of ['Worker offline', 'Worker reconnected', 'Worker finishing current jobs'])
      await expect(view.getByLabel(label, { exact: true })).toBeChecked()
    await view.getByLabel('Started', { exact: true }).uncheck()
    await view.getByText('Save choices').click()
    await expect(page.locator('.oc-message')).toContainText('Saved')
    await page.evaluate(() => location.hash = 'deployments')
    await page.getByLabel('Endpoint name').fill('mountains')
    await page.getByText('Deploy locally').click()
    await expect.poll(() => received.length).toBe(1)
    await page.evaluate(() => location.hash = 'hooks/mountains')
    await expect(view.getByLabel('Started', { exact: true })).not.toBeChecked()
    await view.getByRole('button', { name: 'Details' }).click()
    await expect(view).toContainText('HTTP 503')
    page.once('dialog', dialog => dialog.accept())
    await view.getByText('Replay', { exact: true }).click()
    await expect(view).toContainText('HTTP 204')
    expect(received[0].signature).toBeTruthy()
    expect(received[1].body).toEqual(received[0].body)
    await view.getByLabel('Delivery state').selectOption('failed')
    await view.getByText('Refresh history').click()
    await expect(view).toContainText('No matching events')
    await expect(view).toContainText('public HTTPS address')
    await view.getByLabel('My receiver ignores').check()
    await view.getByText('Save choices').click()
    await expect(page.locator('.oc-message')).toContainText('Saved')
    await page.evaluate(() => location.hash = 'deployments')
    await page.getByLabel('Endpoint name').fill('valleys')
    await page.getByText('Deploy locally').click()
    await expect.poll(() => received.length).toBe(4)
    expect(received[2].id).toBeTruthy()
    expect(received[2].id).toBe(received[3].key)
    expect(received[2].body).toEqual(received[3].body)
    await page.evaluate(() => location.hash = 'hooks/valleys')
    await expect(view.getByLabel('My receiver ignores')).toBeChecked()
    await view.getByRole('button', { name: 'Details' }).click()
    await expect(view).toContainText('HTTP 503')
    await expect(view).toContainText('HTTP 204')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
  } finally {
    service.close()
    service.closeAllConnections()
    receiver.close()
    receiver.closeAllConnections()
  }
})
