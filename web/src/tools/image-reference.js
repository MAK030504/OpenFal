export const readReference = (file, onSize) =>
  new Promise((resolve, reject) => {
    if (!file.size || file.size > 8 * 1024 * 1024 || !/^image\/(png|webp|jpeg)$/.test(file.type))
      return reject(Error('Choose a PNG, JPEG or WebP up to 8 MiB.'))
    const reader = new FileReader()
    reader.onerror = () => reject(Error('Cannot read the image.'))
    reader.onload = async () => {
      try {
        const img = new Image()
        img.src = reader.result
        await img.decode()
        if (img.naturalWidth * img.naturalHeight > 24000000)
          throw Error('Choose a picture no larger than 24 megapixels.')
        onSize?.({ width: img.naturalWidth, height: img.naturalHeight, size: file.size })
        resolve(reader.result)
      } catch (e) {
        reject(e)
      }
    }
    reader.readAsDataURL(file)
  })
