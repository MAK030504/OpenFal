import { html, render } from 'lit-html'
import { captions, webvtt, burnCaptions, transcriptInput } from './captions.js'
import { editHistory } from './history.js'
import { download } from '../console/store.js'
import { mediaRequest, attachment } from './provider.js'

// Language codes from the @fal-ai/client wizperInput union.
const languages = 'af am ar as az ba be bg bn bo br bs ca cs cy da de el en es et eu fa fi fo fr gl gu ha haw he hi hr ht hu hy id is it ja jw ka kk km kn ko la lb ln lo lt lv mg mi mk ml mn mr ms mt my ne nl nn no oc pa pl ps pt ro ru sa sd si sk sl sn so sq sr su sv sw ta te tg th tk tl tr tt uk ur uz vi yi yo zh'.split(' ')
export function transcript(host, { runner, selection, status, action, draft }) {
  const panel = document.createElement('details')
  panel.className = 'mf-captions'
  host.append(panel)
  panel.innerHTML = `<summary>Captions and transcript</summary>
   <p>Time each line from the start of your selection. You can also transcribe with a paid provider key.</p>
   <label>Spoken language<select data-lang></select></label>
   <label><input type="checkbox" data-translate> Translate to English</label>
   <div class="mf-bars"><button data-transcribe>Transcribe · paid key</button><a href="#jobs">Queue</a></div>
   <div data-lines></div>
   <div class="mf-bars"><button data-add>Add caption</button><button data-undo-caption>Undo caption</button><button data-redo-caption>Redo caption</button></div>
   <div class="mf-bars"><button data-text>Download text</button><button data-vtt>Download captions</button></div>
   <p>Burn captions into a new video up to a minute long. It uses the selected audio and a plain background or your silent video track. The last frame holds if needed.</p>
   <div class="mf-bars"><button data-clip>Choose video</button><button data-clear hidden>Remove video</button><small data-name></small></div>
   <button data-movie>Download captioned movie</button>`
  const $ = (q) => panel.querySelector(q)
  const lang = $('[data-lang]')
  const translate = $('[data-translate]')
  const names = new Intl.DisplayNames(['en'], { type: 'language' })
  for (const code of languages.sort((a, b) => names.of(a).localeCompare(names.of(b), 'en'))) {
    lang.add(new Option(names.of(code), code))
  }
  let file = draft?.file
  let lines = draft?.lines || []
  lang.value = draft?.language || 'en'
  translate.checked = !!draft?.translate
  panel.open = !!draft?.open
  const duration = () => {
    const { start, end } = selection.snapshot().state
    return end - start
  }
  function draw() {
    render(html`${lines.map(({ timestamp, text }, i) => html`
      <div class="mf-bars mf-range">
        <label>From (s)<input type="number" step="0.001" min="0" .value=${String(timestamp[0])}
          @change=${(e) => update(i, { timestamp: [e.target.valueAsNumber, timestamp[1]] })}></label>
        <label>To (s)<input type="number" step="0.001" min="0" .value=${String(timestamp[1])}
          @change=${(e) => update(i, { timestamp: [timestamp[0], e.target.valueAsNumber] })}></label>
        <button @click=${() => change(lines.filter((_, j) => i !== j))}>Remove line</button>
      </div>
      <label>Caption ${i + 1}<textarea .value=${text} @change=${(e) => update(i, { text: e.target.value })}></textarea></label>
    `)}`, $('[data-lines]'))
    for (const el of panel.querySelectorAll('[data-movie],[data-vtt],[data-text]')) el.disabled = !lines.length
    $('[data-name]').textContent = file?.name || ''
    $('[data-clear]').hidden = !file
  }
  const history = editHistory(panel, () => lines, (saved) => { lines = saved; draw() })
  function change(next) {
    lines = next
    history.capture()
    draw()
  }
  function update(i, patch) {
    change(lines.map((entry, n) => i === n ? { ...entry, ...patch } : entry))
  }
  $('[data-add]').onclick = () => {
    const start = lines.at(-1)?.timestamp[1] || 0
    const end = Math.min(start + 2, Math.round(duration() * 1000) / 1000)
    if (start >= end) return status('Shorten the last line or increase the audio selection.')
    change([...lines, { timestamp: [start, end], text: '' }])
  }
  $('[data-transcribe]').onclick = () => action(async (signal) => {
    const data = await mediaRequest(runner, {
      endpoint: 'fal-ai/wizper', signal, status,
      input: transcriptInput(await attachment(selection(), signal), lang.value, translate.checked),
    })
    if (!data || signal.aborted) return
    const cues = captions(data.chunks, duration())
    change(cues.map(({ start, end, text }) => ({ text, timestamp: [start, end] })))
    status('Transcribed ' + cues.length + ' lines. Review the timing before export.')
  })
  $('[data-text]').onclick = () => action(() =>
    download(new Blob([lines.map((c) => c.text).join('\n')], { type: 'text/plain;charset=utf-8' }), 'transcript.txt'))
  $('[data-vtt]').onclick = () => action(() =>
    download(new Blob([webvtt(captions(lines, duration()))], { type: 'text/vtt' }), 'captions.vtt'))
  $('[data-clip]').onclick = () => {
    const picker = document.createElement('input')
    picker.type = 'file'
    picker.accept = 'video/*'
    picker.onchange = () => {
      const next = picker.files[0]
      if (!next) return
      if (!next.size || next.size > 256 * 1024 * 1024) return status('Choose a video up to 256 MiB.')
      file = next
      draw()
    }
    picker.click()
  }
  $('[data-clear]').onclick = () => { file = null; draw() }
  $('[data-movie]').onclick = () => action(async (signal) => {
    const cues = captions(lines, duration())
    const movie = await burnCaptions({
      file, cues, speech: selection(), signal, progress: (n) => status('Rendering captions · ' + n + '%'),
    })
    if (signal.aborted) return
    download(movie, 'captions.' + (movie.type === 'video/mp4' ? 'mp4' : 'webm'))
    status('Captioned movie ready.')
  })
  draw()
  return () => ({ lines, file, language: lang.value, translate: translate.checked, open: panel.open })
}
