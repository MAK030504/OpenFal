// Opt-in end-to-end check. Requires a build, Chrome, and already verified local files.
import { chromium } from 'playwright-core'
import { launch } from '../runtime/launch.mjs'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { strict as assert } from 'node:assert'
const kind = process.argv[2]
const config = {
  sprite: {
    model: 'AnticPan/mini-pixel-art L-P1',
    license: 'MIT',
    revision: 'bd954d7888f863e37a6af8846bb523bf6aec214f',
    prompt: 'Red apple with green leaf',
    route: 'playground/sprite',
    width: 16,
    files: ['mini-pixel-art/model.onnx', 'mini-pixel-art/palette.bin', 'mini-pixel-art/vocab.json'],
  },
  workflow: {
    model: 'AnticPan/mini-pixel-art L-P1',
    license: 'MIT',
    revision: 'bd954d7888f863e37a6af8846bb523bf6aec214f',
    prompt: 'Small golden crown with red jewels',
    route: 'workflows/sprite',
    width: 512,
    files: ['mini-pixel-art/model.onnx', 'mini-pixel-art/palette.bin', 'mini-pixel-art/vocab.json'],
  },
  story: {
    model: 'Kokoro 82M, Heart with AnticPan L-P1 artwork',
    license: 'Apache-2.0',
    revision: '1939ad2a8e416c0acfeecc08a694d14ef25f2231',
    imageModel: { license: 'MIT', revision: 'bd954d7888f863e37a6af8846bb523bf6aec214f' },
    prompt: 'A small red boat on a blue lake.',
    route: 'workflows/story',
    width: 1280,
    files: [
      'kokoro/onnx/model_quantized.onnx',
      'kokoro/voices/af_heart.bin',
      'kokoro/cmudict.dict',
      'mini-pixel-art/model.onnx',
      'mini-pixel-art/palette.bin',
      'mini-pixel-art/vocab.json',
    ],
  },
  zimage: {
    model: 'Z-Image Turbo',
    license: 'Apache-2.0',
    revision: '6fc90a3b1b653e935a0d175e260736de25b84df5',
    prompt:
      'A mustard yellow ceramic teapot beside fresh sage on white linen, warm window light, fine analog film grain',
    route: 'playground/comfyui',
    width: 768,
    height: 768,
    quality: 'full',
    files: [],
  },
  speech: {
    model: 'Kokoro 82M, Heart',
    license: 'Apache-2.0',
    revision: '1939ad2a8e416c0acfeecc08a694d14ef25f2231',
    prompt: 'The kettle is singing. Let us take a break and make some tea.',
    route: 'speech',
    files: ['kokoro/onnx/model_quantized.onnx', 'kokoro/voices/af_heart.bin', 'kokoro/cmudict.dict'],
  },
}[kind]
if (!config) throw Error('Choose sprite, workflow, story, zimage or speech.')
const temp = await mkdtemp(join(tmpdir(), 'openfal-local-test-'))
process.env.STUDIO_NO_OPEN = '1'
process.env.OPENFAL_DB = join(temp, 'test.sqlite')
const app = await launch({ localPort: 0 })
let browser
try {
  // Block remote networking for the entire browser, including dedicated workers.
  browser = await chromium.launch({
    channel: process.env.SCREEN_BROWSER || 'chrome',
    args: [
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--proxy-server=http://127.0.0.1:1',
      '--proxy-bypass-list=127.0.0.1',
    ],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 }, acceptDownloads: true })
  const errors = []
  let imageRequest
  if (kind === 'zimage') {
    await page.route('**/generate', async (route) => {
      const request = route.request()
      const body = request.postDataJSON()
      if (
        imageRequest ||
        request.method() !== 'POST' ||
        body.provider !== 'comfyui' ||
        !['model', 'prompt', 'width', 'height', 'quality'].every((key) => body[key] === config[key]) ||
        body.image ||
        new URL(request.url()).hostname !== '127.0.0.1'
      ) {
        errors.push('Unexpected generation request')
        return route.abort()
      }
      imageRequest = body
      return route.continue()
    })
  }
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(app.url)
  await page.locator('#automaticChoice').waitFor()
  for (const path of config.files) {
    const size = await page.evaluate(async (path) => {
      const res = await fetch('/__models/' + path, { method: 'HEAD' })
      return res.ok ? Number(res.headers.get('content-length')) : 0
    }, path)
    assert(size > 0, 'Missing local asset ' + path)
  }
  const voice = kind === 'speech'
  const movie = kind === 'story'
  const workflow = kind === 'workflow' || movie
  const projectName = movie ? 'Lake story' : 'Golden crown'
  let save, start
  if (workflow) {
    await page.locator('#close').click()
    await page.goto(app.url + '#workflows')
    const root = page.locator('#workflows')
    await root.getByLabel('Open workflow').selectOption(movie ? 'story' : 'sprite')
    assert.equal(await root.getByLabel('Prompt', { exact: true }).inputValue(), config.prompt)
    await root.getByLabel('Workflow name').fill(projectName)
    await root.locator('[data-save]').click()
    await root.locator('.wf-note').filter({ hasText: 'Saved' }).waitFor()
    await page.goto(app.url + '#home')
    await page.reload()
    await page.goto(app.url + '#workflows')
    await root.getByLabel('Open workflow').selectOption({ label: projectName })
    assert.equal(await root.getByLabel('Prompt', { exact: true }).inputValue(), config.prompt)
    assert.equal(await root.locator('.drawflow-node').count(), 5)
    assert.equal(await root.locator('.main-path').count(), movie ? 6 : 4)
    start = performance.now()
    await root.locator('[data-run]').click()
    await root
      .locator('.wf-note')
      .filter({ hasText: /Completed|Finished with errors/ })
      .waitFor({ timeout: 120000 })
    assert.match(await root.locator('.wf-note').textContent(), /^Completed · 1 output · 0 reused/)
    assert.equal(await root.locator('.wf-trace [data-state="Done"]').count(), 5)
    save = root.locator(movie ? 'a[download="workflow.mp4"]' : 'a[download="workflow.png"]')
  } else {
    if (kind === 'zimage') await page.locator('#tryLocal').click()
    else await page.locator('#browserModels a[href="#' + config.route + '"]').click()
    await page.waitForURL(app.url + '#' + config.route)
    const root = voice ? page.locator('.mf') : page.locator('#playground')
    if (kind === 'zimage') {
      assert.equal(await page.locator('#checkpoint').inputValue(), config.model)
      await root.locator('input[value="square"]').check()
      await root.getByLabel('Picture size').selectOption('full')
      assert.match(await root.locator('#imageQuality option:checked').innerText(), /768 × 768/)
    }
    await root.locator(voice ? 'textarea' : '#prompt').fill(config.prompt)
    start = performance.now()
    save = voice ? root.getByText('Download full speech', { exact: true }) : root.locator('#download')
    const error = root.locator(voice ? '[role=alert]' : '#error')
    await root.locator(voice ? '[data-run]' : '#run').click()
    await Promise.race([
      save.waitFor({ timeout: kind === 'zimage' ? 1800000 : 120000 }),
      error
        .filter({ hasText: /\S/ })
        .waitFor({ timeout: 1800000 })
        .then(async () => {
          throw Error(await error.innerText())
        }),
    ])
  }
  const seconds = Math.round((performance.now() - start) / 10) / 100
  const [result] = await Promise.all([page.waitForEvent('download'), save.click()])
  const data = await readFile(await result.path())
  const file = kind + (voice ? '.wav' : movie ? '.mp4' : '.png')
  if (movie) {
    assert.equal(data.toString('ascii', 4, 8), 'ftyp')
    await page.waitForFunction(() => document.querySelector('#workflows video')?.readyState >= 2)
    const stats = await page.locator('#workflows video').evaluate(async (video) => {
      const ctx = new OfflineAudioContext(1, 1, 48000)
      const track = await ctx.decodeAudioData(await (await fetch(video.src)).arrayBuffer())
      const samples = track.getChannelData(0)
      const rms = Math.sqrt(samples.reduce((n, v) => n + v * v, 0) / samples.length)
      const canvas = document.createElement('canvas')
      canvas.width = 160
      canvas.height = 90
      await new Promise((resolve, reject) => {
        video.addEventListener('error', () => reject(Error('Cannot decode the rendered video.')), {
          once: true,
        })
        video.addEventListener('seeked', resolve, { once: true })
        video.currentTime = video.duration / 2
      })
      const pixels = canvas.getContext('2d')
      pixels.drawImage(video, 0, 0, 160, 90)
      const colors = new Set(new Uint32Array(pixels.getImageData(0, 0, 160, 90).data.buffer)).size
      return {
        rms,
        colors,
        sound: track.duration,
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight,
      }
    })
    console.log('Decoded media', stats)
    assert(stats.width === 1280 && stats.height === 720 && stats.duration >= 3)
    assert(stats.colors > 10 && stats.rms > 0.001 && stats.sound > 0.5)
    config.playback = stats
    const root = page.locator('#workflows')
    await root.locator('[data-replay]').click()
    await root
      .locator('.wf-note')
      .filter({ hasText: 'Completed · 1 output · 5 reused' })
      .waitFor({ timeout: 5000 })
  } else if (voice) {
    assert.equal(data.toString('ascii', 0, 4), 'RIFF')
    assert(data.length > 48044)
  } else {
    assert.equal(data.toString('ascii', 1, 4), 'PNG')
    assert.equal(data.readUInt32BE(16), config.width)
    if (kind === 'zimage') {
      assert.equal(data.readUInt32BE(20), config.height)
      assert(imageRequest)
      const { comfyOrigin, request } = await import('../runtime/transport.mjs')
      const history = await request(comfyOrigin + '/history?max_items=1')
      const entry = Object.values(history).at(-1)
      const graph = Object.values(entry.prompt[2])
      const node = (type) => graph.find((n) => n.class_type === type)?.inputs
      assert.equal(entry.status.status_str, 'success')
      assert.equal(node('CLIPTextEncode').text, config.prompt)
      assert.equal(node('KSampler').seed, imageRequest.seed)
      const latent = node('EmptySD3LatentImage')
      assert.deepEqual([latent.width, latent.height], [config.width, config.height])
      const file = Object.values(entry.outputs)
        .find((o) => o.images?.some((i) => i.type === 'output'))
        .images.find((i) => i.type === 'output')
      const query = new URLSearchParams({
        filename: file.filename,
        subfolder: file.subfolder || '',
        type: 'output',
      })
      const native = await fetch(comfyOrigin + '/view?' + query, { redirect: 'error' })
      assert(native.ok)
      const original = Buffer.from(await native.arrayBuffer())
      assert(original.equals(data), 'Download differs from native ComfyUI output')
      config.native = {
        seed: imageRequest.seed,
        width: latent.width,
        height: latent.height,
        steps: node('KSampler').steps,
        sha256: createHash('sha256').update(original).digest('hex'),
      }
    }
  }
  assert.deepEqual(errors, [])
  const folder = 'docs/real-runs/'
  await mkdir(folder, { recursive: true })
  const record = {
    ...config,
    file,
    seconds,
    bytes: data.length,
    sha256: createHash('sha256').update(data).digest('hex'),
    date: new Date().toISOString(),
    platform: process.platform + ' ' + process.arch,
    browser: 'Chrome ' + browser.version(),
  }
  await writeFile(folder + file, data)
  await writeFile(folder + kind + '.json', JSON.stringify(record, null, 2) + '\n')
  await page.screenshot({ path: folder + kind + '.jpg', quality: 90, fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= 390), 'Unexpected overflow')
  await page.screenshot({ path: folder + kind + '-390.jpg', quality: 90, fullPage: true })
  console.log(record)
} finally {
  await browser?.close()
  app.stop()
  await rm(temp, { recursive: true, force: true })
}
