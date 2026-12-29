// Depth Anything V2 Small. Reuse OpenHiggsfield's validated ONNX artifact and preprocessing.
import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import mjs from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url'
const url =
  'https://huggingface.co/onnx-community/depth-anything-v2-small/resolve/4472b7362082ad9968fee890ca0f1e5aca36b93d/onnx/model_quantized.onnx'
const expected = 'fcf51f1b230362b28690bb9d1809bf0431f29cad20534e3f589bd7285547f20d'
ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: new URL(wasm, location.href).href, mjs: new URL(mjs, location.href).href }
ort.env.logLevel = 'error'
async function model() {
  let cache, saved
  const unavailable = 'Allow browser storage or free up space to keep this model for next time.'
  try {
    cache = await self.caches?.open('openfal-depth-v1')
    saved = await cache?.match(url)
  } catch {
    cache = null
  }
  const response = saved || (await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' })
    .catch(() => null))
  if (!response?.ok || !response.body)
    throw Error('Could not load the depth model. Check your connection and try again.')
  const pieces = []
  let loaded = 0, last = 0
  for await (const piece of response.body) {
    loaded += piece.byteLength
    if (loaded > 40 * 1024 * 1024)
      throw Error('The depth model download was larger than expected. Check your connection and retry.')
    pieces.push(piece)
    if (!saved && loaded - last > 1000000) {
      last = loaded
      self.postMessage({ message: 'Downloading the depth model · ' + (loaded / 1e6).toFixed(1) + ' MB' })
    }
  }
  self.postMessage({ message: 'Checking the depth model…' })
  const bytes = await new Blob(pieces).arrayBuffer()
  const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('')
  if (digest !== expected) {
    await cache?.delete(url)
    throw Error('The depth model failed its file check. Retry the download.')
  }
  if (!saved && cache) {
    try {
      await cache.put(url, new Response(bytes))
    } catch {
      cache = null
    }
  }
  if (!cache) self.postMessage({ message: unavailable })
  const session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })
  return { session, storageWarning: cache ? '' : unavailable }
}
self.onmessage = async ({ data: { rgba, width, height } }) => {
  try {
    const { session, storageWarning } = await model()
    self.postMessage({ message: 'Measuring relative depth on this device…' })
    const area = width * height,
      input = new Float32Array(area * 3)
    for (let c = 0; c < 3; c++) {
      const mean = [0.485, 0.456, 0.406][c],
        sigma = [0.229, 0.224, 0.225][c]
      for (let i = 0; i < area; i++) input[c * area + i] = (rgba[i * 4 + c] / 255 - mean) / sigma
    }
    const result = await session.run({
      [session.inputNames[0]]: new ort.Tensor('float32', input, [1, 3, height, width]),
    })
    const { data, dims } = result[session.outputNames[0]]
    let low = Infinity,
      high = -Infinity
    for (const n of data) {
      low = Math.min(low, n)
      high = Math.max(high, n)
    }
    if (!(high > low)) throw Error('No depth variation was detected in this image.')
    const pixels = Uint8Array.from(data, (n) => Math.round((255 * (n - low)) / (high - low)))
    const [h, w] = dims.slice(-2)
    self.postMessage({ pixels, w, h, storageWarning }, [pixels.buffer])
  } catch (e) {
    self.postMessage({ error: e.message || 'Depth estimation failed.' })
  }
}
