import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function snapshot(page, root) {
  const download = page.waitForEvent('download')
  await root.locator('[data-export]').click()
  return JSON.parse(await readFile(await (await download).path()))
}

async function fitCheck(root) {
  const issues = await root.evaluate((el) => {
    const canvas = el.querySelector('.wf-canvas').getBoundingClientRect()
    const nodes = [...el.querySelectorAll('.drawflow-node')].map((n) => n.getBoundingClientRect())
    const tools = ['.wf-tools', '.wf-scale'].map((s) => el.querySelector(s).getBoundingClientRect())
    const issue = []
    const overlap = (r, s) =>
      Math.min(r.right, s.right) > Math.max(r.x, s.x) + 1 &&
      Math.min(r.bottom, s.bottom) > Math.max(r.y, s.y) + 1
    for (const [i, r] of nodes.entries()) {
      if (r.x < canvas.x || r.y < canvas.y || r.right > canvas.right || r.bottom > canvas.bottom)
        issue.push('outside ' + i)
      if (tools.some((t) => overlap(t, r))) issue.push('covered ' + i)
      if (nodes.slice(i + 1).some((t) => overlap(t, r))) issue.push('collision ' + i)
    }
    return issue
  })
  expect(issues).toEqual([])
}

for (const key of [
  'starter',
  'pair',
  'clip',
  'localEdit',
  'movie',
  'remix',
  'ltx',
  'postcard',
  'film',
  'story',
  'wan',
  'talk',
  'sprite',
]) {
  test('board ' + key + ' keeps every typed connection at phone and laptop widths', async ({ page }) => {
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('https://**', (r) => r.abort())
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/#workflows' + (key === 'starter' ? '' : '/' + key))
    const root = page.locator('#workflows')
    await expect(root.locator('.drawflow-node').first()).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const original = await snapshot(page, root)
    await expect(root.locator('.main-path')).toHaveCount(original.edges.length)
    await root.locator('[data-arrange]').click()
    await expect(root.locator('[data-undo-layout]')).toBeVisible()
    await fitCheck(root)
    const arranged = await snapshot(page, root)
    expect(arranged.nodes.map((n) => [n.x, n.y])).not.toEqual(original.nodes.map((n) => [n.x, n.y]))
    expect(arranged.edges).toEqual(original.edges)
    expect(arranged.nodes.map(({ x, y, ...n }) => n)).toEqual(original.nodes.map(({ x, y, ...n }) => n))
    await root.locator('[data-undo-layout]').click()
    expect(await snapshot(page, root)).toEqual(original)
    await root.locator('[data-arrange]').click()
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: width === 1440 ? 900 : 844 })
      const cards = root.locator('.drawflow-node')
      await expect(cards).toHaveCount(original.nodes.length)
      if (width === 390) {
        await expect(root.locator('.wf-steps')).toBeVisible()
        await expect(root.locator('[data-wire] option:checked:not([value=""])')).toHaveCount(
          original.edges.length,
        )
        await expect(root.locator('[data-arrange]')).toBeHidden()
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
      expect(
        await root
          .locator('.wf-toolbar')
          .evaluate((el) =>
            [...el.querySelectorAll('button,select,input')]
              .filter(
                (e) =>
                  e.offsetWidth &&
                  (e.scrollWidth > e.clientWidth + 2 || e.getBoundingClientRect().right > innerWidth),
              )
              .map((e) => e.getAttribute('aria-label') || e.textContent),
          ),
      ).toEqual([])
      if (process.env.OPENFAL_BOARD_CAPTURE)
        await page.screenshot({
          path: 'docs/workflow-board/' + key + '-' + width + '.jpg',
          quality: 77,
          fullPage: true,
        })
    }
    await root.getByText('Show graph', { exact: true }).click()
    await root.getByText('Fit', { exact: true }).click()
    await fitCheck(root)
    expect(await snapshot(page, root)).toEqual(arranged)
    expect(errors).toEqual([])
  })
}

test('step history follows real progress and can return to a result after arranging', async ({ page }) => {
  await page.goto('/#workflows')
  const root = page.locator('#workflows')
  await root.locator('[data-run]').click()
  await expect(root.getByRole('status')).toContainText('Completed')
  const output = await root.locator('img').getAttribute('src')
  expect(output).toMatch(/^data:image/)
  await expect(root.getByRole('progressbar')).toHaveJSProperty('value', 3)
  await expect(root.locator('[data-phase=Done]')).toHaveCount(3)
  await root.locator('[data-arrange]').click()
  await root.locator('.wf-trace button').last().click()
  await expect(root.locator('.drawflow-node.output')).toBeFocused()
  expect(await root.locator('img').getAttribute('src')).toEqual(output)
  await root.locator('[data-replay]').click()
  await expect(root.locator('.wf-trace [data-state=Reused]')).toHaveCount(3)
  await root.getByLabel('Open workflow').selectOption('clip')
  await expect(root.getByRole('progressbar')).toHaveCount(0)
  await expect(root.locator('.wf-trace button')).toHaveCount(0)
})

test('undo and redo settings, changed steps and deleted wires while keeping stable IDs', async ({ page }) => {
  await page.goto('/#workflows/clip')
  const root = page.locator('#workflows')
  const undo = root.locator('[data-undo]')
  const redo = root.locator('[data-redo]')
  const graph = await snapshot(page, root)
  await expect(undo).toBeDisabled()
  await root.locator('[data-shape]').selectOption('9:16')
  await undo.click()
  await expect(root.locator('[data-shape]')).toHaveValue('16:9')
  await redo.click()
  await expect(root.locator('[data-shape]')).toHaveValue('9:16')
  await root.getByLabel('Remove Video output').click()
  await expect(root.locator('.main-path')).toHaveCount(3)
  await undo.click()
  await expect(root.locator('.main-path')).toHaveCount(4)
  await undo.click()
  expect(await snapshot(page, root)).toEqual(graph)
  await root.getByLabel('Prompt', { exact: true }).first().fill('A different place')
  await root.getByLabel('Workflow name').focus()
  await expect(redo).toBeDisabled()
  await undo.click()
  expect(await snapshot(page, root)).toEqual(graph)
})
