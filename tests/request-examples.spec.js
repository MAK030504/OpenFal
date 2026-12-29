import { test, expect } from '@playwright/test'

test('draft code, estimates and local deployment examples use the selected inputs without submitting', async ({ page }) => {
  const api = page.locator('.api-manual')
  const requests = []
  await page.route('https://**', (r) => r.abort())
  await page.addInitScript(() => {
    window.__OPEN_STUDIO__ = { origin: 'http://127.0.0.1:44923', token: 'test-pairing-only' }
  })
  await page.route('http://127.0.0.1:44923/**', (r) => {
    const url = new URL(r.request().url())
    if (url.pathname === '/status') return r.fulfill({ json: { providers: ['fal'], models: [] } })
    const payload = r.request().postDataJSON()
    requests.push([url.pathname, payload])
    if (url.pathname === '/control') return r.fulfill({ json: { apps: [
      { name: 'closed', paused: 1 }, { name: 'woods', rev: 1 }, { name: 'port', rev: 7 },
    ] } })
    if (url.pathname === '/estimate') return r.fulfill({ json: { currency: 'USD', status: 'complete', cost_total: 0.062 } })
    return r.abort()
  })
  await page.goto('/#detail/fal-ai%2Fflux%2Fschnell')
  await expect(page.locator('#connection')).toHaveText('Connected')
  await page.locator('[data-field=prompt] textarea').fill('Snow at daybreak')
  await page.locator('#detail .tabs a[href$="/api"]').click()
  await expect(api.locator('.am-first pre')).not.toContainText('Snow at daybreak')
  await api.getByLabel('Use my Playground draft in code').check()
  for (const lang of ['cURL', 'Python', 'JavaScript']) {
    await api.getByLabel('Code language').selectOption(lang)
    await expect(api.locator('.am-first pre')).toContainText('Snow at daybreak')
    await expect(api.locator('[data-step=submit] pre')).toContainText('Snow at daybreak')
  }
  await api.locator('.am-local summary').click()
  await api.getByText('Check local endpoints').click()
  const select = api.getByLabel('Local deployment', {exact: true})
  await expect(select.locator('option')).toHaveCount(2)
  await select.selectOption({ index: 1 })
  await expect(api.locator('.am-local pre')).toContainText('local/port')
  await expect(api.locator('.am-local pre')).toContainText('44923')
  await expect(api).not.toContainText('test-pairing-only')
  page.once('dialog', (d) => d.accept())
  await api.getByText('Estimate my draft').click()
  await expect(api.locator('.am-price')).toContainText('USD 0.062')
  expect(requests.map(([path]) => path)).toEqual(['/control', '/estimate'])
  expect(requests[1][1]).toMatchObject({ endpoint: 'fal-ai/flux/schnell', input: { prompt: 'Snow at daybreak' } })
})
