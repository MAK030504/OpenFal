import { mediaNodes } from './media-nodes.js'
import { db } from '../console/store.js'
import { comparisonEngine } from '../sandbox/engine.js'
import { kinds, nativeSize } from './graph.js'
const moduleFor = (run) => ({ contract: 1, version: '1.0.0', run })
async function readRemote(url) {
  if (url.startsWith('data:')) return url
  const r = await fetch(url, {
    referrerPolicy: 'no-referrer',
    credentials: 'omit',
    signal: AbortSignal.timeout(60000),
  })
  if (!r.ok) throw Error('Open the source result in Queue. The media host blocked downloads.')
  const data = await r.blob()
  if (data.size > 32 * 1024 * 1024) throw Error('Image too large for this graph. Open Queue.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(Error('Could not load result.'))
    reader.readAsDataURL(data)
  })
}
async function filter(src, style) {
  const img = new Image()
  img.src = src
  await img.decode()
  if (img.width * img.height > 20000000) throw Error('Use a smaller image.')
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  const rgb = {
    Monochrome: [1, 1, 1],
    Warm: [1.1, 1, 0.86],
    Cool: [0.85, 1, 1.13],
    'High contrast': [1, 1, 1],
    Vintage: [1.06, 0.95, 0.78],
  }[style]
  ctx.drawImage(img, 0, 0)
  const pixels = ctx.getImageData(0, 0, img.width, img.height)
  const p = pixels.data
  for (let i = 0; i < p.length; i += 4) {
    const gray = 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]
    for (let c = 0; c < 3; c++) {
      const v = p[i + c]
      p[i + c] =
        style === 'Monochrome'
          ? gray
          : style === 'High contrast'
            ? 128 + (v - 128) * 1.38
            : style === 'Vintage'
              ? rgb[c] * (0.55 * v + 0.35 * gray + 24)
              : v * rgb[c]
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}
export function createNodes({ runner, modules, overrides = {} }) {
  const engine = comparisonEngine({ runner, ...modules })
  const image = moduleFor(async ({ node, input, stopped, progress }) => {
    const item = {
      id: node.model || node.type,
      model: node.model,
      category: 'text-to-image',
      provider: node.type,
    }
    const args = await engine.prepare(item, {
      mode: item.category,
      images: [],
      prompt: input,
      ratio: '3:2',
      seed: node.seed,
    })
    Object.assign(args.input, nativeSize(node))
    if (stopped()) throw Error('Stopped before submission.')
    const url = await engine.execute(args, (patch) => progress(patch.requestId || patch.state), stopped)
    return readRemote(url)
  })
  const transform = moduleFor(async ({ node, input, stopped, progress }) => {
    const edit = await import('../tools/image.js')
    const [x, y] = node.model.split(':').map(Number)
    const task = {
      subject: 'background-remover',
      cutout: 'background-remover',
      upscale: 'image-upscaler',
      crop: 'resize-image',
      extend: 'image-extender',
    }[node.type]
    return edit.transform(input, task, {
      width: Math.round((1024 * x) / Math.max(x, y)),
      height: Math.round((1024 * y) / Math.max(x, y)),
      fill: 'Blur',
      x: 50,
      y: 50,
      factor: node.model,
      subject: node.type === 'subject' ? 'auto' : 'portrait',
      runner,
      cancelled: stopped,
      progress: (n, total, stage) => progress(stage ? stage + ' · ' + n + '%' : 'Tile ' + n + ' / ' + total),
    })
  })
  const local = moduleFor(async ({ node, input, stopped, progress }) => {
    const { id } = await runner.control({
      action: 'submit',
      name: node.model,
      input: { prompt: input, seed: node.seed },
    })
    progress(id)
    for (let i = 0; i < 900 && !stopped(); i++) {
      const state = await runner.control({ action: 'result', id })
      if (state.status === 'completed') return state.image
      if (!['queued', 'running'].includes(state.status)) throw Error(state.error || state.status)
      await new Promise((r) => setTimeout(r, 1000))
    }
    throw Error('Tracking stopped. Check Local queue.')
  })
  const nodes = {
    prompt: moduleFor(({ node }) => node.prompt.trim()),
    suffix: moduleFor(({ node, input }) => [input, node.prompt.trim()].filter(Boolean).join(', ')),
    browser: image,
    sprite: moduleFor(({ node, input, signal, progress }) =>
      runner.render(
        {
          provider: 'sprite',
          model: 'mini-pixel-art/l-p1',
          prompt: input,
          seed: node.seed,
          width: 16,
          height: 16,
        },
        { signal, onProgress: (n, label) => progress(label + ' · ' + n + '%') },
      ),
    ),
    pixelScale: moduleFor(async ({ node, input }) => {
      const img = new Image()
      img.src = input
      await img.decode()
      if (img.width * img.height > 20000000) throw Error('Choose a smaller image before resizing.')
      const canvas = document.createElement('canvas')
      const scale = Number(node.model) / Math.max(img.width, img.height)
      canvas.width = Math.max(1, Math.round(img.width * scale))
      canvas.height = Math.max(1, Math.round(img.height * scale))
      const context = canvas.getContext('2d')
      context.imageSmoothingEnabled = false
      context.drawImage(img, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL()
    }),
    speech: moduleFor(async ({ node, input, signal, progress }) => {
      const { speechEngine } = await import('../media/speech.js')
      const voice = { Heart: 'af_heart', Bella: 'af_bella', Michael: 'am_michael', Emma: 'bf_emma' }[
        node.model
      ]
      const engine = speechEngine()
      try {
        return await engine.run(
          { prompt: input, voice, speed: 1 },
          signal || new AbortController().signal,
          progress,
        )
      } finally {
        engine.dispose()
      }
    }),
    level: moduleFor(async ({ node, input }) => {
      const { levelSpeech } = await import('../on-device/kokoro.ts')
      return levelSpeech(input, -Number(node.model.slice(1).split(' ')[0]))
    }),
    audioOutput: moduleFor(({ input }) => input),
    comfyui: image,
    fal: image,
    replicate: image,
    imagineart: image,
    deployment: local,
    asset: moduleFor(async ({ node }) => {
      const asset = await db.assets.get(node.model)
      if (!asset) throw Error('Select an available image from Assets.')
      return asset.data
    }),
    filter: moduleFor(({ node, input }) => filter(input, node.model)),
    cutout: transform,
    subject: transform,
    crop: transform,
    extend: transform,
    upscale: transform,
    output: moduleFor(({ input }) => input),
    ...mediaNodes({ moduleFor, runner, engine, readRemote }),
    ...overrides,
  }
  for (const [type, m] of Object.entries(nodes))
    if (
      !Object.hasOwn(kinds, type) ||
      m.contract !== 1 ||
      typeof m.run !== 'function' ||
      !/^\d+\.\d+\.\d+$/.test(m.version)
    )
      throw Error('Invalid workflow module ' + type)
  return Object.freeze(nodes)
}
