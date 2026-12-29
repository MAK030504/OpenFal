import { readFileSync, readdirSync, createReadStream } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

// Keep the editor's relative script, style and worker paths intact under a Pages base.
export function editorAssets(name, folder) {
  const dir = fileURLToPath(new URL(folder, import.meta.url))
  const mime = {
    '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff',
    '.wasm': 'application/wasm', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg',
    '.txt': 'text/plain', '.md': 'text/plain', '.gif': 'image/gif', '.ttf': 'font/ttf',
  }
  const files = () => new Map(readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
    .map((entry) => {
      const path = join(entry.parentPath, entry.name)
      return [name + '/' + relative(dir, path).split(sep).join('/'), path]
    }))
  return {
    name: 'openfal-editor-' + name,
    generateBundle() {
      for (const [fileName, path] of files())
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
    configureServer(server) {
      const assets = files()
      server.middlewares.use((req, res, next) => {
        const path = assets.get(req.url?.split('?')[0].slice(1))
        if (!path) return next()
        res.setHeader('Content-Type', mime[extname(path)] || 'application/octet-stream')
        createReadStream(path).on('error', next).pipe(res)
      })
    },
  }
}
