// Reuse the clip editor's readers and its MP4 and WebM muxers. The editor
// retains the original blobs and only opens one visual source at a time.
import { readMovie } from '../tools/movie-reader.js'
import { narration } from '../tools/narration.js'
import { encodeFrames } from '../tools/media-export.js'

export const shapes = { Wide: [1280, 720], Square: [960, 960], Tall: [720, 1280] }
export function timeline(items) {
  const shots = [], layers = []
  let total = 0
  for (const item of items) {
    const { start, end, duration, offset, gain, type } = item
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= end || end > duration)
      throw Error('Each end time must follow the start and stay within the source.')
    if (type === 'audio') {
      if (!Number.isFinite(offset) || offset < 0 || !Number.isFinite(gain) || gain < 0 || gain > 1)
        throw Error('Choose a valid sound position and volume.')
      layers.push(item)
    } else {
      shots.push({ ...item, at: total })
      total += end - start
    }
  }
  if (shots.length > 12 || layers.length > 4) throw Error('Use up to twelve shots and four sound layers.')
  return { shots, layers, total }
}

async function sound(file, signal) {
  if (file.type !== 'audio/mpeg') return narration(file, signal)
  const track = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(await file.arrayBuffer())
  if (track.duration > 60 || track.numberOfChannels > 2) throw Error('Choose a mono or stereo recording up to one minute long.')
  signal.throwIfAborted()
  return track
}

export async function source(file, signal) {
  if (!file.size || file.size > 128 * 1024 * 1024) throw Error('Choose a nonempty source up to 128 MiB.')
  const type = file.type.split('/')[0]
  let duration
  if (/^image\/(png|jpeg|webp)$/.test(file.type)) {
    const bitmap = await createImageBitmap(file)
    const pixels = bitmap.width * bitmap.height
    bitmap.close()
    if (pixels > 24000000) throw Error('Choose an image under 24 megapixels.')
    duration = 60
  } else if (/^video\/(mp4|webm)$/.test(file.type)) {
    const movie = await readMovie(file, signal)
    try {
      duration = movie.duration
      if (movie.video.videoWidth * movie.video.videoHeight > 4096 * 2160)
        throw Error('Choose a video up to 4K.')
    } finally { movie.close() }
  } else if (/^audio\/(wav|x-wav|mpeg)$/.test(file.type)) {
    if (file.size > 24 * 1024 * 1024) throw Error('Choose a recording up to 24 MiB.')
    duration = (await sound(file, signal)).duration
  } else throw Error('Choose a JPEG, PNG, WebP, MP4, WebM, WAV or MP3.')
  signal.throwIfAborted()
  return {
    file, type, duration, id: crypto.randomUUID(), start: 0, end: type === 'image' ? 3 : Math.min(duration, 60),
    offset: 0, gain: 1, caption: '',
  }
}

async function mix({ layers, total }, signal) {
  if (!layers.length) return
  const audio = new OfflineAudioContext(2, Math.ceil(total * 48000), 48000)
  for (const layer of layers) {
    if (layer.offset >= total) throw Error('Place each sound before the end of the video.')
    const input = audio.createBufferSource()
    input.buffer = await sound(layer.file, signal)
    const volume = audio.createGain()
    volume.gain.value = layer.gain
    input.connect(volume).connect(audio.destination)
    input.start(layer.offset, layer.start, layer.end - layer.start)
  }
  return audio.startRendering()
}

export async function movie({ items, shape, format }, signal, progress) {
  const plan = timeline(items)
  if (!plan.total || plan.total > 60) throw Error('Arrange a video lasting up to 60 seconds.')
  const [width, height] = shapes[shape]
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const ctx = canvas.getContext('2d', { alpha: false })
  const audio = await mix(plan, signal)
  let current, reader
  try {
    return await encodeFrames({
      canvas, audio, format, signal, progress, total: plan.total,
      async draw(time) {
        const shot = plan.shots.findLast(item => item.at <= time)
        if (current !== shot) {
          reader?.close()
          reader = undefined
          current = shot
          reader = shot.type === 'video' ? await readMovie(shot.file, signal) : await createImageBitmap(shot.file)
        }
        const frame = shot.type === 'video' ? await reader.seek(shot.start + time - shot.at) : reader
        const w = frame.videoWidth || frame.width, h = frame.videoHeight || frame.height
        const scale = Math.min(width / w, height / h)
        ctx.fillStyle = '#101014'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(frame, (width - w * scale) / 2, (height - h * scale) / 2, w * scale, h * scale)
        if (shot.caption) {
          ctx.fillStyle = '#000a'
          ctx.fillRect(0, height - 86, width, 86)
          ctx.font = '600 34px sans-serif'
          ctx.fillStyle = 'white'
          ctx.textAlign = 'center'
          ctx.fillText(shot.caption, width / 2, height - 32, width - 60)
        }
      },
    })
  } finally { reader?.close() }
}
