import { test, expect } from '@playwright/test'
import { runner } from '../runtime/server.mjs'

test('drain a worker, narrow its event history and download the filtered log', async ({ page }) => {
  const service = runner('events-test', {
    env: {}, inventory: async () => ({ comfy: false, models: [] }), checkpointDir: async () => null,
  })
  await new Promise(resolve => service.listen(0, '127.0.0.1', resolve))
  try {
    await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'events-test', origin } },
      'http://127.0.0.1:' + service.address().port)
    await page.goto('/#serverless')
    await page.getByRole('button', { name: 'Drain local' }).click()
    await expect(page.getByRole('button', { name: 'Resume local' })).toBeVisible()
    await page.getByRole('link', { name: 'Runner logs →' }).click()
    await page.getByRole('button', { name: 'Show local events' }).click()
    await page.getByLabel('Severity').selectOption('error')
    await expect(page.getByText(/No matching events/)).toBeVisible()
    await page.getByLabel('Severity').selectOption('warning')
    await page.getByLabel('Time range').selectOption({ index: 1 })
    await expect(page.getByText('warning · draining')).toBeVisible()
    const file = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Export visible events' }).click()
    let contents = ''
    for await (const bytes of await (await file).createReadStream()) contents += bytes
    const entries = JSON.parse(contents)
    expect(entries).toHaveLength(1)
    expect(entries[0]).toMatchObject({ worker: 'local', kind: 'draining' })
    await page.goto('/#runners/' + entries[0].idx)
    await expect(page.getByText('warning · draining')).toBeVisible()
  } finally {
    service.close()
  }
})
