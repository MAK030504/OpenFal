// Shared browser/runner renderer. Center-crop each source into a separate half
// of a single 16:9 motion reference. Never stretch either image.
export function composePair(canvas, left, right) {
  canvas.width = 1024
  canvas.height = 576
  const context = canvas.getContext('2d')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, 1024, 576)
  for (const [index, image] of [left, right].entries()) {
    const { width, height } = image
    if (!width || !height || width * height > 24000000)
      throw Error('Use two pictures up to 24 megapixels each.')
    const scale = Math.max(512 / width, 576 / height)
    const w = 512 / scale,
      h = 576 / scale
    context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h, index * 512, 0, 512, 576)
  }
  return canvas.toDataURL('image/png')
}

export async function pairPictures(left, right) {
  const photos = await Promise.all(
    [left, right].map(async (src) => {
      if (!/^data:image\/(png|jpeg|webp);base64,/.test(src)) throw Error('Choose two pictures.')
      const image = new Image()
      image.src = src
      await image.decode().catch(() => {
        throw Error('Choose a readable picture and try again.')
      })
      return image
    }),
  )
  return composePair(document.createElement('canvas'), ...photos)
}
