import WaveSurfer from 'wavesurfer.js'
import Regions from 'wavesurfer.js/plugins/regions'
import { download } from '../console/store.js'
import { wave } from './wave.js'
import { editHistory } from './history.js'
export const audioEditor = { contract: 1, version: '1.0.0', mount: mountAudio }
async function mountAudio(el, blob, signal, state) {
  // Decode consistently on laptops and phones. Preserve the rate of Kokoro and edited WAVs.
  const header = new DataView(await blob.slice(0, 44).arrayBuffer())
  const rate = header.byteLength === 44 && header.getUint32(0) === 0x52494646 && header.getUint32(12) === 0x666d7420
    ? header.getUint32(24, true)
    : 48000
  const context = new OfflineAudioContext(2, 1, rate >= 8000 && rate <= 96000 ? rate : 48000)
  signal.throwIfAborted()
  const source = new Audio()
  const url = URL.createObjectURL(blob)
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
  const audio = await context.decodeAudioData(await blob.arrayBuffer()).catch(() => {
    throw Error('Could not read this recording. Try a WAV or MP3 file.')
  })
  if (signal.aborted) return
  if (audio.duration > 900 || audio.numberOfChannels > 2 || audio.duration < 0.05)
    throw Error('Choose a mono or stereo clip between 0.05 seconds and 15 minutes.')
  el.innerHTML = `<div class="mf-wave"></div><div class="mf-bars">
 <button data-play>Play selection</button><button data-all>All</button><output></output></div>
 <div class="mf-bars mf-range"><label>Start (s)<input type="number" min="0" step="any"></label>
 <label>End (s)<input type="number" min="0" step="any"></label><label>Export dB<input type="number" min="-36" max="12" step="1" value="0"></label></div>
 <div class="mf-bars"><label><input data-fade type="checkbox"> Fade on export</label><button data-export>Download WAV</button></div>
 <div class="mf-bars"><button data-undo>Undo</button><button data-redo>Redo</button><small data-format></small></div>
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
  $('[data-format]').textContent = [audio.numberOfChannels === 1 ? 'Mono' : 'Stereo', audio.sampleRate + ' Hz', '16-bit WAV'].join(' · ')
  const read = () => ({ start: region.start, end: region.end, db: gain.valueAsNumber, fade: $('[data-fade]').checked })
  const restore = ({ start, end, db, fade }) => {
    ws.pause()
    region.setOptions({ start, end })
    gain.value = db
    $('[data-fade]').checked = fade
    labels()
  }
  if (state) {
    restore(state)
    ws.setTime(state.cursor || 0)
  }
  const history = editHistory(el, read, restore)
  region.on('update', labels)
  region.on('update-end', () => {
    ws.pause()
    history.capture()
  })
  gain.onchange = () => {
    if (!gain.value || !gain.checkValidity()) {
      gain.value = '0'
      $('[data-notice]').textContent = 'Use a whole number from -36 to +12 dB. Restored 0 dB.'
    }
    history.capture()
  }
  $('[data-fade]').onchange = history.capture
  labels()
  const change = () => {
    ws.pause()
    const start = left.valueAsNumber,
      end = Math.min(right.valueAsNumber, audio.duration)
    if (!(start >= 0 && end - start >= 0.04)) {
      $('[data-notice]').textContent = 'Keep at least 0.04 seconds inside the recording.'
      labels()
      return
    }
    region.setOptions({ start, end })
    labels()
    history.capture()
  }
  left.onchange = right.onchange = change
  $('[data-all]').onclick = () => {
    ws.pause()
    region.setOptions({ start: 0, end: audio.duration })
    labels()
    history.capture()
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
  selection.snapshot = () => ({ blob, state: { ...read(), cursor: ws.getCurrentTime() } })
  return selection
}
