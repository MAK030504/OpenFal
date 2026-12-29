import { openModel } from '../gallery.js'
import { take, readResult, handOff } from './bridge.js'
import { voices, speechEngine } from './speech.js'
import { projectPicker } from './projects.js'
import { download } from '../console/store.js'
import './media.css'
export function mountMedia(host, route, id, runner, overrides = {}) {
  const lang = id === 'british' ? 'british' : 'american'
  const input = take(id ? route + '/' + id : route)
  const tts = route === 'speech',
    mesh = route === 'mesh'
  const model = tts ? 'fal-ai/kokoro/' + lang + '-english' : mesh ? 'fal-ai/trellis' : 'fal-ai/whisper'
  const modelLink = '#detail/' + encodeURIComponent(model)
  const engine = overrides.speech || speechEngine()
  if (engine.contract !== 1 || !engine.version) throw Error('Incompatible speech engine')
  let disposeMesh,
    job,
    asset,
    getSelection,
    args,
    newProject,
    closed = false
  const title = tts
    ? 'Read aloud with Kokoro'
    : mesh
      ? '3D models | Inspect and export'
      : 'Audio | Waveform editor'
  const desc = tts
    ? 'Run Kokoro on your device. Choose a voice, set its speed and download a WAV. The first run checks for a local copy or downloads the voice and language files.'
    : mesh
      ? 'Inspect a self-contained GLB or turn an image into a textured relief. To run a generative 3D model, send the image to the paired Playground.'
      : 'Open a recording or a hosted result, drag the selection handles and save the chosen audio as a WAV.'
  host.innerHTML = `<div class="mf"><div class="mf-title"><a href="#models">Models</a><span>/</span><b>${tts ? 'Kokoro' : mesh ? '3D' : 'Audio'}</b><span>/</span>
 ${tts ? '<select aria-label="Accent"><option value="american">american-english</option><option value="british">british-english</option></select>' : '<b>' + (mesh ? 'viewer' : 'editor') + '</b>'}
 <small>On this device</small><a class="mf-api" href="${modelLink}/api">API ↗</a></div>
 <p class="mf-intro">${tts ? 'Type a short script and turn it into a voice recording.' : mesh ? 'Turn a photo into a raised surface or explore a 3D file from every angle.' : 'Trim a recording, adjust the volume and save the part you want.'}</p>
 <nav aria-label="Media playground"><a href="${tts && lang === 'british' ? '#speech/british' : '#speech'}" ${tts ? 'aria-current="page"' : ''}>Speech</a><a href="#audio" ${!mesh && !tts ? 'aria-current="page"' : ''}>Audio</a><a href="#mesh" ${mesh ? 'aria-current="page"' : ''}>3D</a><a href="${modelLink}" data-hosted>Hosted Playground ↗</a><a href="${modelLink}/mcp">MCP</a></nav>
 <div class="mf-grid"><section class="mf-input"><header><strong>Input</strong><span>On device</span></header>
 <div data-form></div>
 <footer><small data-info></small><div class="mf-bars"><button data-reset>Reset</button><button class="mf-primary" data-run>${tts ? 'Run' : mesh ? 'Open file' : 'Open audio'}</button><button data-stop hidden>Stop</button></div><p role="alert"></p></footer></section>
 <section class="mf-right"><header><strong>Result</strong><button aria-pressed="true" data-preview>Preview</button><button aria-pressed="false" data-json>JSON</button></header>
 <div class="mf-panel"><div data-output></div><pre hidden></pre></div><div class="mf-note" role="status">Ready</div>
 <p class="mf-key">Hosted runs require your own provider key and may cost money. <a href="#setup/manual">Set up a key</a></p>
 <h3>Overview</h3><h2>${title}</h2><p>${desc}</p></section></div></div>`
  const $ = (s) => host.querySelector('.mf ' + s)
  $('.mf-key a').onclick = (event) => {
    if (!runner?.open) return
    event.preventDefault()
    runner.open(true)
    const provider = document.querySelector('#chooseProvider')
    if (provider) provider.open = true
  }
  const controls = $('[data-form]'),
    out = $('[data-output]'),
    run = $('[data-run]'),
    stop = $('[data-stop]')
  const status = (msg) => {
    if (!closed) $('.mf-note').textContent = msg
  }
  const error = (e) => {
    if (!closed) {
      $('[role=alert]').textContent = e.message
      status(e.message)
    }
  }
  const preview = (show) => {
    out.hidden = !show
    $('pre').hidden = show
    $('[data-preview]').setAttribute('aria-pressed', show)
    $('[data-json]').setAttribute('aria-pressed', !show)
  }
  $('[data-preview]').onclick = () => preview(true)
  $('[data-json]').onclick = () => preview(false)
  const describe = (data) => {
    $('pre').textContent = JSON.stringify(data, null, 2)
  }
  const busy = (value) => {
    if (closed) return
    controls.inert = value
    out.inert = value
    run.disabled = $('[data-reset]').disabled = value
    stop.hidden = !value
  }
  async function action(fn) {
    if (job || closed) return
    const current = (job = new AbortController())
    $('[role=alert]').textContent = ''
    busy(true)
    preview(true)
    try {
      await fn(current.signal)
    } catch (e) {
      if (!current.signal.aborted) error(e)
    } finally {
      if (current === job) {
        job = null
        busy(false)
      }
    }
  }
  stop.onclick = () => {
    job?.abort()
    job = null
    busy(false)
    status('Stopped.')
  }
  async function showAudio(blob, signal, { saved, params } = {}) {
    if (signal.aborted) return
    if (!blob.size || blob.size > 64 * 1024 * 1024) throw Error('Choose a nonempty file up to 64 MiB.')
    const mod = overrides.audio || (await import('./audio.js')).audioEditor
    if (signal.aborted) return
    if (mod.contract !== 1 || !mod.version) throw Error('Incompatible waveform editor')
    const next = new AbortController()
    const stage = document.createElement('div')
    signal.addEventListener(
      'abort',
      () => {
        next.abort()
        stage.remove()
      },
      { once: true },
    )
    out.append(stage)
    try {
      const selection = await mod.mount(stage, blob, next.signal, {
        saved,
        describe: (details) => {
          if (!next.signal.aborted) describe({ type: blob.type, bytes: blob.size, ...params, ...details })
        },
      })
      if (next.signal.aborted) return
      asset?.abort()
      asset = next
      out.replaceChildren(stage)
      getSelection = selection
      args = params
      if (!saved && !tts) newProject?.()
      status('Ready · Drag the waveform handles to select a range.')
    } catch (e) {
      next.abort()
      stage.remove()
      throw e
    }
  }
  const loadFile = () => controls.querySelector('[type=file]').click()
  const handoff = () => {
    if (tts) openModel(model, readSpeech())
    else if (getSelection) {
      let selection
      try {
        selection = getSelection()
      } catch (e) {
        return error(e)
      }
      if (selection.size > 10 * 1024 * 1024)
        return error(Error('The hosted form accepts up to 10 MiB. Select a shorter range.'))
      const reader = new FileReader()
      reader.onerror = () => error(Error('Could not open the selection. Download the WAV and attach it in the Playground.'))
      reader.onload = () => {
        if (!closed) openModel(model, { audio_url: reader.result })
      }
      reader.readAsDataURL(selection)
    } else openModel(model, {})
  }
  $('[data-hosted]').onclick = (e) => {
    e.preventDefault()
    handoff()
  }
  function readSpeech() {
    return {
      prompt: $('textarea').value,
      voice: $('[aria-label=Voice]').value,
      speed: $('[type=range]').valueAsNumber,
    }
  }
  if (tts) {
    const accent = $('[aria-label=Accent]')
    accent.value = lang
    accent.onchange = () => handOff(accent.value === 'british' ? 'speech/british' : 'speech', readSpeech())
    controls.innerHTML = `<label>Prompt<textarea rows="5" maxlength="350"></textarea></label><details><summary>Additional Settings<span></span></summary>
  <label>Voice<select aria-label="Voice"></select></label><label>Speed <output></output><input type="range" min=".5" max="2" step=".05" value="1"></label></details>`
    const voice = $('[aria-label=Voice]'),
      slider = $('[type=range]')
    for (const v of voices[lang]) voice.add(new Option(v[3].toUpperCase() + v.slice(4), v))
    slider.oninput = () => {
      $('output').textContent = slider.value + '×'
    }
    $('[data-info]').textContent = 'Kokoro 82M · First run downloads about 97 MB'
    const reset = (data = {}) => {
      $('textarea').value =
        data.prompt ??
        'The last train follows the river home. Through the window, the mountains turn from gold to blue.'
      voice.value = voices[lang].includes(data.voice) ? data.voice : voices[lang][0]
      slider.value = data.speed ?? 1
      slider.oninput()
      asset?.abort()
      getSelection = null
      out.innerHTML =
        '<audio controls preload="metadata" aria-label="Speech example" src="./examples/openfal-voice.wav"></audio><small>Example · Heart · “The kettle is singing. Let us take a break and make some tea.”</small>'
      describe(readSpeech())
      status('Ready')
      $('[role=alert]').textContent = ''
    }
    reset(input)
    $('[data-reset]').onclick = () => reset()
    run.onclick = () =>
      action(async (signal) => {
        const params = readSpeech()
        status('Starting the browser engine…')
        const blob = await engine.run(params, signal, status)
        if (signal.aborted) return
        await showAudio(blob, signal, { params })
        if (signal.aborted) return
        const save = document.createElement('button')
        save.textContent = 'Download full speech'
        save.onclick = () => download(blob, 'openfal-speech.wav')
        out.append(save)
      })
  } else if (!mesh) {
    controls.innerHTML =
      '<label>Audio file<input type="file" accept="audio/*"></label><p>MP3, WAV, Ogg or another browser-supported recording. Up to 64 MiB, 15 minutes, mono or stereo.</p><button data-example>Open voice sample</button><p><a href="#speech">Generate speech →</a></p>'
    $('[data-example]').onclick = () =>
      action(async (signal) => {
        const result = await fetch('./examples/openfal-voice.wav', { signal })
        if (!result.ok) throw Error('The sample could not load.')
        await showAudio(await result.blob(), signal)
        if (!signal.aborted) status('Example · Kokoro voice · ' + getSelection.duration.toFixed(2) + ' seconds')
      })
    $('[data-hosted]').textContent = 'Send to Whisper ↗'
    const file = $('[type=file]')
    run.onclick = loadFile
    file.onchange = () => {
      const blob = file.files[0]
      if (blob) action((signal) => showAudio(blob, signal))
      file.value = ''
    }
    $('[data-info]').textContent =
      'Play to hear your edits. Download WAV and Send to Whisper use the same selection.'
    newProject = projectPicker({
      root: controls, tool: 'audio', action, status,
      snapshot: () => getSelection?.snapshot(),
      restore: (saved, signal) => showAudio(saved.blob, signal, { saved }),
    })
    const reset = () => {
      asset?.abort()
      getSelection = null
      newProject()
      out.innerHTML = '<p>Choose a recording to view the waveform and select a range.</p>'
      describe({})
      status('Ready')
      $('[role=alert]').textContent = ''
    }
    $('[data-reset]').onclick = reset
    reset()
    if (input?.url)
      action(async (signal) => {
        status('Opening result…')
        await showAudio(await readResult(input.url, signal), signal)
      })
    else if (input?.blob) action((signal) => showAudio(input.blob, signal))
    else $('[data-example]').click()
  }
  if (mesh) {
    const start = async () => {
      const plugin = overrides.mesh || (await import('./mesh.js')).meshTool
      if (closed) return
      if (plugin.contract !== 1 || !plugin.version) throw Error('Incompatible 3D viewer')
      disposeMesh = plugin.mount({
        $,
        out,
        controls,
        run,
        status,
        describe,
        action,
        input,
        depthModel: overrides.depth,
      })
    }
    start().catch(error)
  }
  return () => {
    closed = true
    job?.abort()
    asset?.abort()
    engine.dispose()
    disposeMesh?.()
  }
}
