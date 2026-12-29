import { cancelPrompt } from '../workflows/cancel-prompt.mjs'
import { request, readImage, json, comfyOrigin } from '../transport.mjs'
import { checkpointDir } from '../models.mjs'
import { loadImage } from '@napi-rs/canvas'
import { randomUUID, createHash } from 'node:crypto'
import { writeFile, readFile, mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { setTimeout as wait } from 'node:timers/promises'
const name = 'RealESRGAN_x2plus.pth'
const upstream = 'https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.1/' + name
const sha = '49fafd45f8fd7aa8d31ab2a22d14d91b536c34494a5cfe31eb5d89c2fa266abb'
async function folder() {
  const checkpoints = await checkpointDir()
  if (!checkpoints) throw Error('Set COMFYUI_DIR first.')
  return join(checkpoints, '..', 'upscale_models')
}
function verify(bytes) {
  if (bytes.length !== 67061725 || createHash('sha256').update(bytes).digest('hex') !== sha)
    throw Error('Real-ESRGAN model verification failed.')
}
export async function installUpscaler(source, signal) {
  const dir = await folder()
  const destination = join(dir, name)
  const existing = await readFile(destination).catch((error) => {
    if (error.code !== 'ENOENT') throw error
  })
  if (existing) {
    verify(existing)
    return 'Already installed and verified.'
  }
  let data
  if (source) data = await readFile(source)
  else {
    const r = await fetch(upstream, { signal: AbortSignal.any([AbortSignal.timeout(600000), ...(signal ? [signal] : [])]) })
    if (!r.ok) throw Error('Download failed with HTTP ' + r.status)
    data = Buffer.from(await r.arrayBuffer())
  }
  signal?.throwIfAborted()
  verify(data)
  await mkdir(dir, { recursive: true })
  await writeFile(destination, data, { flag: 'wx', mode: 0o600 })
  return 'Verified and installed ' + name
}
export function upscaleGraph(upload) {
  const node = (class_type, inputs) => ({ class_type, inputs })
  return {
    1: node('LoadImage', { image: upload }),
    2: node('UpscaleModelLoader', { model_name: name }),
    3: node('ImageUpscaleWithModel', { upscale_model: ['2', 0], image: ['1', 0] }),
    4: node('PreviewImage', { images: ['3', 0] }),
  }
}
export async function upscale(
  { image, action },
  {
    call = request,
    read = readImage,
    sleep = wait,
    signal, post, install = installUpscaler,
    check = async () => verify(await readFile(join(await folder(), name))),
  } = {},
) {
  if (action === 'install') return { message: await install(undefined, signal) }
  if (action === 'inspect') {
    try {
      await check()
      return { ready: true }
    } catch (error) {
      if (error.code === 'ENOENT') return { ready: false, bytes: 67061725 }
      throw error
    }
  }
  const encoded = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(image)
  if (!encoded || encoded[2].length > 12 * 1024 * 1024) throw Error('Choose an image up to 8 MiB.')
  const data = Buffer.from(encoded[2], 'base64')
  if (data.length > 8 * 1024 * 1024) throw Error('Choose an image up to 8 MiB.')
  const decoded = await loadImage(data)
  if (decoded.width * decoded.height > 2500000 || Math.max(decoded.width, decoded.height) > 4096)
    throw Error('Use an image up to 2.5 MP and 4096 pixels per side.')
  try {
    await check()
  } catch {
    throw Error('Install the verified Real-ESRGAN model in the Image Upscaler, then try again.')
  }
  signal?.throwIfAborted()
  const upload = new FormData()
  upload.append('image', new Blob([data], { type: 'image/' + encoded[1] }), randomUUID() + '.' + encoded[1])
  const file = await call(comfyOrigin + '/upload/image', { method: 'POST', body: upload })
  if (!file.name) throw Error('ComfyUI did not accept the image.')
  signal?.throwIfAborted()
  const { prompt_id: id } = await call(comfyOrigin + '/prompt', json({ prompt: upscaleGraph(file.name) }))
  if (!id) throw Error('ComfyUI rejected the upscale graph.')
  for (let i = 0; i < 600; i++) {
    if (signal?.aborted) {
      await cancelPrompt(id, call, post)
      signal.throwIfAborted()
    }
    await sleep(750)
    const result = (await call(comfyOrigin + '/history/' + encodeURIComponent(id)))[id]
    if (!result) continue
    if (result.status?.status_str === 'error') throw Error('ComfyUI upscale failed. Inspect the local queue.')
    const output = result.outputs?.[4]?.images?.[0]
    if (!output?.filename || output.type !== 'temp') throw Error('No temporary image returned.')
    const url =
      comfyOrigin +
      '/view?' +
      new URLSearchParams({ filename: output.filename, subfolder: output.subfolder || '', type: 'temp' })
    return { image: await read(url, comfyOrigin), id }
  }
  throw Error('Upscale timed out. Check the local queue.')
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== '--install')
    throw Error('Run with --install to download the 67 MB Real-ESRGAN model.')
  console.log(await installUpscaler(process.argv[3]))
}
