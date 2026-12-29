// Stay off the UI thread. Terminating the worker cancels downloading and inference.
import { KokoroTTS, env } from 'kokoro-js'
import wasm from '../../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm?url'
import mjs from '../../../node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.mjs?url'
env.wasmPaths = { wasm: new URL(wasm, self.location.href).href, mjs: new URL(mjs, self.location.href).href }
let pipeline
const progress = (message) => self.postMessage({ message })
self.onmessage = async ({ data: { prompt, voice, speed } }) => {
  try {
    pipeline ??= await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (e) => {
        if (e.status === 'progress' && e.file.endsWith('.onnx'))
          progress('Model · ' + Math.round(e.progress) + '%')
      },
    })
    progress('Synthesizing speech on this device…')
    const audio = await pipeline.generate(prompt, { voice, speed })
    self.postMessage({ blob: audio.toBlob() })
  } catch (e) {
    self.postMessage({ error: e.message || 'Speech generation failed.' })
  }
}
