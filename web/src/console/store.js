import { periodStart } from '../../../runtime/control/period.mjs'
import Dexie from 'dexie'
import { validPrice } from '../sandbox/engine.js'
import { outputCount } from '../models/charges.js'
import { addEvent, validRequest } from '../history/lifecycle.js'
import { admit, recoveryState, submissionKey } from '../history/submissions.js'
import { videoRecorder } from './video-history.js'

export const db = new Dexie('openfal-console-v1')
db.version(1).stores({
  runs: 'id,at,provider,state',
  assets: 'id,at,folder',
  policies: 'id',
  projects: 'id,at',
})
db.version(2).stores({ flowVersions: '[name+revision],name,created' })
db.version(3).stores({ drafts: 'id' })
export const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
})
export const when = (ms) => (ms ? new Date(ms).toLocaleString() : '—')
export const list = (table) => db[table].orderBy('at').reverse().toArray()
export const day = 86400000
export { periodStart }
export const micros = amount => Math.round(amount * 1e6)
export function usage(p, rows) {
  const start = periodStart(p.period)
  return rows.reduce(
    (sum, r) => (r.at >= start && r.provider === p.provider && r.billable && r.estimate > 0 ? sum + r.estimate : sum),
    0,
  )
}
async function record(row) {
  return db.transaction('rw', db.runs, db.policies, async () => {
    const policies = (await db.policies.toArray()).filter((p) => row.provider === p.provider)
    if (row.billable) {
      const all = await db.runs.where('provider').equals(row.provider).toArray()
      admit(row, all)
      for (const p of policies) {
        if (row.estimate !== p.reserve) throw Error('Spending rules changed. Review them before trying again.')
        if (p.lock && micros(usage(p, all) + row.estimate) > micros(p.limit))
          throw Error('Local spending lock would be exceeded. Review Spending controls.')
      }
    }
    await db.runs.add(row)
  })
}
export async function reconcileSubmission(id, external) {
  return db.transaction('rw', db.runs, async () => {
    const row = await db.runs.get(id)
    if (!row) throw Error('This request has been removed.')
    const next = recoveryState(row, external)
    if (external) {
      if (row.provider !== 'fal' || !validRequest(row.endpoint, external)) throw Error('Check the request ID.')
      const linked = await db.runs.where('provider').equals(row.provider).filter(
        (item) => item.endpoint === row.endpoint && item.external === external,
      ).first()
      if (linked && !linked.recovered) throw Error('That ID is already linked to another request.')
      if (linked) {
        row.events.push(...linked.events || [])
        await db.runs.delete(linked.id)
      }
      row.external = external
    } else if (next === 'not submitted') row.billable = false
    delete row.error
    addEvent(row, next)
    await db.runs.put(row)
  })
}

export async function saveAsset(data, name, folder = 'Generated', extra = {}) {
  if (!/^data:image\/(?:png|webp|jpeg);base64,/.test(data)) throw Error('Use a PNG, JPEG or WebP image.')
  const id = crypto.randomUUID()
  await db.assets.put({ id, at: Date.now(), data, name, folder, tags: '', ...extra })
  return id
}
export function createRecorder(client, landscape, warn = console.warn) {
  const quotes = new Map()
  async function job(provider, endpoint, input, fn, { direct = false, hosted = false } = {}) {
    const id = crypto.randomUUID(),
      at = Date.now()
    const billable = !['browser', 'comfyui', 'editor'].includes(provider)
    const policies = billable ? (await db.policies.toArray()).filter((p) => p.provider === provider) : []
    const estimate = policies[0]?.reserve || 0
    const row = {
      id,
      at,
      provider,
      endpoint,
      billable,
      estimate,
      state: 'running',
      events: [{ at, state: 'running' }],
    }
    if (billable) {
      row.submission = await submissionKey(provider, endpoint, input)
      const quote = quotes.get(row.submission)
      if (quote && quote.connection === client.status && at - quote.at < 15 * 60000)
        row.quote = { at: quote.at, total: quote.total }
    }
    if (endpoint === 'fal-ai/flux-lora-fast-training')
      row.training = { trigger: input.trigger, steps: input.steps }
    if (hosted) row.hostedImage = true
    if (!billable || endpoint === provider || hosted)
      row.input = {
        prompt: input.prompt,
        width: input.width,
        height: input.height,
        seed: input.seed,
        model: input.model,
        quality: input.quality,
        strength: input.strength,
        usedReference: !!input.image,
      }
    if (policies.length) {
      const all = await list('runs')
      for (const p of policies) {
        if (
          !p.lock &&
          micros(usage(p, all) + estimate) >= micros(p.limit) &&
          !confirm('Estimated ' + provider + ' usage will reach the ' + p.period + ' alert. Continue?')
        )
          throw Error('Cancelled before submission.')
      }
    }
    await record(row)
    let result
    try {
      result = await fn()
      if (billable && !direct && !result?.image && !validRequest(endpoint, result?.request_id || ''))
        throw Error('Missing provider request ID.')
    } catch (e) {
      await db.runs
        .where('id')
        .equals(id)
        .modify((r) => {
          const stopped = provider === 'browser' ? 'cancelled' : 'cancel requested'
          addEvent(r, billable ? 'unconfirmed' : e.name === 'AbortError' ? stopped : 'failed')
          r.error = billable ? 'The provider did not confirm this request. Check its history before retrying.' : e.message
        })
        .catch(() => warn('This error could not be saved in History. Check browser storage.'))
      if (billable) throw Error(e.message + ' Check Requests before trying again. The provider may still charge for this run.')
      throw e
    }
    const patch = {
      state: !direct && result.request_id ? 'queued' : 'completed',
      external: direct ? result.requestId : result.request_id,
      ...(direct && { direct: true, outputs: outputCount(result.data) }),
      ended: Date.now(),
    }
    if (result.image) {
      try {
        patch.asset = await saveAsset(result.image, input.prompt?.slice(0, 70) || endpoint, 'Generated', {
          request: id,
          ...(provider === 'browser' && input.photo ? { landscape: { photo: input.photo, opacity: input.opacity } } : {}),
        })
      } catch {
        patch.error = 'Could not save to Assets. Download the result now and check browser storage.'
        warn(patch.error)
      }
    }
    await db.runs
      .where('id')
      .equals(id)
      .modify((r) => {
        Object.assign(r, patch)
        addEvent(r, patch.state)
      })
      .catch(() => warn(result.request_id
        ? 'History could not save this request. Keep its ID to reopen it in Queue. ' + result.request_id
        : 'Could not update History. Check Assets or download the current result.'))
    return patch.asset ? { ...result, assetId: patch.asset } : result
  }
  return {
    get status() {
      return client.status
    },
    agent: client.agent,
    async hosted(body, model) {
      if (body.action === 'submit') {
        const endpoint = body.provider === 'imagineart' ? 'imagineart/' + model : model
        return job(body.provider, endpoint, { ...body, model }, () => client.hosted(body), { hosted: true })
      }
      const result = await client.hosted(body)
      if (!body.requestId) return result
      try {
        const row = await db.runs.where('provider').equals(body.provider)
          .filter(r => r.hostedImage && r.external === body.requestId).first()
        if (row) {
          if (result.image && !row.asset)
            row.asset = await saveAsset(result.image, row.input.prompt.slice(0, 70), 'Generated', { request: row.id })
          addEvent(row, result.state)
          await db.runs.update(row.id, {
            asset: row.asset, events: row.events, state: row.state, ended: row.ended,
            ...(result.image && { outputs: 1 }),
          })
        } else if (result.image) await saveAsset(result.image, 'Recovered ' + body.provider)
      } catch {
        result.storageWarning = true
      }
      return result
    },
    localTrain: client.localTrain,
    async train(body) {
      const endpoint = 'fal-ai/flux-lora-fast-training'
      const call = () => client.media({ ...body, kind: 'train' })
      if (body.action === 'submit')
        return job('fal', endpoint, body, async () => {
          const { requestId } = await call()
          if (!requestId) throw Error('No training ID received. Check your provider history before trying again.')
          return { request_id: requestId }
        })
      const result = await call()
      await db.runs
        .filter((row) => row.endpoint === endpoint && row.external === body.requestId)
        .modify(row => addEvent(row, body.action === 'cancel' || result.status === 'Cancellation requested' ? 'cancel requested' : result.status))
        .catch(() => { result.warning = 'The request log could not be updated. Keep the training ID.' })
      return result
    },
    sdkGrants: client.sdkGrants,
    gpu: client.gpu,
    deviceStatus: client.deviceStatus,
    localVideo: videoRecorder(client, db.runs, warn),
    upscale: client.upscale,
    setupUpscaler: client.setupUpscaler,
    checkComfy: client.checkComfy,
    async estimate(body) {
      const key = await submissionKey('fal', body.endpoint, body.input)
      quotes.delete(key)
      const connection = client.status
      const response = await client.estimate(body)
      const total = validPrice(response)
      if (total !== null) {
        if (quotes.size >= 50) quotes.delete(quotes.keys().next().value)
        quotes.set(key, { at: Date.now(), total, connection })
      }
      return response
    },
    platform: client.platform,
    assetLinks: client.assetLinks,
    workflows: client.workflows,
    streamWorkflow: (body, signal, receive) =>
      job('fal', body.endpoint, body.input, () => client.streamWorkflow(body, signal, receive), { direct: true }),
    realtime: client.realtime,
    streamFrames: client.streamFrames,
    control: client.control,
    refresh: client.refresh,
    open: client.open,
    async render(body, options = {}) {
      if (body.provider === 'sprite' || body.model === 'mini-pixel-art/l-p1') {
        const { spriteData } = await import('../pixel/client.js')
        const result = await job('browser', 'mini-pixel-art/l-p1', body, async () => ({
          image: await spriteData({ ...body, ...options }),
        }))
        return options.withAsset ? result : result.image
      }
      const result = await job('browser', 'browser', body, async () => ({ image: await landscape(body) }))
      return options.withAsset ? result : result.image
    },
    generate: (body, signal) => job(body.provider, body.provider, body, () => client.generate(body, signal)),
    async inference(body, signal) {
      if (body.action === 'run') return job('fal', body.endpoint, body.input, () => client.inference(body, signal), { direct: true })
      if (body.action === 'submit') return job('fal', body.endpoint, body.input, () => client.inference(body))
      const res = await client.inference(body)
      const state =
        body.action === 'result'
          ? 'completed'
          : body.action === 'cancel'
            ? 'cancel requested'
            : res.status?.toLowerCase()
      if (state)
        await db.runs
          .filter((r) => r.external === body.requestId && r.endpoint === body.endpoint)
          .modify((r) => {
            addEvent(r, state)
            if (body.action === 'result') r.outputs = outputCount(res.data)
          })
          .catch(() => warn('Could not update History. Keep your request ID to check progress in Queue.'))
      return res
    },
  }
}
export function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export const exportJSON = (v, name) =>
  download(new Blob([JSON.stringify(v, null, 2)], { type: 'application/json' }), name + '.json')
