import { test, expect } from '@playwright/test'
import { runner } from '../runtime/server.mjs'

test('compute retrieves a cluster snapshot with a runner key, filters locally and preserves the complete export', async ({ page }) => {
  const metrics = '# HELP gpu_busy Time spent processing\ngpu_busy{node="lake"} 4\nmemory_bytes 128\n'
  const calls = []
  const api = runner('local-fixture', {
    env: { FAL_KEY: 'fixture-only' },
    platformFetch: async request => {
      calls.push([request.method, request.url])
      return new Response(metrics)
    },
    checkpointDir: async () => null,
    inventory: async () => ({ comfy: false, models: [] }),
    hardware: async () => ({ memoryGB: 16, vramGB: 0, diskGB: 85 }),
  })
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve))
  try {
    const origin = 'http://127.0.0.1:' + api.address().port
    await page.route('https://**', r => r.abort())
    await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'local-fixture', origin } }, origin)
    await page.goto('/#compute')
    const panel = page.getByRole('region', { name: 'Hosted compute' })
    await panel.getByLabel('Cluster name').fill('lake')
    await panel.getByText('Get measurements').click()
    await panel.getByLabel('Filter measurements').fill('GPU')
    await expect(panel.locator('pre')).toHaveText('gpu_busy{node="lake"} 4')
    const download = page.waitForEvent('download')
    await panel.getByText('Download full snapshot').click()
    const { readFile } = await import('node:fs/promises')
    expect(await readFile(await (await download).path(), 'utf8')).toBe(metrics)
    expect(calls).toEqual([['GET', 'https://api.fal.ai/v1/compute/metrics?compute_cluster=lake']])
  } finally {
    api.close()
    api.closeAllConnections()
  }
})
