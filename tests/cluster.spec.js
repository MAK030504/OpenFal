import { test, expect } from '@playwright/test'

test('approved workload restricts changes, displays readiness and exports worker logs', async ({ page }) => {
  const origin = 'http://127.0.0.1:44792'
  await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'paired', origin } }, origin)
  const calls = []
  let active = false
  await page.route('https://**', r => r.abort())
  await page.route(origin + '/**', r => {
    if (r.request().url().endsWith('/status')) return r.fulfill({ json: { providers: [], models: [] } })
    const body = r.request().postDataJSON()
    calls.push(body)
    if (body.task === 'deploy') active = true
    const tables = {
      profiles: { writable: true, profiles: [{ id: 'lake', region: 'west', kind: 'batch', limit: 2, gpu: 1 }] },
      inspect: {
        resource: active ? { created: new Date().toISOString(), conditions: [], version: '3', active: 1 } : null,
        revisions: [], pods: active ? [{ name: 'lake-1', ready: true, phase: 'Running' }] : [],
      },
      logs: { logs: 'Working on frame 2' },
      deploy: { message: 'Accepted' },
    }
    return r.fulfill({ json: tables[body.task] })
  })
  await page.goto('/#cluster')
  await page.getByText('Check workload', { exact: true }).click()
  await page.getByLabel('Maximum workers').fill('2')
  await page.getByLabel('Total tasks').fill('4')
  const start = page.getByRole('button', { name: 'Start workload' })
  page.once('dialog', d => d.dismiss())
  await start.click()
  expect(calls.some(c => c.task === 'deploy')).toBe(false)
  page.once('dialog', d => d.accept())
  await start.click()
  await page.getByText('View logs').click()
  expect(calls.find(c => c.task === 'deploy')).toMatchObject({
    id: 'lake', version: null, values: { replicas: 2, completions: 4 }, confirm: 'lake',
  })
  await expect(page.getByText('Working on frame 2')).toBeVisible()
  const saved = page.waitForEvent('download')
  await page.getByText('Save logs').click()
  expect((await saved).suggestedFilename()).toBe('lake-1.txt')
})
