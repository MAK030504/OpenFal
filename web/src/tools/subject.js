function plane(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')
}
async function mask(data, { cancelled, progress }) {
  const worker = new Worker(new URL('./subject-worker.js', import.meta.url), { type: 'module' })
  let timer
  try {
    return await new Promise((resolve, reject) => {
      timer = setInterval(() => {
        if (cancelled?.()) reject(Error('Stopped.'))
      }, 100)
      worker.onerror = () => reject(Error('The subject finder could not start. Try refreshing the tab.'))
      worker.onmessage = ({ data }) => {
        if (data.error) reject(Error(data.error))
        else if (data.alpha) resolve(data.alpha)
        else progress?.(Math.round(data.value * 100), 100, data.stage)
      }
      worker.postMessage(data, [data.buffer])
    })
  } finally {
    clearInterval(timer)
    worker.terminate()
  }
}
export async function subject(image, options) {
  const w = image.naturalWidth,
    h = image.naturalHeight
  if (w * h > 20000000 || Math.max(w, h) > 8192)
    throw Error('Choose an image up to 20 megapixels and 8192 pixels per side.')
  const preview = plane(320, 320)
  preview.fillStyle = '#fff'
  preview.fillRect(0, 0, 320, 320)
  preview.imageSmoothingQuality = 'high'
  preview.drawImage(image, 0, 0, 320, 320)
  const pixels = preview.getImageData(0, 0, 320, 320)
  const alpha = await mask(pixels.data.slice(), options)
  const trim = Math.max(-0.4, Math.min(0.4, Number(options.trim || 0) / 100))
  for (let i = 0; i < alpha.length; i++) {
    const a = alpha[i] / 255
    // Adjust the transition without exposing fully transparent pixels.
    pixels.data[4 * i + 3] = 255 * (a - 4 * trim * a * (1 - a))
  }
  preview.putImageData(pixels, 0, 0)
  const out = plane(w, h)
  out.drawImage(image, 0, 0)
  out.globalCompositeOperation = 'destination-in'
  out.imageSmoothingQuality = 'high'
  out.drawImage(preview.canvas, 0, 0, w, h)
  return out.canvas.toDataURL('image/png')
}
