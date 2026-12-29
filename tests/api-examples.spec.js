import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import schemas from '../web/src/models/bundled-fields.json' with { type: 'json' }
import { falReference } from '../web/src/models/fal.js'
import { apiExamples } from '../web/src/models/api-examples.js'

const id = 'fal-ai/flux-pro/kontext'
const model = schemas[id]
const examples = apiExamples(model)
const path = '/#detail/' + encodeURIComponent(id) + '/'
const requests = new WeakMap()

test.beforeEach(async ({ page, context }) => {
  const errors = []
  requests.set(page, errors)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (request.method() === 'POST') errors.push(request.url())
  })
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.route('https://**', (r) => r.abort())
  // Exercise the same model offline across all tab transitions.
  await page.route('https://api.fal.ai/v1/models?**', (r) => r.fulfill({ status: 503, body: '' }))
})
test.afterEach(({ page }) => expect(requests.get(page)).toEqual([]))

async function clipboard(page, control, expected) {
  await control.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(expected)
}
async function download(page, control, filename) {
  const event = page.waitForEvent('download')
  await control.click()
  const file = await event
  expect(file.suggestedFilename()).toBe(filename)
  return readFile(await file.path(), 'utf8')
}

for (const width of [1440, 390]) {
  test.describe('API examples at ' + width, () => {
    test.use({ viewport: { width, height: width === 390 ? 844 : 900 } })

    test('each public script, section, schema, clipboard and downloadable request agrees', async ({ page }) => {
      await page.goto(path + 'api')
      const guide = page.locator('.api-manual')
      await guide.getByLabel('Public example').selectOption('1')
      const { data } = examples[1]
      await clipboard(page, guide.getByRole('button', { name: 'Copy ID' }), id)
      const file = await download(page, guide.getByText('Download example JSON'), 'fal-ai-flux-pro-kontext-example-2.json')
      expect(JSON.parse(file)).toEqual(data)
      const instructions = await download(page, guide.getByText('llms.txt ↓'), 'llms.txt')
      expect(instructions).toContain(JSON.stringify(data))
      await clipboard(page, guide.getByRole('button', { name: 'Copy for agent' }), instructions)
      for (const extra of ['upload', 'error', 'cancel'])
        await guide.locator('.am-' + extra + ' summary').click()
      for (const language of falReference.languages) {
        await guide.getByLabel('Code language').selectOption(language)
        const queue = falReference.queue(id, data, language)
        for (const [step, code] of Object.entries({ start: falReference.snippet(id, data, language), ...queue })) {
          const sample = guide.locator((['cancel', 'error', 'upload'].includes(step) ? '.am-' + step : '[data-step=' + step + ']') + ' .am-code')
          expect(await sample.locator('pre').textContent()).toBe(code)
          await clipboard(page, sample.locator('button'), code)
        }
      }
      const steps = await guide.locator('section[data-step]').evaluateAll((nodes) => nodes.map((n) => n.dataset.step))
      expect(steps).toEqual(['start', 'price', 'about', 'install', 'keys', 'submit', 'status', 'result', 'input', 'output', 'types'])
      for (const step of steps) {
        if (width === 390) await guide.getByLabel('Go to API section').selectOption(step)
        else await guide.locator('aside button[data-target=' + step + ']').click()
        await expect(guide.locator('[data-step=' + step + ']')).toBeFocused()
      }
      for (const kind of ['input', 'output']) {
        const section = guide.locator('[data-step=' + kind + ']')
        const file = await download(page, section.getByText('Download ' + kind + ' schema'), 'fal-ai-flux-pro-kontext-' + kind + '.json')
        expect(JSON.parse(file)).toEqual(model[kind])
        await section.locator('summary').click()
        await clipboard(page, section.locator('.am-copy'), file)
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      await guide.getByText('Try in Playground ↗').click()
      await expect(page.locator('[data-field=prompt] textarea')).toHaveValue(data.prompt)
      await expect(page.locator('[data-field=image_url] textarea')).toHaveValue(data.image_url)
    })

    test('a selected example persists across tabs and only private exports include user files', async ({ page }) => {
      await page.goto(path + 'examples')
      const card = page.locator('.ex-grid article').nth(2)
      const { data } = examples[2]
      await card.locator('summary').click()
      const json = await download(page, card.getByText('Download JSON'), 'fal-ai-flux-pro-kontext-example-3.json')
      expect(JSON.parse(json)).toEqual(data)
      await clipboard(page, card.getByText('Copy JSON'), json)
      await card.locator('.ex-use').click()
      await expect(page.locator('[data-field=prompt] textarea')).toHaveValue(data.prompt)
      await page.goto(path + 'mcp')
      const client = page.locator('.model-setup')
      await client.getByRole('button', { name: 'Codex CLI' }).click()
      const command = await client.locator('.setup-guide pre').textContent()
      await clipboard(page, client.getByText('Copy address or command'), command)
      await page.goto(path + 'playground')
      const form = page.locator('#detail .remoteForm')
      await expect(form.locator('[data-field=prompt] textarea')).toHaveValue(data.prompt)
      await form.getByLabel('Upload image_url', { exact: true }).setInputFiles('web/public/studio-art/pose.jpg')
      await expect(form.locator('.attachment-previews img')).toHaveCount(1)
      const editor = form.getByLabel('Model input JSON')
      const menu = form.getByLabel('Input format')
      await menu.selectOption('JSON')
      const attached = JSON.parse(await editor.inputValue())
      expect(attached.image_url).toMatch(/^data:image\/jpeg;base64,/)
      const privateDraft = { ...attached, prompt: "User's private study", seed: null, sync_mode: false }
      await editor.fill(JSON.stringify(privateDraft, null, 2))
      for (const [language, ext] of Object.entries({ JSON: 'json', JavaScript: 'mjs', Python: 'py', cURL: 'sh' })) {
        await menu.selectOption(language)
        const source = falReference.snippet(id, privateDraft, language)
        expect(await editor.inputValue()).toBe(source)
        await clipboard(page, form.locator('.pg-export button').first(), source)
        const file = await download(page, form.getByText('Download request'), 'fal-ai-flux-pro-kontext-request.' + ext)
        expect(file).toBe(source)
      }
      await page.goto(path + 'api')
      const publicGuide = page.locator('.api-manual')
      const instructions = await download(page, publicGuide.getByText('llms.txt ↓'), 'llms.txt')
      expect(instructions).not.toContain(privateDraft.prompt)
      expect(instructions).not.toContain('data:image')
      await publicGuide.getByText('Try in Playground ↗').click()
      await menu.selectOption('JSON')
      expect(JSON.parse(await editor.inputValue())).toMatchObject({ prompt: examples[0].data.prompt, image_url: attached.image_url })
    })

    test('clipboard denial leaves a selected multiline script and a close action', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }))
      await page.goto(path + 'api')
      const code = page.locator('.am-first .am-code')
      const content = await code.locator('pre').textContent()
      await code.locator('button').click()
      const dialog = page.getByRole('dialog', { name: 'Copy manually' })
      const field = dialog.getByLabel('Text to copy')
      await expect(field).toHaveValue(content)
      expect(await field.evaluate((n) => n.selectionEnd - n.selectionStart)).toBe(content.length)
      await dialog.getByText('Close').click()
      await expect(dialog).toHaveCount(0)
    })

    test('connector configuration round trips without credentials', async ({ page }) => {
      await page.goto('/#connectors')
      const root = page.locator('#mc-guide')
      const script = '/Users/example/My Projects/OpenFal/runtime/mcp.mjs'
      const input = root.getByLabel('Server script path')
      await input.fill('--help')
      await expect(root.getByText('Download config')).toBeDisabled()
      await input.fill(script)
      const config = await download(page, root.getByText('Download config'), 'openfal-mcp.json')
      expect(JSON.parse(config)).toEqual({ mcpServers: { openfal: { command: 'node', args: [script] } } })
      await clipboard(page, root.getByText('Copy JSON'), config)
      await root.getByRole('button', { name: 'search_models', exact: true }).click()
      await root.getByText('Copy example').click()
      await expect.poll(async () => JSON.parse(await page.evaluate(() => navigator.clipboard.readText())).name).toBe('search_models')
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    })
  })
}
