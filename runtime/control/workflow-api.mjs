// The trusted adapter table is supplied by the launcher, never by a published graph.
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as wait } from 'node:timers/promises'
import { z } from 'zod'
import { workflowContract, bindRelease, releaseDefaults } from '../../web/src/workflows/release.js'
import { execute, schedule } from '../../web/src/workflows/execute.js'
import { nativeSize } from '../../web/src/workflows/graph.js'
import { grade } from '../../web/src/workflows/grade.js'
import { readImage } from '../transport.mjs'

const name = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/)
const version = z.number().int().min(1).max(2147483647)
const address = z.object({ name, revision: version }).strict()
const approvals = z
  .array(z.strictObject({
    step: z.number().int(), provider: z.string(), endpoint: z.string(),
    model: z.string().optional(), credits: z.number().nonnegative().optional(), usd: z.number().nonnegative().optional(),
  }))
  .max(32)
const invocation = z
  .object({ input: z.record(z.string(), z.string()), approve: approvals.default([]) })
  .strict()
const step = (run, version = '1.0.0', accepts) => ({ contract: 1, version, run, accepts })
const check = () => {
  throw Error('Run stopped. Check the queue before submitting again.')
}
export function serverNodes(deps, modules) {
  const local = step(async ({ node, input, frames }) => {
    const status = await deps.inventory()
    if (!status.comfy || !status.models.includes(node.model)) throw Error('Choose an installed image model.')
    return deps.generate({
      provider: 'comfyui',
      model: node.model,
      prompt: input,
      seed: node.seed,
      width: 768,
      height: 512,
      ...nativeSize(node),
      ...(frames.length ? { image: frames[0], strength: 0.65 } : {}),
    })
  }, modules.comfyui.version)
  const hosted = (provider) =>
    step(({ input }) => deps.generate({ provider, prompt: input }), modules[provider].version)
  const fal = step(
    async ({ node, input, frames, signal, stopped, progress }) => {
      const endpoint = node.model
      if (stopped()) check()
      const job = await deps.inference({
        action: 'submit',
        endpoint,
        input: { prompt: input, ...(frames.length ? { image_url: frames[0] } : {}) },
      })
      const requestId = job.request_id
      if (!requestId) throw Error('Missing request ID. Check the provider queue.')
      progress('Submitted ' + requestId)
      for (let i = 0; i < 900; i++) {
        if (stopped()) check()
        const s = await deps.inference({ endpoint, requestId, action: 'status' })
        if (s.status === 'COMPLETED') {
          const { data } = await deps.inference({ endpoint, requestId, action: 'result' })
          return readImage(data?.images?.[0]?.url || data?.image?.url)
        }
        if (!['IN_QUEUE', 'IN_PROGRESS'].includes(s.status)) throw Error('Provider failed. Check the queue.')
        await wait(2000, null, { signal })
      }
      throw Error('Check the existing provider request before retrying.')
    },
    modules['fal-queue'].version,
    (node) =>
      node.type === 'fal' ? node.model === 'fal-ai/flux/schnell' : node.model === 'fal-ai/flux-pro/kontext',
  )
  const surface = step(async ({ input, node }) => {
    const { createCanvas, loadImage } = await import('@napi-rs/canvas')
    const { imageSize } = await import('image-size')
    const bytes = Buffer.from(input.split(',')[1], 'base64')
    const { width, height } = imageSize(bytes)
    if (!width || !height || width * height > 20000000) throw Error('Choose an image under 20 megapixels.')
    const picture = await loadImage(bytes)
    if (node.type === 'filter') return grade(createCanvas(width, height), picture, node.model)
    const [x, y] = node.model.split(':').map(Number)
    const w = Math.round((1024 * x) / Math.max(x, y)),
      h = Math.round((1024 * y) / Math.max(x, y))
    const canvas = createCanvas(w, h)
    const context = canvas.getContext('2d')
    const cover = Math.max(w / width, h / height)
    function draw(scale) {
      context.drawImage(
        picture,
        (w - scale * width) / 2,
        (h - scale * height) / 2,
        scale * width,
        scale * height,
      )
    }
    if (node.type === 'extend') {
      context.filter = 'blur(30px)'
      draw(cover * 1.3 + 60 / Math.min(width, height))
      context.filter = 'none'
      draw(Math.min(w / width, h / height))
    } else draw(cover)
    return canvas.toDataURL('image/png')
  })
  return Object.freeze({
    prompt: step(({ node }) => node.prompt.trim()),
    suffix: step(({ node, input }) => [input, node.prompt.trim()].filter(Boolean).join(', ')),
    output: step(({ input }) => input),
    browser: step(async ({ node, input }) => {
      const [{ createCanvas }, { landscape }] = await Promise.all([
        import('@napi-rs/canvas'),
        import('../../web/src/landscape.js'),
      ])
      return landscape({ prompt: input, seed: node.seed, width: 768, height: 512 }, createCanvas)
    }),
    fal,
    falEdit: fal,
    replicate: hosted('replicate'),
    imagineart: step(context => deps.imagineWorkflow(context), modules.imagineart.version),
    localEdit: local,
    comfyui: local,
    filter: surface,
    crop: surface,
    extend: surface,
  })
}

export function workflowService(file, registry, configured) {
  const db = new DatabaseSync(file)
  db.exec(
    'CREATE TABLE IF NOT EXISTS published_flows(name TEXT NOT NULL, revision INTEGER NOT NULL, created INTEGER NOT NULL, body TEXT, PRIMARY KEY (name,revision))',
  )
  const find = db.prepare('SELECT * FROM published_flows WHERE name=? AND revision=? AND body IS NOT NULL')
  const list = db.prepare(
    'SELECT name,revision,created FROM published_flows WHERE body IS NOT NULL ORDER BY created DESC,revision DESC LIMIT 500',
  )
  const insert = db.prepare(
    'INSERT INTO published_flows(name,revision,created,body) SELECT ?,coalesce(max(revision),0)+1,?,? FROM published_flows WHERE name=? RETURNING revision',
  )
  const revoke = db.prepare(
    'UPDATE published_flows SET body=NULL WHERE name=? AND revision=? AND body IS NOT NULL',
  )
  function get(key) {
    const { name, revision } = address.parse(key)
    const row = find.get(name, revision)
    if (!row) throw Error('This workflow version is unavailable.')
    return { name, revision, created: row.created, ...JSON.parse(row.body) }
  }
  return {
    close: () => db.close(),
    list: () => list.all(),
    get,
    publish(data) {
      const params = z.object({ name, graph: z.unknown() }).strict().parse(data)
      const release = workflowContract(params.graph, registry)
      if (release.graph.nodes.length > 16 || Object.keys(release.output.properties).length > 4)
        throw Error('Use at most 16 steps and 4 outputs on this runner.')
      const { revision } = insert.get(params.name, Date.now(), JSON.stringify(release), params.name)
      const saved = get({ name: params.name, revision })
      return { ...saved, example: { input: releaseDefaults(saved) } }
    },
    revoke(data) {
      const key = address.parse(data)
      if (!revoke.run(key.name, key.revision).changes) throw Error('This workflow version is unavailable.')
      return key
    },
    async run(key, data, signal) {
      const release = get(key)
      const { input, approve } = invocation.parse(data)
      const graph = bindRelease(release, registry, input)
      const steps = approve.map(({ step, provider, endpoint }) => ({ step, provider, endpoint }))
      if (JSON.stringify(steps) !== JSON.stringify(release.approvals))
        throw Error('Review and approve each paid step in this version before running.')
      for (const item of approve) {
        const node = graph.nodes.find(n => n.id === item.step)
        if (item.provider === 'imagineart' && node?.model &&
          (item.model !== node.model || item.credits == null || item.usd == null))
          throw Error('Review the current ImagineArt model and price for every paid step.')
      }
      if (approve.some((p) => !configured().includes(p.provider)))
        throw Error('Configure each approved service before starting.')
      const events = []
      let bytes = 0
      const cache = new Map()
      const result = await execute(schedule(graph, cache), cache, registry, {
        signal,
        approvals: new Map(approve.map(item => [item.step, item])),
        stopped: () => signal.aborted,
        report: (node, state) => {
          if (state === 'Done' && node.type !== 'output') {
            bytes += cache.get(node.id)?.value?.length || 0
            if (bytes > 64000000) throw Error('This run exceeds the runner output limit.')
          }
          events.push({ step: node.id, state })
        },
      })
      if (signal.aborted) check()
      return {
        name: key.name,
        revision: key.revision,
        events,
        errors: result.errors.map(({ node, error }) => ({ step: node.id, error })),
        output: Object.fromEntries(result.results.map(({ node, image }) => ['output_' + node.id, image])),
      }
    },
  }
}
