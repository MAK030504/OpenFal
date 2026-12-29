// Opt-in production UI exercise. Requires the verified U²-Net file in models/u2net.
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { strict as assert } from 'node:assert'
const temp = await mkdtemp(join(tmpdir(), 'openfal-cutout-'))
process.env.STUDIO_NO_OPEN = '1'
process.env.OPENFAL_DB = join(temp, 'check.sqlite')
const app = await launch({ localPort: 0 })
const target = 'docs/real-runs/subjects/'
let browser
try {
  await mkdir(target, { recursive: true })
  await mkdir('web/public/example-cuts/', { recursive: true })
  browser = await chromium.launch({
    channel: process.env.SCREEN_BROWSER || 'chrome',
    args: [
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=127.0.0.1',
    ],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, acceptDownloads: true })
  const records = []
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(app.url)
  await page.locator('#automaticChoice').waitFor()
  await page.locator('#close').click()
  await page.goto(app.url + '#tools/background-remover')
  const work = page.locator('.ft-work')
  const note = work.getByRole('status')
  assert.equal(await work.locator('select[name=subject]').inputValue(), 'auto')
  for (const name of ['portrait', 'product-shot', 'figurine', 'headshot']) {
    const source = (name === 'portrait' ? target : 'web/public/studio-art/') + name + '.jpg'
    const fixture = name === 'portrait' ? target + name + '.png' : undefined
    await work.getByLabel('Upload image').setInputFiles(source)
    await note.filter({ hasText: name + '.jpg' }).waitFor()
    const start = performance.now()
    await work.locator('.ft-go').click()
    await note.filter({ hasText: /Ready|could not|Try a photo/i }).waitFor({ timeout: 45000 })
    assert.match(await note.innerText(), /Ready/)
    const seconds = Math.round((performance.now() - start) / 10) / 100
    const metrics = await work.locator('img[alt=Processed]').evaluate(async (img) => {
      await img.decode()
      const width = img.naturalWidth,
        height = img.naturalHeight
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      const pixels = ctx.getImageData(0, 0, width, height).data
      let removed = 0,
        solid = 0,
        edge = 0
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 6) removed++
        else if (pixels[i] > 249) solid++
        else edge++
      }
      return { width, height, removed, solid, edge }
    })
    const [file] = await Promise.all([page.waitForEvent('download'), work.locator('a[download]').click()])
    const bytes = await readFile(await file.path())
    const record = { source, fixture, seconds, ...metrics, sha256: createHash('sha256').update(bytes).digest('hex') }
    console.log(record)
    assert(metrics.solid > 500 && metrics.edge > 100 && metrics.removed > 500)
    await writeFile(fixture || 'web/public/example-cuts/' + name + '.png', bytes)
    records.push(record)
  }
  assert.deepEqual(errors, [])
  await writeFile(
    target + 'verified.json',
    JSON.stringify(
      {
        model: 'U²-Net small',
        license: 'Apache-2.0',
        revision: '8e72726f035efc3d1918c96b020d536f2b69ba0c',
        platform: process.platform + ' ' + process.arch,
        browser: browser.version(),
        records,
      },
      null,
      2,
    ) + '\n',
  )
} finally {
  await browser?.close()
  app.stop()
  await rm(temp, { recursive: true, force: true })
}
