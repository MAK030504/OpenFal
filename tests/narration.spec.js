import { test, expect } from '@playwright/test'

async function watch(video) {
  await expect.poll(() => video.evaluate((v) => v.readyState)).toBeGreaterThanOrEqual(2)
  const stats = await video.evaluate(async (v) => {
    const track = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(
      await (await fetch(v.src)).arrayBuffer(),
    )
    const samples = track.getChannelData(0)
    const rms = Math.sqrt(samples.reduce((n, s) => n + s * s, 0) / samples.length)
    await new Promise((resolve, reject) => {
      v.onseeked = resolve
      v.onerror = reject
      v.currentTime = v.duration / 2
    })
    const ctx = document.createElement('canvas').getContext('2d')
    ctx.drawImage(v, 0, 0, 160, 90)
    const colors = new Set(new Uint32Array(ctx.getImageData(0, 0, 160, 90).data.buffer)).size
    return { rms, colors, voice: track.duration, video: v.duration, w: v.videoWidth, h: v.videoHeight }
  })
  expect(stats.rms).toBeGreaterThan(0.001)
  expect(stats.colors).toBeGreaterThan(10)
  expect(stats.voice).toBeGreaterThan(0.5)
  expect(stats.video).toBeGreaterThanOrEqual(stats.voice - 0.08)
  expect([stats.w, stats.h]).toEqual([1280, 720])
  return stats
}

test('create spoken captions and replace the sound of a local video from files', async ({ page }) => {
  test.setTimeout(90000)
  await page.route('https://**', (r) => r.abort())
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/#tools/ugc')
  const clip = page.locator('.ft-clip')
  const button = clip.getByText('Create clip')
  const message = clip.getByRole('status')
  const track = clip.locator('[name=narration]')
  await clip.locator('summary').click()
  await expect(clip.locator('[name=movie]')).toBeHidden()
  await page.getByLabel('Video prompt').fill('A spoken caption')
  await track.setInputFiles({ name: 'invalid.wav', mimeType: 'audio/wav', buffer: Buffer.from('oops') })
  await button.click()
  await expect(message).toContainText('Choose a WAV')
  await track.setInputFiles('docs/real-runs/speech.wav')
  for (const format of ['mp4', 'webm']) {
    await clip.locator('[name=format]').selectOption(format)
    const supports = await page.evaluate(
      async (format) =>
        typeof AudioEncoder !== 'undefined' &&
        (
          await AudioEncoder.isConfigSupported({
            codec: format === 'mp4' ? 'mp4a.40.2' : 'opus',
            sampleRate: 48000,
            numberOfChannels: 1,
            bitrate: 128000,
          })
        ).supported,
      format,
    )
    await button.click()
    if (!supports && format === 'mp4') {
      await expect(message).toContainText('AAC audio encoding is unavailable')
      continue
    }
    await expect(message).toContainText('Ready', { timeout: 25000 })
    await expect(clip.locator('a')).toHaveAttribute('download', 'openfal-clip.' + format)
    await watch(clip.locator('video'))
  }
  await clip.locator('[name=mode]').selectOption('dub')
  await expect(clip.getByLabel('Scene photos')).toBeHidden()
  await button.click()
  await expect(message).toContainText('source video')
  await clip.getByLabel('Source video').setInputFiles('docs/real-runs/story.mp4')
  await button.click()
  await expect(message).toContainText('Ready', { timeout: 30000 })
  const movie = await watch(clip.locator('video'))
  expect(movie.video).toBeGreaterThanOrEqual(3)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
})
