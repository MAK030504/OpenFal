import { handOff } from './bridge.js'
import { voices } from './speech.js'
import { validateInput } from '../models/schema.js'

export const recordingText = 'The kettle is singing. Let us take a break and make some tea.'

export function speechInput({ $, controls, accent, error }) {
  const accents = $('[aria-label=Accent]')
  const available = voices[accent]
  const settings = {
    type: 'object',
    properties: {
      prompt: { type: 'string' },
      voice: { type: 'string', enum: available },
      speed: { type: 'number', minimum: 0.5, maximum: 2 },
    },
    required: ['prompt', 'voice', 'speed'],
    additionalProperties: false,
  }
  const example = {
    prompt: accent === 'american' ? recordingText : 'From the footbridge we can see the harbour lights turning on.',
    voice: available[0],
    speed: 1,
  }
  controls.innerHTML = `<div class="mf-mode">
    <label for="mf-script">Script</label>
    <select aria-label="Input format"><option value="form">Form</option><option value="json">Advanced · JSON</option></select>
    </div>
    <label><textarea id="mf-script" rows="5" maxlength="350" spellcheck="true"></textarea></label>
    <div class="mf-bars"><small data-count></small><button data-example>Use example</button></div>
    <details><summary>Voice and speed<span></span></summary>
    <label>Voice<select aria-label="Voice"></select></label>
    <label>Speed <output></output><input type="range" min=".5" max="2" step=".01" value="1"></label>
    </details>`
  const voice = $('[aria-label=Voice]')
  const slider = $('[type=range]')
  const speed = $('output')
  const script = $('#mf-script')
  const mode = $('[aria-label="Input format"]')
  const details = $('details')
  const count = $('[data-count]')
  for (const v of available) voice.add(new Option(v[3].toUpperCase() + v.slice(4), v))
  accents.value = accent
  slider.oninput = () => {
    speed.textContent = slider.value + '×'
  }
  script.oninput = () => {
    count.textContent = mode.value === 'json' ? 'Use prompt, voice and speed.' : script.value.length + ' / 350'
  }
  const readForm = () => ({ prompt: script.value, voice: voice.value, speed: slider.valueAsNumber })
  function readJson() {
    let data
    try {
      data = JSON.parse(script.value)
    } catch {
      throw Error('Check the JSON punctuation or choose Use example to start again.')
    }
    validateInput(settings, data)
    if (data.prompt.length > 350) throw Error('Shorten the script to 350 characters.')
    return data
  }
  const read = () => mode.value === 'json' ? readJson() : readForm()
  function show(data = {}, format = 'form') {
    const params = {
      prompt: typeof data.prompt === 'string' ? data.prompt : example.prompt,
      voice: available.includes(data.voice) ? data.voice : example.voice,
      speed: typeof data.speed === 'number' ? data.speed : 1,
    }
    const json = format === 'json'
    mode.value = format
    script.maxLength = json ? 4000 : 350
    script.rows = json ? 10 : 5
    script.spellcheck = !json
    script.value = json ? JSON.stringify(params, null, 2) : params.prompt
    voice.value = params.voice
    slider.value = params.speed
    details.hidden = json
    $('[for=mf-script]').textContent = json ? 'Speech input JSON' : 'Script'
    script.oninput()
    slider.oninput()
    $('[role=alert]').textContent = ''
    if (!json && slider.valueAsNumber !== params.speed)
      error(Error('This device uses speeds from 0.5× to 2×. Check the adjusted speed before running.'))
  }
  mode.onchange = () => {
    try {
      show(mode.value === 'json' ? readForm() : readJson(), mode.value)
    } catch (e) {
      mode.value = 'json'
      error(e)
    }
  }
  accents.onchange = () => {
    try {
      handOff(accents.value === 'british' ? 'speech/british' : 'speech', read())
    } catch (e) {
      accents.value = accent
      error(e)
    }
  }
  $('[data-example]').onclick = () => show(example, mode.value)
  return {
    read,
    show,
    snapshot: () => ({ draft: read(), format: mode.value, expanded: details.open }),
    restore: ({ draft, format, expanded }) => {
      show(draft, format)
      details.open = expanded
    },
  }
}
