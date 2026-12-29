export const depthEngine = {
  contract: 1,
  version: '1.0.0',
  run(image, signal, progress) {
    const scale = 518 / Math.max(image.width, image.height)
    const dim = (v) => Math.max(14, 14 * Math.round((scale * v) / 14))
    const canvas = document.createElement('canvas')
    const width = (canvas.width = dim(image.width)),
      height = (canvas.height = dim(image.height))
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, 0, 0, width, height)
    const rgba = ctx.getImageData(0, 0, width, height).data
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./depth-worker.js', import.meta.url), { type: 'module' })
      const end = (e, data) => {
        worker.terminate()
        signal.removeEventListener('abort', abort)
        if (e) reject(Error(e))
        else resolve(data)
      }
      const abort = () => end('Stopped.')
      if (signal.aborted) return abort()
      signal.addEventListener('abort', abort, { once: true })
      worker.onerror = (e) => end(e.message || 'Could not start the depth worker.')
      worker.onmessage = ({ data }) => {
        if (data.message) return progress(data.message)
        end(data.error, data)
      }
      worker.postMessage({ rgba, width, height }, [rgba.buffer])
    })
  },
}
