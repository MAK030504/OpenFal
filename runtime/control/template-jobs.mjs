import { randomUUID } from 'node:crypto'
import { setTimeout as sleep } from 'node:timers/promises'
import PQueue from 'p-queue'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { imageSize } from 'image-size'
import { z } from 'zod'
import { frameBlob } from '../workflows/video-io.mjs'
import { composePair } from '../../web/src/workflows/pair.js'
import together from '../../web/src/workflows/together.json' with { type: 'json' }

const defaults = together.nodes.find((n) => n.type === 'wan')
class StopFailed extends Error {}
const spec = z
  .object({
    images: z.tuple([z.string(), z.string()]),
    animate: z.boolean(),
    prompt: z
      .string()
      .trim()
      .min(1)
      .max(2000)
      .default(together.nodes.find((n) => n.type === 'prompt').prompt),
    seed: z.number().int().min(0).max(2147483647).default(defaults.seed),
    seconds: z.number().int().min(3).max(5).default(defaults.seconds),
  })
  .strict()

async function picture(src) {
  const checked = frameBlob(src).get('image')
  const bytes = Buffer.from(await checked.arrayBuffer())
  const { width, height } = imageSize(bytes)
  if (!width || !height || width * height > 24000000)
    throw Error('Choose two pictures up to 24 megapixels each.')
  return bytes
}

// A single-worker, session-only queue. No images are written to a gallery or database.
// The local model can retain its own inputs and generated media on this computer.
export function templateJobs({ video, acquire, tick = 1800 }) {
  const pending = new PQueue({ concurrency: 1 })
  const jobs = new Map()
  const age = 15 * 60 * 1000
  const terminal = (job) => ['failed', 'completed', 'cancelled'].includes(job.state)
  const describe = (job) => ({
    id: job.id,
    state: job.state,
    step: job.step,
    ...(job.error && { error: job.error }),
  })
  async function execute(job, bytes, options, notify) {
    const { signal } = job.controller
    const update = (step) => {
      job.state = 'running'
      job.step = step
      notify(describe(job))
    }
    signal.throwIfAborted()
    update('Prepare the two pictures')
    const images = await Promise.all(bytes.map((data) => loadImage(data)))
    signal.throwIfAborted()
    update('Compose the first frame')
    const image = composePair(createCanvas(1024, 576), ...images)
    if (!options.animate) return { image }
    const release = acquire()
    let id
    try {
      update('Start Wan on this computer')
      const { prompt, seed, seconds } = options
      const submit = await video({
        action: 'submit',
        prompt,
        seed,
        seconds,
        ratio: defaults.ratio,
        images: [image],
      })
      id = submit.id
      update('Render video')
      for (let n = 0; n < 1800; n++) {
        signal.throwIfAborted()
        const next = await video({ action: 'status', id })
        if (next.state === 'completed') {
          id = null
          return { image, video: next.video }
        }
        if (next.state !== 'pending') {
          id = null
          throw Error(next.reason || 'Video stopped. Check the local queue.')
        }
        await sleep(tick, undefined, { signal })
      }
      throw Error('Rendering timed out. Check the local queue.')
    } finally {
      try {
        if (id) {
          const result = await video({ action: 'cancel', id })
          if (result?.state !== 'cancelled') throw Error('No confirmation received.')
        }
      } catch (cause) {
        throw new StopFailed('The clip may still be running. Check the ComfyUI queue before trying again.', { cause })
      } finally {
        release()
      }
    }
  }
  function close() {
    for (const j of jobs.values()) {
      clearTimeout(j.timer)
      j.controller.abort()
    }
    jobs.clear()
  }
  function clear(id) {
    const item = jobs.get(id)
    if (!item) return
    clearTimeout(item.timer)
    jobs.delete(id)
  }
  return {
    close,
    async handle(req, res, reply, read) {
      const match = /^\/templates\/pair\/(queue|stream|[0-9a-f-]{36})(?:\/(result|cancel))?$/.exec(req.url)
      if (!match) return reply(404, { error: 'Unknown template route.' })
      const [, key, action] = match
      if (!['queue', 'stream'].includes(key)) {
        const job = jobs.get(key)
        if (!job) return reply(404, { error: 'Request missing or expired.' })
        if (action === 'cancel' && req.method === 'PUT') {
          if (terminal(job)) return reply(409, { error: 'The request has already finished.' })
          job.controller.abort()
          return reply(202, { id: key, state: 'stopping' })
        }
        if (req.method !== 'GET' || action === 'cancel')
          return reply(405, { error: 'Use GET to read the request.' })
        if (action === 'result' && job.state === 'completed')
          return reply(200, { ...describe(job), ...job.output })
        return reply(200, describe(job))
      }
      if (req.method !== 'POST' || action) return reply(405, { error: 'Use POST to send a job.' })
      const valid = spec.safeParse(await read())
      if (!valid.success)
        throw Error('Choose two images, an animate setting, a short prompt and a length of 3–5 seconds.')
      const { images, ...options } = valid.data
      const bytes = await Promise.all(images.map(picture))
      if (pending.size + pending.pending >= 4)
        return reply(429, { error: 'The template queue is full. Try again after a job finishes.' })
      // Bound the number and total bytes of retained results as well as the number of waiting requests.
      const finished = [...jobs.values()].filter(terminal)
      let cost = finished.reduce((n, j) => n + j.size, 0)
      while (finished.length >= 8 || cost > 96 * 1024 * 1024) {
        const old = finished.shift()
        cost -= old.size
        clear(old.id)
      }
      const streaming = key === 'stream'
      const job = {
        id: randomUUID(),
        controller: new AbortController(),
        state: 'queued',
        step: 'Waiting',
        size: 0,
      }
      jobs.set(job.id, job)
      const send = (value) => {
        if (streaming && !res.destroyed) res.write(JSON.stringify(value) + '\n')
      }
      if (streaming) {
        res.writeHead(200, { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-store' })
        res.once('close', () => {
          if (!terminal(job)) job.controller.abort()
        })
        send(describe(job))
      } else reply(202, describe(job))
      void pending.add(async () => {
        try {
          const output = await execute(job, bytes, options, send)
          job.controller.signal.throwIfAborted()
          job.output = output
          job.size = output.image.length + (output.video?.length || 0)
          job.state = 'completed'
          job.step = 'Ready'
        } catch (e) {
          job.state = job.controller.signal.aborted && !(e instanceof StopFailed) ? 'cancelled' : 'failed'
          job.step = job.state === 'cancelled' ? 'Stopped' : 'Failed'
          if (job.state === 'failed') job.error = e.message || 'Template failed.'
        } finally {
          send({ ...describe(job), ...job.output })
          if (streaming) {
            if (!res.destroyed) res.end()
            clear(job.id)
          } else if (jobs.has(job.id)) job.timer = setTimeout(() => clear(job.id), age).unref()
        }
      })
    },
  }
}
