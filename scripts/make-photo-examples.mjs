// Make the before and after pictures of the photo tool pages with the tools themselves.
// Build first, then run: node scripts/make-photo-examples.mjs
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'

const temp = await mkdtemp(join(tmpdir(), 'openfal-examples-'))
process.env.STUDIO_NO_OPEN = '1'
process.env.OPENFAL_DB = join(temp, 'check.sqlite')
const folder = 'web/public/studio-art/'
const edits = 'web/public/edits/'
const app = await launch({ localPort: 0 })
const browser = await chromium.launch({ channel: process.env.SCREEN_BROWSER || 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, acceptDownloads: true })
  await page.goto(app.url)
  await page.locator('#close').click()
  // Save any picture as WebP, optionally smaller.
  const webp = async (bytes, file, size) => {
    const data = await page.evaluate(
      async ([source, size]) => {
        const image = await createImageBitmap(await (await fetch(source)).blob())
        const [w, h] = size || [image.width, image.height]
        const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h })
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        const scale = Math.max(w / image.width, h / image.height)
        ctx.drawImage(image, (w - image.width * scale) / 2, (h - image.height * scale) / 2, image.width * scale, image.height * scale)
        return canvas.toDataURL('image/webp', 0.86).split(',')[1]
      },
      ['data:image/png;base64,' + bytes.toString('base64'), size],
    )
    await writeFile(file, Buffer.from(data, 'base64'))
  }
  // Every scene has an AVIF. Give the tools a JPEG of it.
  const art = async (name) => {
    const data = await page.evaluate(async (source) => {
      const image = await createImageBitmap(await (await fetch(source)).blob())
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
      canvas.getContext('2d').drawImage(image, 0, 0)
      return canvas.toDataURL('image/jpeg', 0.95).split(',')[1]
    }, 'data:image/avif;base64,' + (await readFile(folder + name + '.avif')).toString('base64'))
    const file = join(temp, name + '.jpg')
    await writeFile(file, Buffer.from(data, 'base64'))
    return file
  }
  async function run(tool, source, options) {
    await page.goto(app.url + '#tools/' + tool)
    await page.reload()
    const work = page.locator('.ft-work')
    const note = work.getByRole('status')
    await work.getByLabel('Upload image').setInputFiles(source)
    await note.filter({ hasText: source.split('/').pop() }).waitFor()
    if (await work.locator('.ft-settings').isHidden()) await work.locator('.ft-adjust').click()
    for (const [name, value] of Object.entries(options)) {
      const field = work.locator(`[name=${name}]`)
      if ((await field.evaluate((el) => el.tagName)) === 'SELECT') await field.selectOption(value)
      else await field.fill(String(value))
    }
    await work.locator('.ft-go').click()
    await work.locator('a[download]:visible').waitFor({ timeout: 45000 })
    const [file] = await Promise.all([page.waitForEvent('download'), work.locator('a[download]').click()])
    console.log(tool, source)
    return readFile(await file.path())
  }
  for (const name of ['after-hours', 'studio-arc', 'headshot', 'poster']) {
    await webp(await readFile(await art(name)), edits + name + '.webp', [180, 192])
    await webp(await run('image-upscaler', edits + name + '.webp', { factor: 'AI 3×' }), edits + 'image-upscaler-' + name + '.webp')
  }
  for (const [name, width, height] of [
    ['amber-dunes', 960, 1280], ['interior', 1280, 672], ['product-shot', 1280, 880], ['studio-arc', 720, 1280],
  ])
    await webp(await run('image-extender', await art(name), { width, height, fill: 'Blur' }), edits + 'image-extender-' + name + '.webp')
  for (const [name, width, height] of [
    ['new-angle', 1024, 1280], ['outfit', 720, 1280], ['pose', 1040, 1040], ['product-shot', 1280, 672],
  ])
    await webp(await run('resize-image', await art(name), { width, height }), edits + 'resize-image-' + name + '.webp')
} finally {
  await browser.close()
  app.stop()
  await rm(temp, { recursive: true, force: true })
}
