export async function fileData(f) {
  if (!f || !['image/jpeg', 'image/png', 'image/webp'].includes(f.type) || f.size > 8 * 1024 * 1024)
    throw Error('Choose a PNG, JPEG or WebP up to 8 MB.')
  const bitmap = await createImageBitmap(f).catch(() => {
    throw Error('This picture cannot be read. Choose a valid PNG, JPEG or WebP and try again.')
  })
  const pixels = bitmap.width * bitmap.height
  bitmap.close()
  if (pixels > 24000000) throw Error('Choose an image smaller than 24 megapixels.')
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(f)
  })
}
