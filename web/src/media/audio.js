import WaveSurfer from 'wavesurfer.js'
import Regions from 'wavesurfer.js/plugins/regions'
import { download } from '../console/store.js'
import { wave } from './wave.js'
export const audioEditor = { contract: 1, version: '1.0.0', mount: mountAudio }
async function mountAudio(el, blob, signal) {
  const source = new Audio()
  const url = URL.createObjectURL(blob)
  const context = new AudioContext()
  let ws
  signal.addEventListener(
    'abort',
    () => {
      ws?.destroy()
      source.pause()
      source.removeAttribute('src')
      URL.revokeObjectURL(url)
    },
    { once: true },
  )
  let audio
  try {
    audio = await context.decodeAudioData(await blob.arrayBuffer())
  } finally {
    await context.close()
  }
  if (signal.aborted) return
  if (audio.duration > 900 || audio.numberOfChannels > 2 || audio.duration < 0.05)
    throw Error('Choose a mono or stereo clip between 0.05 seconds and 15 minutes.')
  el.innerHTML = `<div class="mf-wave"></div><div class="mf-bars">
 <button data-play>Play selection</button><button data-all>All</button><output></output></div>
 <div class="mf-bars mf-range"><label>Start (s)<input type="number" min="0" step="any"></label>
 <label>End (s)<input type="number" min="0" step="any"></label><label>Export dB<input type="number" min="-36" max="12" step="1" value="0"></label></div>
 <div class="mf-bars"><label><input data-fade type="checkbox"> Fade on export</label><button data-export>Download WAV</button></div>
 <small data-notice role="status"></small>`
  const $ = (s) => el.querySelector(s)
  const [left, right, gain] = el.querySelectorAll('[type=number]')
  const regions = Regions.create()
  ws = WaveSurfer.create({
    container: $('.mf-wave'),
    media: source,
    waveColor: '#50416b',
    progressColor: '#8c53ff',
    cursorColor: '#7445ff',
    barWidth: 2,
    barGap: 1,
    height: 118,
    plugins: [regions],
  })
  const peaks = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  await ws.load(url, peaks, audio.duration)
  if (signal.aborted) return
  const region = regions.addRegion({
    start: 0,
    end: audio.duration,
    color: 'rgba(116,69,255,.13)',
    drag: true,
    resize: true,
    minLength: 0.04,
  })
  const labels = () => {
    left.value = +region.start.toFixed(4)
    right.value = +region.end.toFixed(4)
    $('output').textContent = (region.end - region.start).toFixed(2) + ' s'
  }
  region.on('update', labels)
  labels()
  const change = () => {
    ws.pause()
    const start = left.valueAsNumber,
      end = Math.min(right.valueAsNumber, audio.duration)
    if (!(start >= 0 && end - start >= 0.04)) {
      labels()
      return
    }
    region.setOptions({ start, end })
    labels()
  }
  left.onchange = right.onchange = change
  $('[data-all]').onclick = () => {
    ws.pause()
    region.setOptions({ start: 0, end: audio.duration })
    labels()
  }
  $('[data-play]').onclick = async () => {
    if (ws.isPlaying()) return ws.pause()
    try {
      await ws.play(region.start, region.end)
    } catch (e) {
      $('[data-notice]').textContent = e.message
    }
  }
  ws.on('play', () => {
    $('[data-play]').textContent = 'Pause'
  })
  ws.on('pause', () => {
    $('[data-play]').textContent = 'Play selection'
  })
  ws.on('timeupdate', (t) => {
    if (ws.isPlaying() && t >= region.end) ws.pause()
  })
  const selection = () => wave(audio, region.start, region.end, gain.valueAsNumber, $('[data-fade]').checked)
  $('[data-export]').onclick = () => {
    try {
      const file = selection()
      download(file, 'openfal-selection.wav')
      $('[data-notice]').textContent =
        'Downloaded ' + $('output').textContent + ' · ' + audio.sampleRate + ' Hz PCM'
    } catch (e) {
      $('[data-notice]').textContent = e.message
    }
  }
  return selection
}
