import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { runner } from '../runtime/server.mjs'

for (const width of [1440, 390]) {
  test('deploy, export, inspect and repeat a pinned local job at ' + width, async ({ page }) => {
    const service = runner('console-operator', {
      env: {}, inventory: async () => ({ comfy: false, models: [] }), checkpointDir: async () => null,
    })
    service.listen(0, '127.0.0.1')
    await once(service, 'listening')
    try {
      const origin = 'http://127.0.0.1:' + service.address().port
      await page.addInitScript(origin => { window.__OPEN_STUDIO__ = { token: 'console-operator', origin } }, origin)
      await page.setViewportSize({ width, height: 900 })
      const fits = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      const panel = page.locator('.oc-body')
      const details = panel.getByRole('region', { name: 'Local job' })
      await page.goto('/#serverless')
      await panel.getByText('Deploy an endpoint →').click()
      await expect(panel.getByLabel('ComfyUI checkpoint')).toBeDisabled()
      await panel.getByText('Deploy locally').click()
      await panel.getByText('Revisions and API').click()
      await expect(panel.getByText('curl ' + origin + '/local/my-studio')).toBeVisible()
      await fits()
      await panel.getByPlaceholder('Test a prompt').fill('Cliffs in the rain')
      await panel.getByText('Submit job').click()
      await expect(details.getByAltText('Local endpoint result')).toBeVisible()
      const first = page.url()
      await fits()
      const save = page.waitForEvent('download')
      await details.getByText('Download picture').click()
      const file = await save
      expect(file.suggestedFilename()).toBe('my-studio-v1.png')
      const output = await readFile(await file.path())
      expect(output.toString('hex', 0, 8)).toBe('89504e470d0a1a0a')
      await page.goto('/#deployments')
      await panel.getByLabel('Prompt prefix').fill('Autumn ')
      await panel.getByText('Deploy locally').click()
      await expect(panel.getByText('my-studio · v2')).toBeVisible()
      await page.goto(first)
      page.once('dialog', dialog => dialog.accept())
      await details.getByText('Run again on v1').click()
      await expect(page).not.toHaveURL(first)
      await expect(details).toContainText('my-studio v1 · completed')
      await expect(details).toContainText('Cliffs in the rain')
      const second = page.url()
      await details.getByText('Close').click()
      await expect(page).toHaveURL(/#local$/)
      await panel.getByLabel('Search local jobs').fill(second.split('/').at(-1))
      await expect(panel.locator('.oc-entry')).toHaveCount(1)
      await panel.getByLabel('Job status').selectOption('failed')
      await expect(panel).toContainText('No jobs match')
      await panel.getByText('Clear filters').click()
      await expect(panel.locator('.oc-entry')).toHaveCount(2)
      await page.goto('/#serverless')
      await panel.getByLabel('Measure').selectOption('waiting')
      await expect(panel.locator('.oc-chart')).toContainText('2 of 2')
      await expect(panel.locator('.oc-chart canvas')).toBeVisible()
      await fits()
      await page.goto(second)
      page.once('dialog', dialog => dialog.accept())
      await details.getByText('Delete').click()
      await expect(panel.locator('.oc-entry')).toHaveCount(1)
      await page.goto(second)
      await expect(page.locator('.oc-message')).toContainText('Could not open this job')
      await expect(panel.getByLabel('Search local jobs')).toBeVisible()
    } finally {
      service.close()
      service.closeAllConnections()
    }
  })
}
