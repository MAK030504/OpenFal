import { defineConfig } from 'vite'

// Keep first use of the lazy upscaler from triggering a Vite dependency reload mid-edit.
export default defineConfig({ optimizeDeps: { include: ['onnxruntime-web/wasm'] } })
