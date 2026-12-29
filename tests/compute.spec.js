import { test, expect } from '@playwright/test'
import { fixture } from '../runtime/tests/lambda-fixture.mjs'
import { runner } from '../runtime/server.mjs'

for (const width of [390, 1440]) {
  test('Cloud GPU rental review, connection, budget and termination at ' + width, async ({ page }) => {
    const { env, lambda, state } = fixture()
    const server = runner('paired', {
      env, lambda, checkpointDir: async () => null, inventory: async () => ({ comfy: false, models: [] }),
      hardware: async () => ({ memoryGB: 16, vramGB: 0, diskGB: 85 }),
    })
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
    try {
      const origin = 'http://127.0.0.1:' + server.address().port
      const denied = await fetch(origin + '/gpu', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'options' }),
      })
      expect(denied.status).toBe(401)
      await page.setViewportSize({ width, height: 900 })
      await page.route('https://**', r => r.abort())
      await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'paired', origin } }, origin)
      await page.goto('/#compute')
      const gpu = page.locator('[data-cloud-machines]')
      await gpu.getByRole('button', { name: 'Check availability' }).click()
      await gpu.getByLabel('Machine name').fill('Render A')
      const limit = gpu.getByLabel('Maximum machine price')
      await limit.fill('1')
      await gpu.getByLabel('Storage in this region').selectOption('disk1')
      await gpu.getByText('Review rental').click()
      await expect(page.locator('.oc-message')).toContainText('exceeds your hourly limit')
      await limit.fill('3')
      await gpu.getByText('Review rental').click()
      await expect(gpu.getByText('Review one paid machine', { exact: false })).toBeVisible()
      expect(state.writes).toHaveLength(0)
      await gpu.getByRole('button', { name: 'Rent for $2.40/hour' }).click()
      await expect(gpu.getByText('booting')).toBeVisible()
      expect(state.writes).toHaveLength(1)
      expect(state.writes[0][1].file_system_names).toEqual(['art'])
      state.listed.status = 'active'
      await gpu.getByText('Check status').click()
      await gpu.getByText('Advanced · Connect remotely').click()
      await expect(gpu.locator('pre')).toHaveText('ssh ubuntu@192.0.2.52')
      await gpu.getByText('Terminate machine', { exact: true }).click()
      const confirm = gpu.getByLabel('Type the machine ID to confirm')
      await confirm.fill('wrong-id')
      await gpu.getByText('Permanently terminate').click()
      await expect(page.locator('.oc-message')).toContainText('full ID')
      expect(state.writes).toHaveLength(1)
      await confirm.fill('abc123')
      await gpu.getByText('Permanently terminate').click()
      await expect(gpu.getByText('terminating')).toBeVisible()
      expect(state.writes).toHaveLength(2)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    } finally {
      server.close()
    }
  })
}
