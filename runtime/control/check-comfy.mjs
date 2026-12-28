import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { comfyOrigin, request, json, readImage } from '../transport.mjs'

// No checkpoint, upload, or user-supplied graph. PreviewImage writes only a temporary file.
export async function checkComfy({ call = request, read = readImage, sleep = delay } = {}) {
  const at = Date.now()
  const queue = await call(comfyOrigin + '/queue')
  if (queue.queue_running?.length || queue.queue_pending?.length)
    throw Error('ComfyUI is busy. Wait for the queue to drain.')
  const prompt = {
    1: { class_type: 'EmptyImage', inputs: { width: 64, height: 64, batch_size: 1, color: 0x7843ed } },
    2: {
      class_type: 'ImageScale',
      inputs: { image: ['1', 0], width: 128, height: 96, upscale_method: 'bilinear', crop: 'disabled' },
    },
    3: { class_type: 'PreviewImage', inputs: { images: ['2', 0] } },
  }
  const { prompt_id: id } = await call(comfyOrigin + '/prompt', json({ prompt }))
  if (!id) throw Error('The test graph was rejected.')
  for (let n = 0; n < 50; n++) {
    await sleep(250)
    const job = (await call(comfyOrigin + '/history/' + encodeURIComponent(id)))[id]
    if (!job) continue
    if (job.status?.status_str === 'error') throw Error('ComfyUI could not render the test image.')
    const file = job.outputs?.['3']?.images?.[0]
    if (!file?.filename || file.type !== 'temp') throw Error('The test graph returned no preview.')
    const url =
      comfyOrigin +
      '/view?' +
      new URLSearchParams({ filename: file.filename, type: 'temp', subfolder: file.subfolder || '' })
    const image = await read(url, comfyOrigin)
    const bytes = Buffer.from(image.split(',')[1], 'base64')
    if (
      bytes.length < 24 ||
      bytes.toString('ascii', 1, 4) !== 'PNG' ||
      bytes.readUInt32BE(16) !== 128 ||
      bytes.readUInt32BE(20) !== 96
    )
      throw Error('Unexpected test preview dimensions or format.')
    return { requestId: id, width: 128, height: 96, elapsed: Date.now() - at }
  }
  throw Error('No test result within the time limit. Check ComfyUI history.')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  console.log(await checkComfy())
