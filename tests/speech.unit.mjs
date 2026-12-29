import { test } from 'node:test'
import assert from 'node:assert/strict'
import { voices } from '../web/src/media/speech.js'
import { voices as assets, speechFiles } from '../web/src/on-device/files.ts'
import { normalize, readDictionary, sentences } from '../web/src/on-device/english.ts'
import { speakPhrases, wave } from '../web/src/on-device/kokoro.ts'

test('all voice choices have pinned English style data and the local launcher uses the Q8 model', () => {
  assert.equal(Object.keys(assets).length, 28)
  for (const id of Object.values(voices).flat()) {
    const files = speechFiles(id, true)
    assert.equal(files.voice.size, 522240)
    assert.match(files.voice.sha256, /^[0-9a-f]{64}$/)
    assert.equal(files.kokoro.files.wasm.localPath, '/__models/kokoro/onnx/model_quantized.onnx')
    assert.equal(files.kokoro.files.wasm.size, 92361116)
    assert.equal(
      files.voice.localPath,
      id === 'af_heart' ? '/__models/kokoro/voices/af_heart.bin' : undefined,
    )
    assert.equal(speechFiles(id, false).kokoro.files.wasm.localPath, undefined)
  }
})
test('numbers, dictionary stress, punctuation and a standard mono PCM header', async () => {
  assert.equal(normalize('Dr. Green & 3 apples'), 'doctor Green and three apples')
  assert.deepEqual(sentences('Hello!', readDictionary('hello HH AH0 L OW1')), ['həlˈO!'])
  const audio = wave([Int16Array.of(0, 10000, -2000)])
  const buffer = Buffer.from(await audio.arrayBuffer())
  assert.equal(buffer.toString('ascii', 0, 4), 'RIFF')
  assert.equal(buffer.readUInt32LE(24), 24000)
  assert.equal(buffer.readUInt32LE(40), 6)
  assert.equal(buffer.readInt16LE(48), -2000)
})
test('invalid or silent waveforms cannot pass and phrase retry is bounded', async () => {
  class Tensor {
    dispose() {}
  }
  let samples = Float32Array.of(NaN)
  let calls = 0
  const session = {
    outputNames: ['wave'],
    async run() {
      calls++
      return { wave: { data: samples, dispose() {} } }
    },
  }
  const synth = (callback) =>
    speakPhrases({ session, ort: { Tensor } }, 'ə ɹɛd lɪp.', new Float32Array(130560), 1, callback)
  await assert.rejects(
    synth(() => {}),
    /no usable sound/,
  )
  assert(calls <= 7)
  samples = Float32Array.of(0, 0, 0)
  await assert.rejects(
    synth(() => {}),
    /no usable sound/,
  )
  const parts = await synth(() => {
    samples = Float32Array.of(0.2, -0.3)
  })
  assert.equal(parts.length, 2)
  assert.equal(parts[0].length, 2)
})

test('English speech validates every voice at both speed boundaries and keeps slow phrases short', async () => {
  const { validateSpeech } = await import('../web/src/media/speech.js')
  for (const voice of Object.values(voices).flat()) {
    const input = { voice, prompt: 'Hello.' }
    for (const speed of [0.1, 1, 5]) validateSpeech({ ...input, speed })
    for (const speed of [0, 0.099, 5.1, '1', NaN]) assert.throws(() => validateSpeech({ ...input, speed }))
  }
  const words = readDictionary('hello HH AH0 L OW1')
  const phrases = sentences('hello '.repeat(40), words, 0.1)
  assert(phrases.every((phrase) => phrase.length <= 40))
  assert.equal(phrases.join(' '), sentences('hello '.repeat(40), words, 1).join(' '))
})
