// Offline verification by default. --capture makes one local edit using a built app and installed model.
import assert from 'node:assert/strict'
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
const { loadImage, createCanvas } = createRequire(new URL('../runtime/package.json', import.meta.url))(
  '@napi-rs/canvas',
)
const file = (name) => new URL('../docs/real-runs/' + name, import.meta.url)
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')
const source = await readFile(file('zimage.png'))
const prompt =
  'A mustard yellow teapot on a linen tablecloth, pale wall, window on the left, soft morning light.'
async function capture() {
  const { launch } = await import('../runtime/launch.mjs')
  const temp = await mkdtemp(join(tmpdir(), 'openfal-outpaint-'))
  process.env.STUDIO_NO_OPEN = '1'
  process.env.OPENFAL_DB = join(temp, 'check.sqlite')
  let app, browser
  try {
    app = await launch({ localPort: 0 })
    browser = await chromium.launch({
      channel: 'chrome',
      args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'],
    })
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, serviceWorkers: 'block' })
    const errors = []
    let submitted = false
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/*', (route) => {
      const r = route.request(),
        u = new URL(r.url())
      if (u.hostname !== '127.0.0.1') return route.abort()
      if (['GET', 'OPTIONS', 'HEAD'].includes(r.method())) return route.continue()
      if (!submitted && u.pathname === '/generate' && r.method() === 'POST') {
        const req = r.postDataJSON()
        if (
          req.provider === 'comfyui' &&
          req.model === 'Z-Image Turbo' &&
          req.prompt === prompt &&
          req.image &&
          req.mask &&
          req.width === 512 &&
          req.height === 336
        ) {
          submitted = true
          return route.continue()
        }
      }
      errors.push('unexpected request ' + u.pathname)
      return route.abort()
    })
    await page.goto(app.url)
    await page.locator('#tryLocal').waitFor()
    await page.locator('#close').click()
    await page.goto(app.url + '#tools/image-extender')
    const root = page.locator('.ft-work')
    await root
      .getByLabel('Upload image')
      .setInputFiles({ name: 'teapot.png', mimeType: 'image/png', buffer: source })
    await root.getByRole('status').filter({ hasText: 'teapot.png' }).waitFor()
    await root.locator('[name=width]').fill('1152')
    await root.locator('[name=height]').fill('768')
    await root.getByLabel('Fill').selectOption('Generate')
    await root.getByLabel('Describe the new surroundings').fill(prompt)
    assert.equal(submitted, false)
    const start = performance.now()
    await root.locator('.ft-go').click()
    const output = root.locator('a[download]')
    await output.waitFor({ timeout: 600000 }).catch(async (e) => {
      throw Error(await root.getByRole('status').innerText(), { cause: e })
    })
    const seconds = Math.round((performance.now() - start) / 10) / 100
    const [saved] = await Promise.all([page.waitForEvent('download'), output.click()])
    const bytes = await readFile(await saved.path())
    assert(submitted)
    assert.deepEqual(errors, [])
    const meta = {
      model: 'Z-Image Turbo',
      license: 'Apache-2.0',
      seconds,
      prompt,
      source: digest(source),
      sha256: digest(bytes),
      width: 1152,
      height: 768,
      modelSize: [512, 336],
    }
    await verify(meta, bytes)
    await writeFile(file('extended.png'), bytes)
    await writeFile(file('extended.json'), JSON.stringify(meta, null, 2) + '\n')
    await root.locator('img[alt=Processed]').scrollIntoViewIfNeeded()
    await page.screenshot({ path: 'docs/real-runs/extended.jpg', quality: 84 })
  } finally {
    await browser?.close()
    app?.stop()
    await rm(temp, { recursive: true, force: true })
  }
}
async function verify(meta, bytes) {
  assert.equal(meta.source, digest(source))
  assert.equal(meta.sha256, digest(bytes))
  assert.equal(meta.model, 'Z-Image Turbo')
  assert.deepEqual(meta.modelSize, [512, 336])
  assert(meta.seconds > 0)
  const result = await loadImage(bytes)
  const original = await loadImage(source)
  assert.deepEqual([result.width, result.height], [1152, 768])
  const ctx = createCanvas(1152, 768).getContext('2d')
  ctx.drawImage(result, 0, 0)
  const center = ctx.getImageData(192, 0, 768, 768).data
  for (const x of [191, 959]) {
    const a = ctx.getImageData(x, 0, 1, 768).data
    const b = ctx.getImageData(x + 1, 0, 1, 768).data
    const error = a.reduce((sum, value, index) => sum + Math.abs(value - b[index]), 0)
    assert(error < 768 * 3, 'Abrupt color change where the original meets the new background')
  }
  for (const x of [0, 960]) {
    const strip = ctx.getImageData(x, 0, 192, 768).data
    assert(new Set(new Uint32Array(strip.buffer)).size > 500)
    for (let i = 3; i < strip.length; i += 4) assert.equal(strip[i], 255)
  }
  ctx.drawImage(original, 192, 0)
  assert(
    Buffer.from(center).equals(Buffer.from(ctx.getImageData(192, 0, 768, 768).data)),
    'Original pixels changed',
  )
  console.log('Verified 589824 unchanged source pixels and two filled margins in', meta.seconds, 'seconds')
}
if (process.argv.includes('--capture')) await capture()
else await verify(JSON.parse(await readFile(file('extended.json'))), await readFile(file('extended.png')))
