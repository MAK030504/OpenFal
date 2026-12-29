// Adapted from OpenHiggsfield browser-studio, Apache-2.0. See third-party-notices.txt.
import { fetchVerified, withModel } from '../on-device/model-runtime.js'
import { readDictionary, sentences } from '../on-device/english.ts'
import { speechFiles, voices } from '../on-device/files.ts'
import { speakPhrases, wave } from '../on-device/kokoro.ts'

let words
const progress = (fraction, label) =>
  self.postMessage({
    message: label.startsWith('Downloading') ? `${label} · ${Math.round(fraction * 100)}%` : label,
  })

self.onmessage = async ({ data }) => {
  try {
    if (!Object.hasOwn(voices, data.voice)) throw new Error('Choose a voice first.')
    if (!/[a-z0-9]/i.test(data.prompt.normalize('NFKD'))) throw new Error('Enter English words or numbers.')
    const { dictionary, kokoro, voice: style } = speechFiles(data.voice, data.localFiles)
    words ??= readDictionary(
      new TextDecoder().decode(await fetchVerified(dictionary, 'pronunciations', progress)),
    )
    const lines = sentences(data.prompt, words, data.speed)
    const voice = new Float32Array(await fetchVerified(style, 'voice', progress))
    const parts = []
    for (const [i, line] of lines.entries()) {
      parts.push(
        ...(await withModel(
          kokoro,
          (entry) => {
            progress(0, `Speaking · ${i + 1} of ${lines.length}`)
            return speakPhrases(entry, line, voice, data.speed, () => progress(0, 'Retrying shorter phrases'))
          },
          progress,
        )),
      )
    }
    self.postMessage({ blob: wave(parts) })
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    const error =
      /^(Enter English|Choose a voice|Could not verify|Could not get this tool|The voice made)/.test(message)
        ? message
        : /memory|bad_alloc|Aborted|RangeError/i.test(message)
          ? 'Not enough memory. Try a shorter text.'
          : 'This browser could not make speech. Try a different browser.'
    self.postMessage({ error })
  }
}
