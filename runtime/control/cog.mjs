// Cog's synchronous HTTP API holds one request open until the predictor
// returns. Closing that connection is how Cog interrupts a synchronous run.
// Only this runner can choose an origin, path prefix or bearer credential.
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { imageSize } from 'image-size'
import { z } from 'zod'

const service = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
  url: z.url().refine(value => {
    const u = new URL(value)
    return !u.username && !u.password && !u.search && !u.hash &&
      (u.protocol === 'https:' || (u.protocol === 'http:' && ['127.0.0.1', '[::1]'].includes(u.hostname)))
  }),
  tokenEnv: z.string().regex(/^OPENFAL_COG_TOKEN_[A-Z0-9_]+$/).optional(),
})

function settings(raw) {
  if (!raw) return []
  try {
    const services = z.array(service).max(32).parse(JSON.parse(raw))
    if (new Set(services.map(s => s.id)).size !== services.length) throw Error()
    return services
  } catch {
    throw Error('Check OPENFAL_COG_SERVICES on the paired computer. Use unique names and HTTPS or local addresses.')
  }
}

const mib = 1024 * 1024

// Only the bundled predictor can launch a local build. Its inputs are files
// outside the build context, never paths or commands supplied by the client.
const blurExample = { id: 'example:blur' }
class CogCommandError extends Error {}
function blurInput({ image, blur = 5 }) {
  if (!Number.isFinite(blur) || blur < 0 || blur > 100) throw Error('Use a blur radius from 0 to 100.')
  const match = typeof image === 'string' && /^data:image\/(png|jpeg);base64,/.exec(image)
  if (!match) throw Error('Upload a PNG or JPEG for the blur example.')
  const bytes = Buffer.from(image.slice(match[0].length), 'base64')
  if (bytes.length > 10 * mib) throw Error('Choose a picture up to 10 MiB.')
  let size
  try { size = imageSize(bytes) } catch {}
  const type = match[1] === 'jpeg' ? 'jpg' : 'png'
  if (size?.type !== type || !size.width || !size.height || size.width * size.height > 4000000)
    throw Error('Use a valid PNG or JPEG up to 4 megapixels.')
  return { bytes, type, blur }
}

async function runBlur(env, { bytes, type, blur }, job) {
  const signal = AbortSignal.any([job.controller.signal, AbortSignal.timeout(30 * 60 * 1000)])
  const dir = await mkdtemp(join(tmpdir(), 'openfal-cog-'))
  try {
    const file = join(dir, 'input.' + type)
    const result = join(dir, 'output.' + (blur === 0 ? type : 'png'))
    await writeFile(file, bytes, { mode: 0o600, signal })
    const allowed = ['PATH', 'HOME', 'USERPROFILE', 'SystemRoot', 'TMPDIR', 'TEMP', 'TMP']
    const childEnv = Object.fromEntries(allowed.filter(k => env[k]).map(k => [k, env[k]]))
    signal.throwIfAborted()
    await new Promise((resolve, reject) => {
      const child = spawn('cog', ['run', '-i', 'image=@' + file, '-i', 'blur=' + blur, '-o', result], {
        cwd: new URL('../../vendor/cog/examples/blur/', import.meta.url),
        env: childEnv, stdio: 'ignore', windowsHide: true,
      })
      let timer
      const stop = () => {
        child.kill('SIGINT')
        timer = setTimeout(() => child.kill('SIGKILL'), 10000)
        timer.unref()
      }
      signal.addEventListener('abort', stop, { once: true })
      child.once('spawn', () => { job.stage = 'Building or reusing the container and running the blur' })
      child.once('error', () => reject(new CogCommandError('Install Cog on the paired computer and check that its example files are present.')))
      child.once('close', code => {
        signal.removeEventListener('abort', stop)
        clearTimeout(timer)
        if (signal.aborted) return reject(new CogCommandError('The blur command was interrupted. Check Docker on the paired computer.'))
        if (code !== 0) return reject(new CogCommandError('Cog failed. Check Docker, the image format and access to software downloads.'))
        resolve()
      })
    })
    job.stage = 'Reading the picture'
    const output = await readFile(result, { signal })
    const mime = imageSize(output).type === 'jpg' ? 'jpeg' : 'png'
    return { status: 'succeeded', output: 'data:image/' + mime + ';base64,' + output.toString('base64') }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

async function read(response, limit) {
  let size = 0
  const chunks = []
  for await (const chunk of response.body) {
    if ((size += chunk.length) > limit * mib)
      throw Error('The container response exceeds ' + limit + ' MiB. Use a smaller output or configure file storage.')
    chunks.push(chunk)
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()) }
  catch { throw Error('Expected a JSON response. Check the Cog service address and its logs.') }
}

async function request(transport, service, token, path, input, signal) {
  const timeout = AbortSignal.timeout(input ? 30 * 60 * 1000 : 60000)
  const response = await transport(service.url.replace(/\/+$/, '') + path, {
    redirect: 'error',
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    headers: {
      Accept: 'application/json',
      ...(token && { Authorization: 'Bearer ' + token }),
      ...(input && { 'Content-Type': 'application/json' }),
    },
    ...(input && { method: 'POST', body: JSON.stringify({ input }) }),
  }).catch(() => {
    throw Error('Could not reach the model. Check the service address.')
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => {})
    const hint = {
      401: 'Check the access token on your paired computer.',
      403: 'Check this service’s access permissions.',
      409: 'The model is busy. Wait for an available worker.',
      422: 'Check the required fields and file formats.',
    }[response.status]
    if (hint) throw Object.assign(Error(hint), { rejected: true })
    throw Error('Model service returned HTTP ' + response.status + '.')
  }
  return read(response, input ? 32 : 2)
}

export function cogServices(env, transport = fetch) {
  // Keep one receipt per service in this runner so a page refresh can
  // rejoin an in-flight request without submitting another prediction.
  const jobs = new Map()
  const profiles = settings(env.OPENFAL_COG_SERVICES)
  if (env.OPENFAL_COG_BLUR === '1') profiles.push(blurExample)
  const summary = job => job && ({ ticket: job.ticket, state: job.state, started: job.started, stage: job.stage })
  return async ({ operation, id, ticket, input, confirm }) => {
    if (operation === 'list') return {
      services: profiles.map(({ id, tokenEnv }) => ({
        id, example: id === blurExample.id, missingToken: !!tokenEnv && !env[tokenEnv], job: summary(jobs.get(id)),
      })),
    }
    const profile = profiles.find(p => p.id === id)
    if (!profile) throw Error('Choose a service approved on your paired computer.')
    const job = jobs.get(id)
    if (['status', 'cancel', 'clear'].includes(operation)) {
      if (!job || ticket !== job.ticket) throw Error('This request changed or expired. Refresh the list of models.')
      if (operation === 'clear') {
        if (job.controller) throw Error('Stop the prediction first.')
        clearTimeout(job.expiry)
        jobs.delete(id)
        return { cleared: true }
      }
      if (operation === 'cancel' && job.controller) {
        job.state = 'stopping'
        job.controller.abort()
      }
      return { ...summary(job), result: job.result, message: job.message }
    }
    const token = profile.tokenEnv && env[profile.tokenEnv]
    if (profile.tokenEnv && !token) throw Error('Set the service token on the paired computer, then restart the runner.')
    if (confirm !== id) throw Error('Confirm which model to contact first.')
    const call = (path, input, signal) => request(transport, profile, token, path, input, signal)
    if (operation === 'inspect') {
      if (profile === blurExample) throw Error('Select the included blur example and upload a picture.')
      const { status } = await call('/health-check')
      if (status !== 'READY') return { status }
      const schema = await call('/openapi.json')
      if (!schema.paths?.['/predictions']?.post) throw Error('This server does not publish a Cog prediction form.')
      return { status, schema }
    }
    if (operation !== 'run' || !input || typeof input !== 'object' || Array.isArray(input))
      throw Error('Provide the model inputs first.')
    if (job?.controller) throw Error('This model already has a running prediction. Refresh the list to follow it.')
    if (job && ticket !== job.ticket) throw Error('Review the last result before replacing it.')
    if (!job && jobs.size >= 4) throw Error('Clear a previous model result before starting another.')
    const example = profile === blurExample && blurInput(input)
    clearTimeout(job?.expiry)
    const controller = new AbortController()
    const next = { ticket: randomUUID(), started: Date.now(), state: 'waiting', controller }
    jobs.set(id, next)
    void (async () => {
      try {
        const response = example ? await runBlur(env, example, next) : await call('/predictions', input, controller.signal)
        if (response.status === 'succeeded' && Object.hasOwn(response, 'output')) {
          next.state = 'succeeded'
          next.result = { output: response.output, metrics: response.metrics }
        } else if (response.status === 'canceled') next.state = 'canceled'
        else if (response.status === 'failed') {
          next.state = 'failed'
          next.message = String(response.error || 'Check the model logs.').slice(0, 1000)
        } else throw Error('Unexpected prediction response.')
      } catch (error) {
        if (controller.signal.aborted) {
          next.state = 'disconnected'
          next.message = example ? 'Stopped the Cog command. Check Docker to confirm the container ended.' :
            'Disconnected to stop the prediction. Check the worker logs to confirm it ended.'
        } else if (example) {
          next.state = 'failed'
          next.message = error instanceof CogCommandError ? error.message :
            'Could not complete the blur. Check Docker and temporary storage on the paired computer.'
        } else {
          next.state = error.rejected ? 'failed' : 'unconfirmed'
          next.message = error.message + (error.rejected ? '' : ' Check the worker logs before trying again.')
        }
      } finally {
        delete next.stage
        delete next.controller
        next.expiry = setTimeout(() => { if (jobs.get(id) === next) jobs.delete(id) }, 30 * 60 * 1000)
        next.expiry.unref()
      }
    })()
    return summary(next)
  }
}
