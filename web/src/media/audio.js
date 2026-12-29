import WaveSurfer from 'wavesurfer.js'
import Regions from 'wavesurfer.js/plugins/regions'
import { download } from '../console/store.js'
import { wave } from './wave.js'
import { editHistory } from './projects.js'
export const audioEditor = { contract: 1, version: '1.1.0', mount: mountAudio }
async function mountAudio(el, blob, signal, { saved, describe } = {}) {
  // Decode consistently on laptops and phones. Preserve the rate of Kokoro and edited WAVs.
  const header = new DataView(await blob.slice(0, 44).arrayBuffer())
  const rate = header.byteLength === 44 && header.getUint32(0) === 0x52494646 && header.getUint32(12) === 0x666d7420
    ? header.getUint32(24, true)
    : 48000
  const context = new OfflineAudioContext(2, 1, saved?.rate || (rate >= 8000 && rate <= 96000 ? rate : 48000))
  signal.throwIfAborted()
  const source = new Audio()
  const playback = new Audio()
  const url = URL.createObjectURL(blob)
  let ws, previewURL
  function clearPreview() {
    playback.pause()
    playback.removeAttribute('src')
    if (previewURL) URL.revokeObjectURL(previewURL)
    previewURL = undefined
  }
  signal.addEventListener(
    'abort',
    () => {
      clearPreview()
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
  } catch {
    throw Error('Could not read this recording. Try a WAV or MP3 file that plays on your device.')
  }
  if (signal.aborted) return
  if (audio.duration > 900 || audio.numberOfChannels > 2 || audio.duration < 0.05)
    throw Error('Choose a mono or stereo clip between 0.05 seconds and 15 minutes.')
  el.innerHTML = `<div class="mf-wave"></div><div class="mf-bars">
 <button data-play>Play selection</button><button data-all>All</button><output></output></div>
 <div class="mf-bars mf-range"><label>Start (s)<input type="number" min="0" step="any"></label>
 <label>End (s)<input type="number" min="0" step="any"></label><label>Export dB<input type="number" min="-36" max="12" step="1" value="0"></label></div>
 <div class="mf-bars"><label><input data-fade type="checkbox"> Fade both ends</label>
 <button data-undo>Undo</button><button data-redo>Redo</button><button data-export>Download WAV</button></div>
 <small data-format></small><small data-notice role="status"></small>`
  const $ = (s) => el.querySelector(s)
  const [left, right, gain] = el.querySelectorAll('[type=number]')
  const fade = $('[data-fade]')
  const notice = $('[data-notice]')
  const play = $('[data-play]')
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
  $('[data-format]').textContent = [audio.numberOfChannels === 1 ? 'Mono' : 'Stereo', audio.sampleRate + ' Hz', '16-bit WAV'].join(' · ')
  const state = () => ({
    start: region.start,
    end: region.end,
    db: gain.valueAsNumber,
    fade: fade.checked,
  })
  const labels = () => {
    left.value = +region.start.toFixed(4)
    right.value = +region.end.toFixed(4)
    $('output').textContent = (region.end - region.start).toFixed(2) + ' s'
    describe?.({ duration: audio.duration, sampleRate: audio.sampleRate, selection: state() })
  }
  function apply({ start, end, db, fade: faded }) {
    clearPreview()
    region.setOptions({ start, end })
    gain.value = db
    fade.checked = faded
    notice.textContent = ''
    ws.setTime(start)
    labels()
  }
  const history = editHistory({ initial: state(), saved: saved?.history, apply, toolbar: el, signal })
  if (saved?.state && !saved.history) {
    apply(saved.state)
    history.commit(state())
  }
  if (saved) ws.setTime(saved.position ?? saved.state?.cursor ?? 0)
  labels()
  const commit = (value) => {
    apply(value)
    history.commit(state())
  }
  region.on('update', () => {
    playback.pause()
    labels()
  })
  region.on('update-end', () => commit(state()))
  function change() {
    const value = state()
    // Do not round the opposite edge when editing one of the time fields.
    if (this === left) value.start = left.valueAsNumber
    if (this === right) value.end = right.valueAsNumber
    if (!(value.start >= 0 && value.end <= audio.duration && value.end - value.start >= 0.04)) {
      labels()
      notice.textContent = 'Choose a range inside the recording at least 0.04 seconds long.'
      return
    }
    if (!gain.checkValidity() || !(value.db >= -36 && value.db <= 12)) {
      gain.value = history.snapshot().value.db
      notice.textContent = 'Use a whole number between −36 and +12 dB.'
      return
    }
    commit(value)
  }
  left.onchange = right.onchange = gain.onchange = fade.onchange = change
  $('[data-all]').onclick = () => commit({ ...state(), start: 0, end: audio.duration })
  const selection = () => wave(audio, region.start, region.end, gain.valueAsNumber, fade.checked)
  // Use the exact PCM export for playback so clipping, gain and both fades
  // sound the same in preview, the downloaded WAV and a Whisper handoff.
  play.onclick = async () => {
    if (!playback.paused) return playback.pause()
    try {
      if (!previewURL) {
        previewURL = URL.createObjectURL(selection())
        playback.src = previewURL
      }
      const time = ws.getCurrentTime()
      playback.currentTime = time >= region.start && time < region.end ? time - region.start : 0
      await playback.play()
    } catch (e) {
      if (e.name !== 'AbortError') notice.textContent = 'Playback failed. Download the WAV to hear it.'
    }
  }
  ws.on('interaction', (time) => {
    if (!previewURL) return
    if (time < region.start || time >= region.end) playback.pause()
    else playback.currentTime = time - region.start
  })
  playback.onplay = () => { play.textContent = 'Pause' }
  playback.onpause = () => { play.textContent = 'Play selection' }
  playback.ontimeupdate = () => {
    if (!signal.aborted && previewURL) ws.setTime(Math.min(region.end, region.start + playback.currentTime))
  }
  playback.onended = () => {
    if (!signal.aborted && previewURL) ws.setTime(region.start)
  }
  $('[data-export]').onclick = () => {
    try {
      download(selection(), 'openfal-selection.wav')
      notice.textContent = 'Downloaded ' + $('output').textContent + ' · ' + audio.sampleRate + ' Hz PCM'
    } catch (e) {
      notice.textContent = e.message
    }
  }
  selection.snapshot = () => ({
    blob,
    state: { ...state(), cursor: ws.getCurrentTime() },
    history: history.snapshot(),
    position: ws.getCurrentTime(),
    rate: audio.sampleRate,
  })
  selection.duration = audio.duration
  return selection
}
