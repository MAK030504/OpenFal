import { test, expect } from '@playwright/test'
test('subject selection protects against changed weights, offers recovery and keeps photos on device', async ({
  page,
}) => {
  const requests = []
  await page.context().route('**/u2netp.onnx', (route) => {
    const req = route.request()
    if (req.url().includes('/u2netp.onnx')) {
      requests.push([req.method(), req.postData()])
      return route.fulfill({
        status: 200,
        headers: { 'Access-Control-Allow-Origin': '*' },
        body: 'truncated',
      })
    }
    return route.abort()
  })
  await page.context().route('https://**', (route) => route.abort())
  await page.goto('/#tools/background-remover')
  const form = page.locator('.ft-work')
  const choose = form.locator('[name=subject]')
  await expect(choose).toHaveValue('auto')
  await form.getByLabel('Upload image').setInputFiles('web/public/studio-art/product-shot.jpg')
  await expect(form.getByRole('status')).toContainText('product-shot.jpg')
  await form.locator('.ft-go').click()
  await expect(form.getByRole('status')).toContainText('Could not verify', { timeout: 15000 })
  await expect(form.locator('a[download]')).toBeHidden()
  expect(requests).toEqual([['GET', null]])
  await choose.selectOption('portrait')
  await expect(form.getByLabel('Edge trim')).toBeDisabled()
  await form.locator('button[type=reset]').click()
  await expect(form.getByLabel('Edge trim')).toBeEnabled()
  await expect(choose).toHaveValue('auto')
})
