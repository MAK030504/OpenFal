import { test, expect } from '@playwright/test'

test('expanded frame sends only after Apply and preserves the source even on a full repaint', async ({
  page,
}) => {
  const origin = 'http://127.0.0.1:59100',
    calls = []
  await page.addInitScript((value) => {
    window.__OPEN_STUDIO__ = { origin: value, token: 'test-launcher' }
  }, origin)
  await page.route('https://**', (r) => r.abort())
  let replacement
  await page.route(origin + '/**', (r) => {
    if (r.request().url().endsWith('/status'))
      return r.fulfill({
        json: {
          models: ['Z-Image Turbo'],
          providers: ['comfyui'],
          comfy: true,
          diskGB: 80,
          recommendation: {
            id: 'z-image',
            name: 'Z-Image Turbo',
            license: 'Apache-2.0',
            installed: true,
            gb: 12.2,
          },
        },
      })
    if (!r.request().url().endsWith('/generate')) return r.abort()
    calls.push(r.request().postDataJSON())
    return r.fulfill({ json: { image: replacement } })
  })
  await page.goto('/')
  await expect(page.locator('#connection')).toContainText('Connected')
  await page.locator('#close').click()
  await page.goto('/#tools/image-extender')
  const work = page.locator('.ft-work')
  const options = work.locator('form')
  const [input, output] = await page.evaluate(() => {
    const ctx = Object.assign(document.createElement('canvas'), { width: 400, height: 400 }).getContext('2d')
    const make = (color) => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 400, 400)
      return ctx.canvas.toDataURL()
    }
    return [make('#00ff00'), make('#ff0000')]
  })
  replacement = output
  await work.getByLabel('Upload image').setInputFiles({
    name: 'green.png',
    mimeType: 'image/png',
    buffer: Buffer.from(input.split(',')[1], 'base64'),
  })
  await expect(work.getByRole('status')).toContainText('green.png')
  await work.getByLabel('Fill').selectOption('Generate')
  const prompt = options.getByLabel('Describe the new surroundings')
  await expect(prompt).toBeVisible()
  await prompt.fill('Red hills')
  const apply = work.locator('.ft-go')
  await apply.click()
  await expect(work.getByRole('status')).toContainText('different shape')
  await work.locator('[name=width]').fill('700')
  await work.locator('[name=height]').fill('400')
  expect(calls).toEqual([])
  await apply.click()
  await expect(work.getByRole('status')).toContainText('Ready')
  expect(calls).toHaveLength(1)
  const [{ prompt: text, provider, model, mask, width, height }] = calls
  expect([text, provider, model, width, height]).toEqual(['Red hills', 'comfyui', 'Z-Image Turbo', 512, 288])
  const values = await work.locator('img[alt="Processed"]').evaluate(async (img, stencil) => {
    const sample = async (source) => {
      await source.decode()
      const ctx = Object.assign(document.createElement('canvas'), {
        width: source.naturalWidth,
        height: source.naturalHeight,
      }).getContext('2d')
      ctx.drawImage(source, 0, 0)
      const pixel = (ratio) => [
        ...ctx.getImageData(source.naturalWidth * ratio, source.naturalHeight / 2, 1, 1).data,
      ]
      return [source.naturalWidth, source.naturalHeight, pixel(0), pixel(0.5), pixel(0.98)]
    }
    return [await sample(img), await sample(Object.assign(new Image(), { src: stencil }))]
  }, mask)
  const red = [255, 0, 0, 255],
    green = [0, 255, 0, 255],
    white = [255, 255, 255, 255]
  expect(values).toEqual([
    [700, 400, red, green, red],
    [512, 288, white, [0, 0, 0, 255], white],
  ])
  // The painted sides must meet the photo at its original color, then fade
  // out to the model result. Exercise both orientations and an offset photo.
  const checkEdges = async (vertical, first) => {
    const pixels = await work.locator('img[alt="Processed"]').evaluate(
      async (img, { vertical, first }) => {
        await img.decode()
        const ctx = Object.assign(document.createElement('canvas'), {
          width: img.naturalWidth,
          height: img.naturalHeight,
        }).getContext('2d')
        ctx.drawImage(img, 0, 0)
        return [0, first - 25, first - 1, first, first + 399, first + 400, first + 424, 699].map(
          (position) => [
            ...ctx.getImageData(vertical ? 200 : position, vertical ? position : 200, 1, 1).data,
          ],
        )
      },
      { vertical, first },
    )
    for (const index of [0, 7]) expect(pixels[index]).toEqual(red)
    for (const index of [3, 4]) expect(pixels[index]).toEqual(green)
    for (const index of [2, 5]) expect(pixels[index][1]).toBeGreaterThan(250)
    for (const index of [1, 6])
      for (const channel of pixels[index].slice(0, 2)) {
        expect(channel).toBeGreaterThan(110)
        expect(channel).toBeLessThan(145)
      }
  }
  await checkEdges(false, 150)
  await work.locator('.ft-again').click()
  await work.locator('[name=width]').fill('400')
  await work.locator('[name=height]').fill('700')
  await work.locator('[name=y]').fill('25')
  await apply.click()
  await expect(work.getByRole('status')).toContainText('Ready')
  expect(calls).toHaveLength(2)
  await checkEdges(true, 75)
  await work.locator('button[type=reset]').click()
  await expect(prompt).toBeHidden()
})
