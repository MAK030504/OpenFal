import { createQueue } from './fal-queue.mjs'

// Only these reviewed operations can be submitted. Keep endpoint IDs and provider credentials server-side.
export const endpoints = {
  recast: 'fal-ai/kling-video/o1/video-to-video/edit',
  lipsync: 'fal-ai/sync-lipsync/v2',
  film: 'fal-ai/wan/v2.2-a14b/text-to-video',
  animate: 'fal-ai/wan/v2.2-5b/image-to-video',
  speech: 'fal-ai/kokoro/american-english',
  train: 'fal-ai/flux-lora-fast-training',
  mesh: 'fal-ai/trellis',
  remove: 'fal-ai/birefnet/v2',
  style: 'fal-ai/flux-lora',
}

function dataFile(data, pattern) {
  if (typeof data !== 'string' || !pattern.test(data)) throw Error('Select a compatible file.')
  const [prefix, payload] = data.split(',')
  return new Blob([Buffer.from(payload, 'base64')], { type: prefix.slice(5, -7) })
}
function buildInput({
  kind,
  prompt,
  source,
  ratio,
  voice,
  trigger,
  mode = 'style',
  steps,
  rights,
  path,
  frames,
  resolution,
  video,
  audio,
  people,
}) {
  if (kind === 'recast' || kind === 'lipsync') {
    if (rights !== true) throw Error('Confirm permission for all faces and voices in the clip.')
    const video_url = dataFile(
      video,
      kind === 'recast'
        ? /^data:video\/(?:mp4|quicktime);base64,/
        : /^data:video\/(?:mp4|quicktime|webm);base64,/,
    )
    if (kind === 'lipsync') {
      return { video_url, audio_url: dataFile(audio, /^data:audio\/(?:wav|mpeg|mp4|ogg|aac);base64,/) }
    }
    if (!Array.isArray(people) || !people.length || people.length > 3)
      throw Error('Select one to three people.')
    if (typeof prompt !== 'string' || prompt.length > 1000) throw Error('Use up to 1,000 extra characters.')
    const lines = []
    const image_urls = people.map((person, index) => {
      if (person?.rights !== true) throw Error('Confirm permission for every reference portrait.')
      if (typeof person.target !== 'string' || !person.target.trim() || person.target.length > 300)
        throw Error('Describe who to replace in up to 300 characters.')
      lines.push('Replace ' + person.target.trim() + ' with the person in @Image' + (index + 1) + '.')
      return dataFile(person.image, /^data:image\/(?:png|jpeg|webp);base64,/)
    })
    return { video_url, image_urls, prompt: [...lines, prompt].join(' ').trim(), keep_audio: true }
  }
  if (
    ['film', 'animate', 'speech', 'style'].includes(kind) &&
    (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000)
  )
    throw Error('Write a prompt of up to 2000 characters.')
  if (kind === 'train') {
    if (rights !== true || !/^[a-z0-9_]{2,32}$/i.test(trigger || '') || ![500, 1000, 1500].includes(steps))
      throw Error('Check dataset rights, trigger and training steps.')
    if (!['style', 'subject'].includes(mode)) throw Error('Choose style or subject training.')
    if (typeof source !== 'string' || source.length > Math.ceil(10 * 1024 * 1024 / 3) * 4 + 28)
      throw Error('Choose a dataset up to 10 MB.')
    return {
      data_archive_format: 'zip',
      images_data_url: dataFile(source, /^data:application\/zip;base64,UEs/),
      trigger_word: trigger,
      is_style: mode === 'style',
      steps,
    }
  }
  if (kind === 'speech') {
    if (!['af_heart', 'af_bella', 'am_michael', 'am_echo'].includes(voice)) throw Error('Select a voice.')
    return { prompt, voice }
  }
  if (kind === 'style') {
    if (typeof path !== 'string' || !/^https:\/\/(?:[\w-]+\.)*fal\.media\//.test(path))
      throw Error('Use the fal.media weights link from your training job.')
    return { prompt, loras: [{ path, scale: 1 }] }
  }
  const image = kind !== 'film' ? dataFile(source, /^data:image\/(?:png|jpeg|webp);base64,/) : null
  if (kind === 'remove' || kind === 'mesh') return { image_url: image }
  if (!['16:9', '9:16', '1:1'].includes(ratio)) throw Error('Invalid ratio.')
  const sizes = image ? ['580p', '720p'] : ['480p', '580p', '720p']
  if (resolution !== undefined && !sizes.includes(resolution)) throw Error('Unsupported resolution.')
  if (frames !== undefined && ![49, 81, 129, 161].includes(frames)) throw Error('Unsupported frame count.')
  return {
    prompt,
    aspect_ratio: ratio,
    ...(image && { image_url: image }),
    ...(frames && { num_frames: frames, frames_per_second: 16 }),
    ...(resolution && { resolution }),
  }
}

export async function runMedia(request, client) {
  const { kind, action, requestId } = request
  if (!Object.hasOwn(endpoints, kind) || typeof kind !== 'string') throw Error('Unsupported media task.')
  const endpoint = endpoints[kind]
  if (action === 'submit') {
    if (request.confirmed !== true) throw Error('Confirm provider charges before sending.')
    const input = buildInput(request)
    const { request_id } = await client.queue.submit(endpoint, { input })
    if (!/^[a-z0-9_-]{1,128}$/i.test(request_id || ''))
      throw Error('No request ID returned. Check your provider history before paying again.')
    return { requestId: request_id }
  }
  if (!/^[a-z0-9_-]{1,128}$/i.test(requestId || '')) throw Error('Invalid request ID.')
  const params = { requestId }
  if (action === 'cancel') {
    await client.queue.cancel(endpoint, params)
    return { status: 'Cancellation requested' }
  }
  if (action !== 'status') throw Error('Unknown media action.')
  const progress = await client.queue.status(endpoint, kind === 'train' ? { ...params, logs: true } : params)
  const { status } = progress
  const details = kind !== 'train' ? {} : {
    ...(Number.isInteger(progress.queue_position) && { position: progress.queue_position }),
    ...(progress.logs?.length && { logs: progress.logs.slice(-20).map(entry => String(entry.message).slice(0, 500)) }),
  }
  if (status !== 'COMPLETED') return { status, ...details }
  const { data } = await client.queue.result(endpoint, params)
  const output = {
    train: data.diffusers_lora_file,
    mesh: data.model_mesh,
    film: data.video,
    recast: data.video,
    lipsync: data.video,
    animate: data.video,
    speech: data.audio,
    remove: data.image,
    style: data.images?.[0],
  }[kind]
  if (!/^https:\/\//.test(output?.url)) throw Error('Result unavailable. Check the provider queue.')
  if (kind === 'train' && /^https:\/\//.test(data.config_file?.url)) details.config = data.config_file.url
  return { status, url: output.url, ...details }
}
export default {
  id: 'media',
  contract: 'fal-media/1',
  version: '1.0.0',
  async run(input, env) {
    if (!env.FAL_KEY) throw Error('Set FAL_KEY on your paired runner.')
    return runMedia(input, { queue: await createQueue(env.FAL_KEY) })
  },
}
