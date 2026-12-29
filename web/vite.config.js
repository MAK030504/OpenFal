import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Serve just the public notebook from the helper. The model list and both
// download links must follow the same source in development and on Pages.
const name = 'Studio-Colab.ipynb'
const file = new URL('../runtime/' + name, import.meta.url)
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        studio: fileURLToPath(new URL('index.html', import.meta.url)),
        film: fileURLToPath(new URL('film.html', import.meta.url)),
      },
    },
  },
  // Avoid a dependency reload on first use of the lazy upscaler.
  optimizeDeps: { include: ['onnxruntime-web/wasm'] },
  plugins: [
    {
      name: 'openfal-studio-notebook',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: name, source: readFileSync(file) })
      },
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.split('?')[0] !== '/' + name) return next()
          res.setHeader('Content-Type', 'application/octet-stream')
          res.end(readFileSync(file))
        })
      },
    },
  ],
})
