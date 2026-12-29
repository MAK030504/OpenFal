import 'cropperjs'

// Cropper.js owns mouse and touch interactions. The position and zoom fields
// are also usable by keyboard. Keep both views of the same crop synchronized.
export function framing(photo, fields, signal, change) {
  const host = document.createElement('div')
  host.className = 'ft-reframe'
  host.hidden = true
  host.innerHTML =
    '<cropper-canvas><canvas></canvas><cropper-selection movable precise><cropper-grid bordered></cropper-grid><cropper-handle action="move" theme-color="transparent"></cropper-handle></cropper-selection></cropper-canvas>'
  photo.append(host)
  const area = host.querySelector('cropper-canvas'),
    image = host.querySelector('canvas'),
    frame = host.querySelector('cropper-selection')
  let drawing = false,
    url,
    request = 0
  const contain = (n, max) => Math.max(0, Math.min(n, max))
  const place = () => {
    if (
      host.hidden ||
      !host.clientWidth ||
      !image.width ||
      !fields.width.valueAsNumber ||
      !fields.height.valueAsNumber
    )
      return
    const size = Math.min(host.clientWidth / image.width, host.clientHeight / image.height)
    const w = image.width * size,
      h = image.height * size
    area.style.width = w + 'px'
    area.style.height = h + 'px'
    const ratio = fields.width.valueAsNumber / fields.height.valueAsNumber
    const sw = (Math.min(w, ratio * h) * 100) / fields.zoom.valueAsNumber,
      sh = sw / ratio
    drawing = true
    frame.$change(
      ((w - sw) * fields.x.valueAsNumber) / 100,
      ((h - sh) * fields.y.valueAsNumber) / 100,
      sw,
      sh,
    )
    drawing = false
  }
  frame.addEventListener('change', (e) => {
    if (drawing || host.hidden) return
    const { x, y, width, height } = e.detail
    const maxX = Math.max(0, parseFloat(area.style.width) - width)
    const maxY = Math.max(0, parseFloat(area.style.height) - height)
    const prevX = fields.x.value, prevY = fields.y.value
    if (maxX > 0.01) fields.x.value = (100 * contain(x, maxX)) / maxX
    if (maxY > 0.01) fields.y.value = (100 * contain(y, maxY)) / maxY
    e.preventDefault()
    place()
    if (fields.x.value !== prevX || fields.y.value !== prevY) change?.(false)
  })
  // Commit once per drag. Keep the form change event for other consumers.
  area.addEventListener('actionend', () => {
    change?.(true)
    fields.x.dispatchEvent(new Event('change', { bubbles: true }))
  })
  const observer = new ResizeObserver(place)
  observer.observe(host)
  signal?.addEventListener(
    'abort',
    () => {
      request++
      observer.disconnect()
    },
    { once: true },
  )
  return {
    hide() {
      request++
      host.hidden = true
    },
    async show(source) {
      const key = ++request
      if (url !== source) {
        const picture = new Image()
        picture.src = source
        await picture.decode()
        if (signal?.aborted || key !== request) return
        const scale = Math.min(1, 1500 / Math.max(picture.naturalWidth, picture.naturalHeight))
        image.width = Math.max(1, Math.round(scale * picture.naturalWidth))
        image.height = Math.max(1, Math.round(scale * picture.naturalHeight))
        image.getContext('2d').drawImage(picture, 0, 0, image.width, image.height)
        url = source
      }
      host.hidden = false
      place()
    },
  }
}
export function encoded(canvas, { format, quality }) {
  const type = ['jpeg', 'webp'].includes(format) ? format : 'png'
  if (type === 'jpeg') {
    const ctx = canvas.getContext('2d')
    ctx.globalCompositeOperation = 'destination-over'
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  const url = canvas.toDataURL('image/' + type, Number(quality || 92) / 100)
  if (!url.startsWith('data:image/' + type + ';'))
    throw Error('Choose PNG. This browser cannot save the selected format.')
  return url
}
export function fileInfo(url) {
  const [head, data] = url.split(',')
  const bytes = (data.length * 3) / 4 - (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0)
  const ext = head.split('/')[1].split(';')[0].replace('jpeg', 'jpg')
  return { ext, bytes }
}
