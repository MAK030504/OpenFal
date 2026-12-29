import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'

for (const width of [1440, 390]) {
  test('saved pictures reopen and download without submitting again at ' + width, async ({ page }) => {
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    await page.route('https://**', (r) => r.abort())
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.goto('/#playground/browser')
    const input = page.locator('#prompt')
    await input.fill('Pale morning on the plateau')
    await page.locator('#seed').fill('74')
    await page.locator('input[value=tall]').check()
    await page.locator('#run').click()
    await expect(page.locator('#count')).toHaveText('1')
    const original = await page.locator('#output').getAttribute('src')
    await input.fill('Orange cliffs at twilight')
    await page.locator('input[value=wide]').check()
    await page.locator('#seed').fill('15')
    await page.locator('#run').click()
    await expect(page.locator('#count')).toHaveText('2')
    await page.goto('/#history')
    const saved = page.locator('#saved-runs')
    await expect(saved.locator('article')).toHaveCount(2)
    await page.locator('#clear').click()
    await expect(page.locator('#count')).toHaveText('0')
    await expect(saved.locator('article')).toHaveCount(2)
    await page.reload()
    await expect(saved.locator('article')).toHaveCount(2)
    await expect(saved.locator('img').first()).toHaveAttribute('alt', 'Orange cliffs at twilight')
    await page.getByLabel('History order').selectOption('oldest')
    await expect(saved.locator('img').first()).toHaveAttribute('src', original)
    await page.getByLabel('History period').selectOption('1')
    await page.getByLabel('History provider').selectOption('fal')
    await expect(saved.locator('article')).toHaveCount(0)
    await page.getByLabel('History provider').selectOption('browser')
    await expect(saved.locator('article')).toHaveCount(2)
    await expect
      .poll(() =>
        page.evaluate(() =>
          [...document.querySelectorAll('#saved-runs img')].every((img) => img.naturalWidth > 0),
        ),
      )
      .toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    if (process.env.HISTORY_CAPTURE)
      await page.screenshot({ path: 'docs/history/saved-' + width + '.jpg', quality: 87, fullPage: true })
    await page.getByLabel('Find a saved picture').fill('PLATEAU')
    await expect(saved.locator('article')).toHaveCount(1)
    const got = page.waitForEvent('download')
    await saved.getByText('Download').click()
    expect(await readFile(await (await got).path())).toEqual(Buffer.from(original.split(',')[1], 'base64'))
    await saved.getByText('Reopen').click()
    await expect(page).toHaveURL(/#playground\/browser$/)
    await expect(page.locator('#output')).toHaveAttribute('src', original)
    await expect(page.locator('#prompt')).toHaveValue('Pale morning on the plateau')
    await expect(page.locator('#seed')).toHaveValue('74')
    await expect(page.locator('input[value=tall]')).toBeChecked()
    await expect(page.locator('#count')).toHaveText('0')
    await page.goto('/#history')
    await saved.getByText('Details').first().click()
    await expect(page).toHaveURL(/#requests\//)
    await expect(page.locator('#console pre')).toContainText('Pale morning')
    expect(errors).toEqual([])
  })
}
test('pagination and an asset removed in another tab never substitute a different picture', async ({
  page,
}) => {
  await page.goto('/#history')
  await expect(page.locator('#saved-runs')).toContainText('Your first picture')
  await page.evaluate(async () => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('openfal-console-v1')
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    const tx = db.transaction(['assets', 'runs'], 'readwrite')
    for (let i = 0; i < 13; i++) {
      const id = 'test-' + i
      tx.objectStore('runs').put({
        id,
        at: i + 1,
        asset: id,
        input: { prompt: 'Prompt ' + i },
        provider: 'browser',
        state: 'completed',
        endpoint: 'browser',
      })
      if (i !== 0)
        tx.objectStore('assets').put({
          id,
          request: id,
          name: 'Picture ' + i,
          data: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
        })
    }
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  })
  await page.reload()
  const saved = page.locator('#saved-runs')
  await expect(saved.locator('article')).toHaveCount(12)
  await saved.getByText('Next').click()
  await expect(saved.locator('article')).toHaveCount(1)
  await expect(saved).toContainText('Picture removed')
  await expect(saved.locator('img')).toHaveCount(0)
  await expect(saved.getByText('Reopen')).toHaveCount(0)
  await saved.getByText('Previous').click()
  await expect(saved.locator('article')).toHaveCount(12)
})
