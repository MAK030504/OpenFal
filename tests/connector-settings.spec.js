import { test, expect } from '@playwright/test'

for (const width of [1440, 390]) {
  test('connector choices, edited examples, copy and download recovery at ' + width, async ({ page }) => {
    const external = []
    await page.route('https://**', (route) => {
      external.push(route.request().url())
      return route.abort()
    })
    await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/#connectors')
    const root = page.locator('#mc-guide')
    const setup = root.locator('.mc-setup')
    await expect(root.getByText('Copy JSON')).toBeDisabled()
    await expect(root.getByText('Download config')).toBeDisabled()
    for (const name of ['ChatGPT', 'Claude', 'Grok Bot', 'Cursor', 'Replit', 'Muse', 'Devin', 'Instinct', 'Coding agents', 'Any MCP client']) {
      await root.locator('.mc-rail').getByRole('button', { name, exact: true }).click()
      await expect(root.locator('.mc-tabs [aria-pressed=true]')).toHaveText(name)
      await expect(setup.getByRole('link', { name: 'Open ' + name + ' setup ↗' })).toHaveAttribute('href', /^https:\/\//)
      await expect(setup).toContainText('Generating media can cost money')
      if (name === 'Coding agents') {
        await setup.getByText('Commands for your coding assistant').click()
        await expect(setup.getByText(/codex mcp add/)).toContainText('https://mcp.fal.ai/mcp-relay')
      }
    }
    await setup.getByText('Copy URL').click()
    const manual = page.getByRole('dialog', { name: 'Copy manually' })
    await expect(manual.getByLabel('Text to copy')).toHaveValue('https://mcp.fal.ai/mcp-relay')
    await manual.getByText('Close').click()
    await root.getByText('Set up OpenFal').click()
    await setup.getByLabel('Server script path').fill('/Users/example/OpenFal/runtime/mcp.mjs')
    await page.evaluate(() => { URL.createObjectURL = () => { throw new Error('Downloads blocked') } })
    await setup.getByText('Download config').click()
    await expect(setup.getByRole('status')).toContainText('could not start')
    const copy = root.getByText('Copy example')
    await root.getByRole('button', { name: 'result', exact: true }).click()
    await expect(copy).toBeDisabled()
    await root.getByLabel('Job ID').fill('ed253cd6-50c9-4726-b82a-fbd727ce5a95')
    await expect(copy).toBeEnabled()
    await root.getByRole('button', { name: 'submit', exact: true }).click()
    await root.getByLabel('Deployment name').fill('morning')
    await root.getByLabel('Picture description').fill('mist at the pier')
    await root.getByLabel('Seed (optional)').fill('')
    await copy.click()
    expect(JSON.parse(await manual.getByLabel('Text to copy').inputValue())).toEqual({
      name: 'submit', arguments: { name: 'morning', prompt: 'mist at the pier' },
    })
    await manual.getByText('Close').click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(external).toEqual([])
  })
}
