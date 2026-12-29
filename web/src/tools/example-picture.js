// Our illustrations are AVIF files. Tools and model providers expect a JPEG,
// so an illustration that is opened as a photo is converted first.
export async function examplePicture(url, signal, options) {
  const response = await fetch(url, { signal, ...options })
  if (!response.ok) throw Error('Picture unavailable.')
  const file = await response.blob()
  if (file.type !== 'image/avif') return file
  const image = await createImageBitmap(file)
  const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height })
  canvas.getContext('2d').drawImage(image, 0, 0)
  image.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('Picture unavailable.'))), 'image/jpeg', 0.95))
}
