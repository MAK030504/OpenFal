import pica from 'pica'
const resize = pica()
async function cutout(canvas, signal) {
  const [{ ImageSegmenter }, loader, binary] = await Promise.all([
    import('@mediapipe/tasks-vision'),
    import('@mediapipe/tasks-vision/vision_wasm_internal.js?url'),
    import('@mediapipe/tasks-vision/vision_wasm_internal.wasm?url'),
  ])
  const response = await fetch(
    'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/1/selfie_segmenter.tflite',
    { signal },
  )
  if (!response.ok) throw Error('Could not download the portrait model. Check your connection and try again.')
  const modelAssetBuffer = new Uint8Array(await response.arrayBuffer())
  signal?.throwIfAborted()
  const segmenter = await ImageSegmenter.createFromOptions(
    { wasmLoaderPath: loader.default, wasmBinaryPath: binary.default },
    {
      baseOptions: { modelAssetBuffer },
      runningMode: 'IMAGE',
      outputConfidenceMasks: true,
    },
  )
  try {
    signal?.throwIfAborted()
    const result = segmenter.segment(canvas)
    try {
      const mask = result.confidenceMasks[0],
        values = mask.getAsFloat32Array()
      const ctx = canvas.getContext('2d'),
        pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
      if (values.length !== canvas.width * canvas.height) throw Error('Unexpected mask size')
      for (let i = 0; i < values.length; i++) pixels.data[i * 4 + 3] *= values[i]
      ctx.putImageData(pixels, 0, 0)
    } finally {
      result.close()
    }
  } finally {
    segmenter.close()
  }
}
export async function processImage(data, opts) {
  const { signal } = opts
  signal?.throwIfAborted()
  const picture = new Image()
  picture.src = data
  await picture.decode()
  signal?.throwIfAborted()
  const src = document.createElement('canvas'),
    dest = document.createElement('canvas')
  const [w, h] = opts.crop ? opts.crop.split(':').map(Number) : [picture.width, picture.height]
  const scale = Math.min(picture.width / w, picture.height / h)
  src.width = Math.max(1, Math.round(scale * w))
  src.height = Math.max(1, Math.round(scale * h))
  const ctx = src.getContext('2d')
  ctx.filter = 'contrast(' + opts.contrast + '%)'
  ctx.drawImage(picture, (src.width - picture.width) / 2, (src.height - picture.height) / 2)
  if (opts.cutout) await cutout(src, signal)
  dest.width = Number(opts.width)
  dest.height = Math.max(1, Math.round((dest.width * h) / w))
  if (dest.height > 8192 || dest.width * dest.height > 20000000) throw Error('Use a smaller output size.')
  signal?.throwIfAborted()
  let stop
  const cancelToken = signal && new Promise((_, reject) => {
    stop = () => reject(signal.reason)
    signal.addEventListener('abort', stop, { once: true })
  })
  try {
    await resize.resize(src, dest, { cancelToken })
    signal?.throwIfAborted()
    const output = dest.toDataURL('image/png')
    if (!output.startsWith('data:image/png;')) throw Error('Use a smaller output size.')
    return output
  } finally {
    signal?.removeEventListener('abort', stop)
  }
}
