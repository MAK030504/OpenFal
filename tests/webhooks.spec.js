import { test, expect } from '@playwright/test'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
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
    await expect(view.getByLabel('Find events')).toHaveValue('mountains')
    await expect(view.locator('a[href^="#local/"]')).toHaveCount(0)
    await view.getByRole('button', { name: 'Details' }).click()
    await expect(view).toContainText('HTTP 503')
    page.once('dialog', dialog => dialog.accept())
    await view.getByText('Replay', { exact: true }).click()
    await expect(view).toContainText('HTTP 204')
    expect(received[0].signature).toBeTruthy()
    expect(received[1].body).toEqual(received[0].body)
    const saved = page.waitForEvent('download')
    await view.getByRole('button', { name: 'Download history' }).click()
    const file = await saved
    expect(file.suggestedFilename()).toBe('delivery-' + received[0].body.idx + '.json')
    const history = JSON.parse(await readFile(await file.path(), 'utf8'))
    expect(history.event).toMatchObject(received[0].body)
    expect(history.attempts.map(a => a.status)).toEqual([204, 503])
    await view.getByLabel('Delivery state').selectOption('failed')
    await view.getByText('Refresh history').click()
    await expect(view).toContainText('No matching events')
    await view.getByText('Clear filters').click()
    await expect(view.getByLabel('Find events')).toHaveValue('')
    await expect(view.getByLabel('Delivery state')).toHaveValue('')
    await expect(page).toHaveURL(/#hooks$/)
    await expect(view.getByRole('button', { name: 'Details' })).toBeVisible()
    await page.evaluate(() => location.hash = 'hooks/bad%')
    await expect(page.locator('.oc-message')).toContainText('This search link is invalid')
    await expect(view.getByLabel('Find events')).toHaveValue('')
    await page.evaluate(() => location.hash = 'hooks/deployed%20v1')
    await expect(view.getByLabel('Find events')).toHaveValue('deployed v1')
    await expect(view).toContainText('mountains')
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
    await view.getByLabel('My receiver ignores').uncheck()
    await view.getByText('Save choices').click()
    await expect(page.locator('.oc-message')).toContainText('Saved')
    await page.evaluate(() => location.hash = 'deployments')
    const mountain = view.locator('form').filter({ has: page.getByLabel('Prompt for mountains', { exact: true }) })
    await mountain.getByPlaceholder('Test a prompt').fill('A valley in morning light')
    await mountain.getByRole('button', { name: 'Submit job' }).click()
    await expect(page).toHaveURL(/#local\/[a-f0-9-]+$/)
    const job = new URL(page.url()).hash.split('/')[1]
    await view.locator(`.oc-detail a[href="#hooks/${job}"]`).click()
    await expect(view.getByLabel('Find events')).toHaveValue(job)
    await expect(view.getByRole('heading', { name: 'Delivery history' })).toBeFocused()
    const back = view.getByRole('link', { name: 'Open local job' }).first()
    await expect(back).toHaveAttribute('href', '#local/' + job)
    await expect(view).not.toContainText('mountains')
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    }
    await back.click()
    await expect(view.locator('.oc-detail')).toContainText(job)
  } finally {
    service.close()
    service.closeAllConnections()
    receiver.close()
    receiver.closeAllConnections()
  }
})
