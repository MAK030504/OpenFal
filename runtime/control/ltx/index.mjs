import { randomUUID } from 'node:crypto'
import { comfyOrigin, request, json } from '../../transport.mjs'
import text from './video-0.json' with { type: 'json' }
import frame from './video-1.json' with { type: 'json' }
import pair from './video-2.json' with { type: 'json' }

const sizes = {
  '16:9': [768, 448],
  '9:16': [448, 768],
  '1:1': [576, 576],
  '4:3': [704, 512],
  '3:4': [512, 704],
  '21:9': [896, 384],
}
const folders = { UNETLoader: 'diffusion_models', CLIPLoader: 'text_encoders', VAELoader: 'vae' }
const graphs = [text, frame, pair]
const jobs = new Set()
const meta = (graph) => Object.values(graph).filter((node) => node.class_type in folders)
export async function inspect(count, call = request) {
  if (!Number.isInteger(count) || count < 0 || count > 2) throw Error('Choose zero, one or two frames.')
  const graph = structuredClone(graphs[count])
  const classes = [...new Set(Object.values(graph).map((node) => node.class_type))]
  const defs = await call(comfyOrigin + '/object_info', {}, 12000)
  const nodes = classes.filter((type) => !defs[type])
  const files = []
  for (const node of meta(graph)) {
    for (const [field, value] of Object.entries(node.inputs)) {
      if (typeof value !== 'string' || !value.endsWith('.safetensors')) continue
      const definition = defs[node.class_type]?.input?.required?.[field]
      const options = Array.isArray(definition?.[0]) ? definition[0] : definition?.[1]?.options
      const match =
        Array.isArray(options) &&
        options.find((v) => typeof v === 'string' && v.split(/[\\/]/).pop() === value)
      files.push({ file: value, folder: folders[node.class_type], installed: !!match })
      if (match) node.inputs[field] = match
    }
  }
  return {
    graph,
    report: { nodes, files, ready: !nodes.length && files.length === 4 && files.every((f) => f.installed) },
  }
}
function frameBlob(value) {
  const match =
    typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,([a-zA-Z0-9+/=]+)$/.exec(value)
  if (!match || match[2].length > 6 * 1024 * 1024)
    throw Error('Use PNG, JPEG or WebP frames of at most 4 MiB each.')
  const bytes = Buffer.from(match[2], 'base64')
  if (bytes.length > 4 * 1024 * 1024) throw Error('Use at most 4 MiB per frame.')
  const valid =
    match[1] === 'png'
      ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      : match[1] === 'jpeg'
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
  if (!valid) throw Error('Frame type does not match file.')
  const body = new FormData()
  body.append('image', new Blob([bytes], { type: 'image/' + match[1] }), randomUUID() + '.' + match[1])
  return body
}
async function readVideo(file) {
  const res = await fetch(
    comfyOrigin +
      '/view?' +
      new URLSearchParams({ filename: file.filename, subfolder: file.subfolder || '', type: 'output' }),
    { redirect: 'error', signal: AbortSignal.timeout(90000) },
  )
  if (
    !res.ok ||
    !['video/mp4', 'application/octet-stream'].includes(res.headers.get('content-type')?.split(';')[0])
  )
    throw Error('Fetch the MP4 in ComfyUI instead.')
  let bytes = 0
  const chunks = []
  for await (const chunk of res.body) {
    bytes += chunk.length
    if (bytes > 48 * 1024 * 1024) throw Error('Video exceeds 48 MiB. Open the saved file in ComfyUI.')
    chunks.push(chunk)
  }
  const buffer = Buffer.concat(chunks)
  if (buffer.toString('ascii', 4, 8) !== 'ftyp') throw Error('Unexpected video format.')
  return 'data:video/mp4;base64,' + buffer.toString('base64')
}

export async function localVideo(input, { call = request, read = readVideo, owned = jobs } = {}) {
  if (input.action === 'inspect') return (await inspect(input.count, call)).report
  if (input.action === 'status') {
    const { id } = input
    if (!owned.has(id)) throw Error('Unknown local video. Check ComfyUI history.')
    const entry = (await call(comfyOrigin + '/history/' + encodeURIComponent(id)))[id]
    if (!entry || entry.status?.status_str === 'running') return { state: 'pending' }
    if (entry.status?.status_str === 'error') throw Error('Video generation failed. Check ComfyUI history.')
    const out = entry.outputs?.[9]
    const file = [out?.images, out?.videos, out?.gifs]
      .flat()
      .find((f) => f?.filename?.endsWith('.mp4') && f.type === 'output')
    if (!file) throw Error('No MP4 found. Check the saved files in ComfyUI.')
    return { state: 'completed', video: await read(file) }
  }
  if (input.action !== 'submit') throw Error('Unknown video operation.')
  const { prompt, ratio, seconds, seed, images = [] } = input
  if (
    typeof prompt !== 'string' ||
    !prompt.trim() ||
    prompt.length > 2000 ||
    !Object.hasOwn(sizes, ratio) ||
    ![3, 4, 5, 6, 8, 10].includes(seconds) ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 2147483647 ||
    !Array.isArray(images) ||
    images.length > 2
  )
    throw Error('Check prompt, seed, aspect, duration and frames.')
  const uploads = images.map(frameBlob)
  const { graph, report } = await inspect(uploads.length, call)
  if (!report.ready) throw Error('ComfyUI requires additional nodes or model files. Check setup first.')
  graph['100'].inputs.value = prompt.trim()
  graph['17'].inputs.noise_seed = seed
  const [width, height] = sizes[ratio],
    frames = seconds * 24 + 1
  Object.assign(graph['6'].inputs, { width, height, length: frames })
  graph['15'].inputs.frames_number = frames
  for (const [i, body] of uploads.entries()) {
    const { name } = await call(comfyOrigin + '/upload/image', { method: 'POST', body })
    if (!name) throw Error('Frame upload failed.')
    graph[i ? 30 : 10].inputs.image = name
  }
  const { prompt_id: id } = await call(comfyOrigin + '/prompt', json({ prompt: graph }))
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(id)) throw Error('ComfyUI did not return a job ID.')
  owned.add(id)
  if (owned.size > 64) owned.delete(owned.values().next().value)
  return { state: 'submitted', id }
}
