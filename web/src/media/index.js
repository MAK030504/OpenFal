import { openModel } from '../gallery.js'
import { take, readResult, handOff } from './bridge.js'
import { voices, speechEngine, speechLimits } from './speech.js'
import { download } from '../console/store.js'
import { projectShelf } from './projects.js'
import { editHistory } from './history.js'
import { transcript } from './transcribe.js'
import { mediaRequest } from './provider.js'
import './media.css'
export function mountMedia(host, route, id, runner, overrides = {}) {
  const lang = id === 'british' ? 'british' : 'american'
  const input = take(id ? route + '/' + id : route)
  const tts = route === 'speech',
    mesh = route === 'mesh'
  const model = tts ? 'fal-ai/kokoro/' + lang + '-english' : mesh ? 'fal-ai/trellis' : 'fal-ai/wizper'
  const modelLink = '#detail/' + encodeURIComponent(model)
  const engine = overrides.speech || speechEngine()
  if (engine.contract !== 1 || !engine.version) throw Error('Incompatible speech engine')
  let disposeMesh,
    job,
    asset,
    getSelection,
    args = {},
    closed = false
  const title = tts
    ? 'Read aloud with Kokoro'
    : mesh
      ? '3D models | Inspect and export'
      : 'Audio | Waveform editor'
  const desc = tts
    ? 'Run Kokoro on your device. Choose a voice, set its speed and download a WAV. The first run checks for a local copy or downloads the voice and language files.'
    : mesh
      ? 'Build a single-view relief on this device or generate a complete object with your provider key. Download the model with its camera, or save a picture of the current view.'
      : 'Open a recording or a hosted result, drag the selection handles and save the chosen audio as a WAV.'
  host.innerHTML = `<div class="mf"><div class="mf-title"><a href="#models">Models</a><span>/</span><b>${tts ? 'kokoro' : mesh ? '3D' : 'Audio'}</b><span>/</span>
 ${tts ? '<select aria-label="Accent"><option value="american">american-english</option><option value="british">british-english</option></select>' : '<b>' + (mesh ? 'viewer' : 'editor') + '</b>'}
 <small>Browser</small><a class="mf-api" href="${modelLink}/api">Schema ↗</a></div>
 <nav aria-label="Media playground"><a href="#speech" ${tts ? 'aria-current="page"' : ''}>Speech</a><a href="#audio" ${!mesh && !tts ? 'aria-current="page"' : ''}>Audio</a><a href="#mesh" ${mesh ? 'aria-current="page"' : ''}>3D</a><a href="${modelLink}" data-hosted>Hosted Playground · paid key ↗</a></nav>
 <p class="mf-intro">${tts ? 'Make a voice recording from English text.' : mesh ? 'Inspect a 3D object or give a flat picture depth.' : 'Trim a recording and export your selection.'}</p>
 <div class="mf-grid"><section class="mf-input"><header><strong>Input</strong><span>On device</span></header>
 <div data-form></div>
 <footer><small data-info></small><div class="mf-bars"><button data-reset>Reset</button><button class="mf-primary" data-run>${tts ? 'Run' : mesh ? 'Open file' : 'Open audio'}</button><button data-stop hidden>Stop</button></div><p role="alert"></p></footer></section>
 <section class="mf-right"><header><strong>Result</strong><button aria-pressed="true" data-preview>Preview</button><button aria-pressed="false" data-json>JSON</button></header>
 <div class="mf-panel"><div data-output></div><pre hidden></pre></div><div class="mf-note" role="status">Ready</div>
 <h3>Overview</h3><h2>${title}</h2><p>${desc}</p></section></div></div>`
  const $ = (s) => host.querySelector('.mf ' + s)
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
  async function showAudio(blob, signal, state) {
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
      const selection = await mod.mount(stage, blob, next.signal, state)
      if (next.signal.aborted) return
      if (!tts) {
        const saveCaptions = transcript(stage, { runner, selection, action, status, draft: state?.captions })
        const snapshot = selection.snapshot
        selection.snapshot = () => {
          const project = snapshot()
          project.state.captions = saveCaptions()
          return project
        }
      }
      asset?.abort()
      asset = next
      out.replaceChildren(stage)
      getSelection = selection
      describe({ type: blob.type, bytes: blob.size, ...args })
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
      reader.onload = () => {
        if (!closed) openModel(model, { audio_url: reader.result })
      }
      reader.onerror = () => error(Error('Cannot read this recording. Choose a shorter clip.'))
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
    const { minSpeed, maxSpeed, characters } = speechLimits
    controls.innerHTML = `<label>Prompt<textarea rows="5" aria-describedby="speech-count"></textarea></label>
  <small id="speech-count"></small><details><summary>Additional Settings<span></span></summary>
  <label>Voice<select aria-label="Voice"></select></label>
  <label>Speed <output></output><input type="range" aria-label="Speed" min="${minSpeed}" max="${maxSpeed}" step="any" value="1"></label>
  <div class="mf-bars">${[0.75, 1, 1.25, 1.5, 2].map((n) => `<button data-speed="${n}">${n}×</button>`).join('')}</div>
  <small>English · ${voices[lang].length} voices · ${minSpeed}–${maxSpeed}× · 24 kHz WAV</small></details>
  <div class="mf-bars"><button data-undo>Undo script</button><button data-redo>Redo script</button></div>`
    const voice = $('[aria-label=Voice]'),
      slider = $('[type=range]')
    for (const v of voices[lang]) voice.add(new Option(v[3].toUpperCase() + v.slice(4), v))
    const presets = controls.querySelectorAll('[data-speed]')
    slider.oninput = () => {
      $('output').textContent = Number(slider.valueAsNumber.toFixed(2)) + '×'
      for (const b of presets) b.setAttribute('aria-pressed', b.dataset.speed === slider.value)
    }
    for (const b of presets) b.onclick = () => {
      slider.value = b.dataset.speed
      slider.oninput()
      scriptHistory.capture()
    }
    const script = $('textarea')
    script.oninput = () => {
      $('#speech-count').textContent = script.value.length + ' / ' + characters + ' characters on this device'
      script.setAttribute('aria-invalid', script.value.length > characters)
    }
    $('[data-info]').textContent = 'Kokoro 82M · First run downloads about 97 MB'
    const setDraft = (data = {}) => {
      $('textarea').value =
        data.prompt ??
        'The last train follows the river home. Through the window, the mountains turn from gold to blue.'
      script.oninput()
      voice.value = voices[lang].includes(data.voice) ? data.voice : voices[lang][0]
      slider.value = data.speed ?? 1
      slider.oninput()
    }
    const scriptHistory = editHistory(controls, readSpeech, setDraft)
    script.onchange = voice.onchange = slider.onchange = scriptHistory.capture
    const reset = (data = {}) => {
      setDraft(data)
      scriptHistory.reset()
      asset?.abort()
      getSelection = null
      out.innerHTML =
        '<audio controls preload="metadata" aria-label="Speech example" src="./examples/openfal-voice.wav"></audio><small>Example · Heart · “The kettle is singing. Let us take a break and make some tea.”</small>'
      describe(readSpeech())
      status('Ready')
      $('[role=alert]').textContent = ''
    }
    reset(input)
    $('[data-reset]').onclick = () => {
      setDraft()
      scriptHistory.capture()
      describe(readSpeech())
      if (getSelection) status('Script reset. Run again to replace the current recording.')
    }
    const renderTake = async (blob, signal, state, params) => {
      args = params
      await showAudio(blob, signal, state)
      if (signal.aborted) return
      const save = document.createElement('button')
      save.textContent = 'Download full speech'
      save.onclick = () => download(blob, 'openfal-speech.wav')
      const edit = document.createElement('button')
      edit.textContent = 'Edit selection in Audio'
      edit.onclick = () => {
        try {
          handOff('audio', { blob: getSelection() })
        } catch (e) {
          error(e)
        }
      }
      out.append(save, edit)
    }
    run.onclick = () =>
      action(async (signal) => {
        const params = readSpeech()
        status('Starting the browser engine…')
        const blob = await engine.run(params, signal, status)
        if (!signal.aborted) await renderTake(blob, signal, undefined, params)
      })
    projectShelf(controls, lang + ' speech', {
      action, status,
      snapshot: () => ({ draft: readSpeech(), args, take: getSelection?.snapshot(), expanded: $('details').open }),
      restore: async ({ draft, args, take, expanded }, signal) => {
        if (take) {
          await renderTake(take.blob, signal, take.state, args)
          if (signal.aborted) return
          setDraft(draft)
          scriptHistory.reset()
        } else reset(draft)
        $('details').open = expanded
      },
    })
  } else if (!mesh) {
    controls.innerHTML =
      `<label>Audio file<input type="file" accept="audio/*"></label><p>MP3, WAV, Ogg or another browser-supported recording. Up to 64 MiB, 15 minutes, mono or stereo.</p><button data-example>Open voice sample</button><p><a href="#speech">Generate speech →</a></p>
      <details data-sound><summary>Music and effects</summary>
        <p>Make a new take with your paid provider key. Save current edits first.</p>
        <label>Generate<select data-kind><option value="effect">Sound effect · Stable Audio</option><option value="music">Instrumental · ACE Step</option></select></label>
        <label>Describe the sound<textarea rows="3" data-description placeholder="Wind through dry grass, distant church bell"></textarea></label>
        <label>Duration (seconds)<select data-duration><option>10</option><option>15</option><option>30</option></select></label>
        <div class="mf-bars"><button data-generate>Generate · paid key</button><a href="#jobs">Queue</a></div>
      </details>`
    const sound = $('[data-sound]')
    const kind = $('[data-kind]')
    const description = $('[data-description]')
    const duration = $('[data-duration]')
    kind.onchange = () => {
      description.placeholder = kind.value === 'music' ? 'Jazz, slow tempo, warm bass, brushed drums' : 'Wind through dry grass, distant church bell'
    }
    $('[data-generate]').onclick = () => action(async (signal) => {
      const music = kind.value === 'music'
      const prompt = description.value.trim()
      if (!prompt) throw Error('Describe the sound you want to make.')
      const data = await mediaRequest(runner, {
        endpoint: music ? 'fal-ai/ace-step' : 'fal-ai/stable-audio-3/small/sfx/text-to-audio',
        input: {
          ...(music ? { tags: prompt, lyrics: '[instrumental]' } : { prompt, output_format: 'wav' }),
          duration: Number(duration.value),
        },
        signal, status,
      })
      if (!data || signal.aborted) return
      if (!data.audio?.url) throw Error('Missing audio file. Check the result in Queue.')
      await showAudio(await readResult(data.audio.url, signal), signal)
    })
    $('[data-example]').onclick = () =>
      action(async (signal) => {
        const result = await fetch('./examples/openfal-voice.wav', { signal })
        if (!result.ok) throw Error('The sample could not load.')
        await showAudio(await result.blob(), signal)
        if (!signal.aborted) status('Voice sample · Synthesized with Kokoro')
      })
    $('[data-hosted]').textContent = 'Selection to Whisper · paid key ↗'
    const file = $('[type=file]')
    run.onclick = loadFile
    file.onchange = () => {
      const blob = file.files[0]
      if (blob) action((signal) => showAudio(blob, signal))
      file.value = ''
    }
    $('[data-info]').textContent =
      'Play the original selection. Export settings apply to WAV and the Whisper input. Review before submitting a paid request.'
    const reset = () => {
      asset?.abort()
      getSelection = null
      out.innerHTML = '<p>Choose a recording to view the waveform and select a range.</p>'
      describe({})
      status('Ready')
      $('[role=alert]').textContent = ''
    }
    projectShelf(controls, 'Audio', {
      action, status,
      snapshot: () => {
        if (!getSelection) throw Error('Open a recording before saving.')
        return { ...getSelection.snapshot(), sound: { open: sound.open, kind: kind.value, description: description.value, duration: duration.value } }
      },
      restore: async ({ blob, state, sound: settings }, signal) => {
        await showAudio(blob, signal, state)
        if (signal.aborted || !settings) return
        sound.open = settings.open
        kind.value = settings.kind
        kind.onchange()
        description.value = settings.description
        duration.value = settings.duration
      },
    })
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
        runner,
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
