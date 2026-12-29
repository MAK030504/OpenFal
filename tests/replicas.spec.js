import { test, expect } from '@playwright/test'
import { runner } from '../runtime/server.mjs'

test('warm a real peer, roll back a revision and render a CPU job after drain', async ({ page }) => {
  const services = []
  async function launch(token, env = {}) {
    const service = runner(token, {
      env, inventory: async () => ({ comfy: false, models: [] }), checkpointDir: async () => null,
    })
    await new Promise(resolve => service.listen(0, '127.0.0.1', resolve))
    services.push(service)
    return service.address().port
  }
  try {
    const token = 'private-test-peer-token'
    const port = await launch(token)
    const primary = await launch('main-test', {
      OPENFAL_WORKERS: JSON.stringify([{ name: 'east', port, token }]),
    })
    await page.addInitScript(origin => {
      window.__OPEN_STUDIO__ = { token: 'main-test', origin }
    }, 'http://127.0.0.1:' + primary)
    page.on('dialog', dialog => dialog.accept())
    await page.goto('/#serverless')
    await page.getByRole('button', { name: 'Check health' }).click()
    const peer = page.locator('.oc-entry').filter({ hasText: 'east' })
    await expect(peer).toContainText('ready')
    await expect(page.locator('.oc-body')).not.toContainText(token)
    await page.getByRole('link', { name: 'Deploy an endpoint →' }).click()
    await page.getByLabel(/east · ready/).check()
    await page.getByLabel('Endpoint name').fill('worker-test')
    await page.getByRole('button', { name: 'Deploy replicas' }).click()
    await expect(page.getByRole('heading', { name: 'worker-test · v1' })).toBeVisible()
    await page.getByLabel('Prompt prefix').fill('Night ')
    await page.getByRole('button', { name: 'Deploy replicas' }).click()
    await expect(page.getByRole('heading', { name: 'worker-test · v2' })).toBeVisible()
    await page.getByText('Revisions and API').click()
    await page.getByRole('button', { name: 'Roll back' }).click()
    await expect(page.getByRole('heading', { name: 'worker-test · v1' })).toBeVisible()
    await page.evaluate(() => location.hash = 'serverless')
    await page.getByRole('button', { name: 'Drain east' }).click()
    await expect(peer).toContainText('drained')
    await page.evaluate(() => location.hash = 'deployments')
    await page.getByPlaceholder('Test a prompt').fill('Pine trees')
    await page.getByRole('button', { name: 'Submit job' }).click()
    await expect(page.locator('.oc-detail')).toContainText('queued')
    const request = page.url()
    await page.evaluate(() => location.hash = 'serverless')
    await page.getByRole('button', { name: 'Resume east' }).click()
    await expect(peer).not.toContainText('drained')
    await page.goto(request)
    await expect(page.getByAltText('Local endpoint result')).toBeVisible({ timeout: 10000 })
    const snapshot = await (await fetch('http://127.0.0.1:' + primary + '/control', {
      method: 'POST', headers: { authorization: 'Bearer main-test', 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'summary' }),
    })).json()
    expect(JSON.stringify(snapshot)).not.toContain(token)
    expect(snapshot.jobs[0]).toMatchObject({ worker: 'east', rev: 1, status: 'completed' })
  } finally {
    for (const service of services.reverse()) service.close()
  }
})
