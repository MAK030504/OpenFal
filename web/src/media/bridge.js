// Never put a prompt, file or signed result URL in history.
let transfer
export function handOff(route, params) {
  transfer = { route, params }
  location.hash = route
}
export function take(route) {
  const item = transfer
  transfer = undefined
  return item?.route === route ? item.params : undefined
}
export function resultKind(url, mime = '') {
  const type = mime.toLowerCase().split(';')[0]
  if (!/^https:\/\//i.test(url)) return ''
  const path = url.split(/[?#]/)[0]
  if (/\.glb$/i.test(path) || type === 'model/gltf-binary') return 'mesh'
  if (/\.(mp3|aac|m4a|flac|wav|opus|ogg)$/i.test(path) || type.startsWith('audio/')) return 'audio'
  if (/\.(mp4|webm|mov)$/i.test(path) || type.startsWith('video/')) return 'video'
  if (/\.(jpe?g|webp|png|avif|gif)$/i.test(path) || type.startsWith('image/')) return 'img'
  return ''
}
export async function readResult(url, signal) {
  if (!/^https:\/\//i.test(url)) throw Error('Use an HTTPS result.')
  const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' })
  if (!response.ok)
    throw Error('Could not read the original file. Download it from Queue and reopen it here.')
  const parts = []
  let total = 0
  for await (const chunk of response.body) {
    total += chunk.length
    if (total > 64 * 1024 * 1024) throw Error('Choose a file under 64 MiB.')
    parts.push(chunk)
  }
  return new Blob(parts, { type: response.headers.get('content-type') || '' })
}
