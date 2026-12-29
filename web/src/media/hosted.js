// Fallback field definitions for the hosted handoffs, verified against each
// https://fal.ai/models/{id}/api schema. Always prefer a live response.
import { voices } from './speech.js'

const object = (properties, required = []) => ({ type: 'object', required, properties })
const string = { type: 'string' }
const nullable = (spec) => ({ anyOf: [spec, { type: 'null' }] })
const array = (items) => ({ type: 'array', items })
const file = object({
  url: string,
  content_type: nullable(string),
  file_name: nullable(string),
  file_size: nullable({ type: 'integer' }),
}, ['url'])
const safety = { type: 'boolean', default: true, title: 'Check content' }
const guidance = (value) => ({ type: 'number', minimum: 0, maximum: 10, default: value })
const steps = { type: 'integer', minimum: 1, maximum: 50, default: 12 }
const languages = 'af am ar as az ba be bg bn bo br bs ca cs cy da de el en es et eu fa fi fo fr gl gu ha haw he hi hr ht hu hy id is it ja jw ka kk km kn ko la lb ln lo lt lv mg mi mk ml mn mr ms mt my ne nl nn no oc pa pl ps pt ro ru sa sd si sk sl sn so sq sr su sv sw ta te tg th tk tl tr tt uk ur uz vi yi yo zh'.split(' ')
const timestamp = array({ type: 'number' })

function speech(accent) {
  const british = accent === 'british'
  return {
    category: 'text-to-audio',
    description: 'Read a short script in ' + (british ? 'British' : 'American') + ' English.',
    input: object({
      prompt: british ? string : { type: 'string', default: '' },
      voice: { type: 'string', enum: voices[accent], ...(british ? {} : { default: 'af_heart' }) },
      speed: { type: 'number', default: 1, minimum: 0.1, maximum: 5 },
      enable_safety_checker: safety,
    }, british ? ['prompt', 'voice'] : []),
    output: object({ audio: file }, ['audio']),
  }
}

export const mediaFields = {
  'fal-ai/kokoro/american-english': speech('american'),
  'fal-ai/kokoro/british-english': speech('british'),
  'fal-ai/trellis': {
    category: 'image-to-3d',
    description: 'Build a textured 3D object from one photograph.',
    input: object({
      image_url: string,
      enable_safety_checker: safety,
      seed: nullable({ type: 'integer' }),
      ss_guidance_strength: guidance(7.5),
      ss_sampling_steps: steps,
      slat_guidance_strength: guidance(3),
      slat_sampling_steps: steps,
      mesh_simplify: { type: 'number', minimum: 0.9, maximum: 0.98, default: 0.95 },
      texture_size: { type: 'integer', enum: [512, 1024, 2048], default: 1024 },
    }, ['image_url']),
    output: object({ model_mesh: file, timings: { type: 'object' } }, ['model_mesh', 'timings']),
  },
  'fal-ai/whisper': {
    category: 'speech-to-text',
    description: 'Turn speech into text or an English translation.',
    input: object({
      audio_url: string,
      task: { type: 'string', enum: ['transcribe', 'translate'], default: 'transcribe' },
      language: nullable({ type: 'string', enum: languages }),
      diarize: { type: 'boolean', default: false, title: 'Identify speakers (extra charges)' },
      chunk_level: { type: 'string', enum: ['none', 'segment', 'word'], default: 'segment' },
      batch_size: { type: 'integer', minimum: 1, maximum: 64, default: 64 },
      prompt: { type: 'string', default: '' },
      num_speakers: nullable({ type: 'integer' }),
    }, ['audio_url']),
    output: object({
      text: string,
      chunks: nullable(array(object({ timestamp, text: string, speaker: nullable(string) }, ['timestamp', 'text']))),
      inferred_languages: array({ type: 'string', enum: languages }),
      diarization_segments: array(object({ timestamp, speaker: string }, ['timestamp', 'speaker'])),
    }, ['text', 'inferred_languages', 'diarization_segments']),
  },
  'fal-ai/wizper': {
    category: 'speech-to-text',
    description: 'Transcribe a recording or translate it into English with timed segments.',
    input: object({
      audio_url: string,
      task: { type: 'string', enum: ['transcribe', 'translate'], default: 'transcribe' },
      language: { ...nullable({ type: 'string', enum: languages }), default: 'en' },
      chunk_level: { type: 'string', default: 'segment' },
      max_segment_len: { type: 'integer', minimum: 10, maximum: 29, default: 29 },
      merge_chunks: { type: 'boolean', default: true },
      version: { type: 'string', default: '3' },
    }, ['audio_url']),
    output: object({
      text: string,
      chunks: array(object({ timestamp, text: string }, ['timestamp', 'text'])),
      languages: array({ type: 'string', enum: languages }),
    }, ['text', 'chunks', 'languages']),
  },
}
