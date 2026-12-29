// The owner installs kubectl and explicitly grants profiles in the runner environment.
// The browser can select a profile but never supply commands, credentials or manifests.
import { execFile } from 'node:child_process'
import { z } from 'zod'
import PQueue from 'p-queue'

const dns = z.string().regex(/^[a-z][a-z0-9-]*[a-z0-9]$/).max(63)
const label = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/).max(63)
const positive = z.number().int().min(1).max(500)
const profile = z.strictObject({
  id: dns.max(32),
  context: z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.:/@-]{0,250}$/),
  namespace: dns,
  region: label,
  kind: z.enum(['service', 'batch', 'queue']),
  image: z.string().regex(/^[a-z0-9][a-z0-9_:./-]+@sha256:[a-f0-9]{64}$/).max(512),
  gpu: z.number().int().min(0).max(16).default(0),
  limit: positive.max(100),
  secret: dns.optional(),
  volume: dns.optional(),
  port: z.number().int().min(1024).max(65535).default(5000),
  health: z.string().regex(/^\/[a-zA-Z0-9_./-]*$/).default('/health-check'),
  prometheus: z.url().refine(s => {
    const u = new URL(s)
    return u.protocol === 'https:' && !u.username && !u.password && !u.search && !u.hash
  }).optional(),
  query: z.string().min(1).max(1024).optional(),
})
const changes = z.strictObject({
  replicas: positive, minimum: z.number().int().min(0).max(100).default(0),
  target: positive.default(1), completions: positive.default(1),
})
const managed = 'openfal.io/profile'
const names = {
  service: 'services.serving.knative.dev',
  batch: 'jobs.batch',
  queue: 'scaledjobs.keda.sh',
}
const ready = item => item.status?.conditions?.find(c => c.type === 'Ready')?.status === 'True'
const summary = item => ({
  name: item.metadata.name,
  created: item.metadata.creationTimestamp,
  ready: ready(item),
  conditions: (item.status?.conditions || []).map(({ type, status, reason }) => ({ type, status, reason })),
})

function settings(raw) {
  if (!raw) return []
  try {
    const profiles = z.array(profile).max(50).parse(JSON.parse(raw))
    if (new Set(profiles.map(p => p.id)).size !== profiles.length) throw Error()
    if (profiles.some(p => p.kind === 'queue' && (!p.query || !p.prometheus))) throw Error()
    return profiles
  } catch {
    throw Error('Check the approved cluster profiles, image digests and queue settings in OPENFAL_CLUSTER_PROFILES.')
  }
}

// References: Knative Serving v1 Service and Revision CRDs, Kubernetes batch/v1
// Indexed Job, KEDA v1alpha1 ScaledJob with its Prometheus queue-depth scaler.
export function workload(p, values) {
  const { replicas, minimum, target, completions } = changes.parse(values)
  if (replicas > p.limit || minimum > replicas) throw Error('Check the worker limits for this profile.')
  const labels = { [managed]: p.id }
  const metadata = { name: 'openfal-' + p.id, namespace: p.namespace, labels }
  const container = {
    name: 'model', image: p.image, imagePullPolicy: 'IfNotPresent',
    securityContext: { allowPrivilegeEscalation: false, runAsNonRoot: true, capabilities: { drop: ['ALL'] } },
    ...(p.gpu && { resources: { limits: { 'nvidia.com/gpu': String(p.gpu) } } }),
    ...(p.secret && { envFrom: [{ secretRef: { name: p.secret } }] }),
    ...(p.volume && { volumeMounts: [{ name: 'weights', mountPath: '/models', readOnly: true }] }),
  }
  const template = {
    metadata: { labels },
    spec: {
      automountServiceAccountToken: false,
      containers: [container],
      ...(p.volume && { volumes: [{
        name: 'weights', persistentVolumeClaim: { claimName: p.volume, readOnly: true },
      }] }),
    },
  }
  if (p.kind === 'service') {
    metadata.labels = { ...labels, 'networking.knative.dev/visibility': 'cluster-local' }
    template.metadata.annotations = {
      'autoscaling.knative.dev/min-scale': String(minimum),
      'autoscaling.knative.dev/max-scale': String(replicas),
      'autoscaling.knative.dev/metric': 'concurrency',
      'autoscaling.knative.dev/target': String(target),
    }
    template.spec.containerConcurrency = target
    container.ports = [{ containerPort: p.port }]
    container.readinessProbe = { httpGet: { path: p.health, port: p.port } }
    return {
      apiVersion: 'serving.knative.dev/v1', kind: 'Service', metadata,
      spec: { template, traffic: [{ latestRevision: true, percent: 100 }] },
    }
  }
  template.spec.restartPolicy = 'Never'
  const job = { template, backoffLimit: 0 }
  if (p.kind === 'batch') {
    if (replicas > completions) throw Error('Choose at least one task for each worker.')
    return { apiVersion: 'batch/v1', kind: 'Job', metadata,
      spec: { ...job, parallelism: replicas, completions, completionMode: 'Indexed' } }
  }
  return {
    apiVersion: 'keda.sh/v1alpha1', kind: 'ScaledJob', metadata,
    spec: {
      jobTargetRef: job, maxReplicaCount: replicas, minReplicaCount: minimum,
      rollout: { strategy: 'gradual' },
      triggers: [{ type: 'prometheus', metadata: {
        serverAddress: p.prometheus, query: p.query, threshold: String(target),
      } }],
    },
  }
}

function kubectl(env, profile, args, input, text) {
  const allowed = ['PATH', 'KUBECONFIG', 'HOME', 'USERPROFILE', 'SystemRoot']
  const childEnv = Object.fromEntries(allowed.filter(k => env[k]).map(k => [k, env[k]]))
  return new Promise((resolve, reject) => {
    const child = execFile('kubectl', [
      '--context=' + profile.context, '--namespace=' + profile.namespace, '--request-timeout=20s', ...args,
    ], { env: childEnv, timeout: 30000, maxBuffer: 4 * 1024 * 1024, windowsHide: true }, (error, stdout) => {
      if (error) return reject(Error(error.code === 'ENOENT' ? 'Install kubectl on the paired computer.' :
        'The cluster request failed. Check your access, installed controllers and network. Refresh status before trying a change again.'))
      try {
        resolve(text ? stdout : stdout.trim() ? JSON.parse(stdout) : null)
      } catch { reject(Error('The cluster did not return readable status.')) }
    })
    child.stdin.on('error', () => reject(Error('The cluster request was interrupted. Refresh status.')))
    child.stdin.end(input && JSON.stringify(input))
  })
}

export function cluster(env, invoke = kubectl) {
  const queue = new PQueue({ concurrency: 1 })
  let predictors
  const { OPENFAL_CLUSTER_PROFILES: raw, OPENFAL_CLUSTER_WRITE: write } = env
  const writable = write === '1'
  return async function call(request) {
    if (request.task === 'predictor') {
      if (!predictors) {
        const { cogServices } = await import('./cog.mjs')
        predictors ??= cogServices(env)
      }
      return predictors(request)
    }
    const profiles = settings(raw)
    if (request.task === 'profiles') return {
      writable, profiles: profiles.map(({ id, kind, region, gpu, limit, volume, secret, image }) =>
        ({ id, kind, region, gpu, limit, volume: !!volume, secret: !!secret, image })),
    }
    const p = profiles.find(row => row.id === request.id)
    if (!p) throw Error('Choose a configured profile on this runner.')
    const name = 'openfal-' + p.id
    const resource = names[p.kind] + '/' + name
    const run = (args, input, text = false) => invoke(env, p, args, input, text)
    const list = async kind => (await run(['get', kind, '-l', managed + '=' + p.id, '-o', 'json'])).items
    const revisions = async () => p.kind === 'service'
      ? (await list('revisions.serving.knative.dev')).filter(r => r.metadata.labels?.['serving.knative.dev/service'] === name)
      : []
    const current = async () => {
      const item = await run(['get', resource, '--ignore-not-found', '-o', 'json'])
      if (item && item.metadata.labels?.[managed] !== p.id)
        throw Error('This name belongs to another application. Choose a different profile.')
      return item
    }
    if (request.task === 'inspect') {
      const [item, pods, versions] = await Promise.all([current(), list('pods'), revisions()])
      return {
        resource: item && {
          ...summary(item), version: item.metadata.resourceVersion,
          traffic: item.status?.traffic?.map(({ revisionName, percent }) => ({ revisionName, percent })),
          url: item.status?.url,
          active: item.status?.active, succeeded: item.status?.succeeded, failed: item.status?.failed,
        },
        revisions: versions.map(summary),
        pods: pods.map(pod => ({
          ...summary(pod), phase: pod.status?.phase,
          state: pod.status?.containerStatuses?.find(c => c.name === 'model')?.state?.waiting?.reason,
          node: pod.spec?.nodeName, started: pod.status?.startTime,
        })),
      }
    }
    if (request.task === 'logs') {
      const pod = (await list('pods')).find(row => row.metadata.name === request.pod)
      if (!pod) throw Error('Refresh and choose a running or recently finished worker.')
      return { logs: await run(['logs', pod.metadata.name, '-c', 'model', '--tail=500', '--timestamps=true'], null, true) }
    }
    if (!writable) throw Error('The cluster is read only. Enable changes on the paired computer.')
    return queue.add(async () => {
      const existing = await current()
      if ((existing?.metadata.resourceVersion || null) !== request.version)
        throw Error('The workload changed. Refresh it and review the new status.')
      if (request.confirm !== p.id) throw Error('Confirm the selected profile first.')
      if (request.task === 'stop' && existing) {
        await run(['delete', resource, '--wait=false', '--cascade=foreground'], null, true)
        return { message: 'Stop requested. Refresh to confirm the workers have ended.' }
      }
      if (request.task === 'rollback' && existing && p.kind === 'service') {
        const revision = (await revisions()).find(r => r.metadata.name === request.revision && ready(r))
        if (!revision) throw Error('Choose a ready revision of this service.')
        const patch = { metadata: { resourceVersion: request.version },
          spec: { traffic: [{ revisionName: revision.metadata.name, percent: 100 }] } }
        await run(['patch', resource, '--type=merge', '-p', JSON.stringify(patch), '-o', 'json'])
        return { message: 'Traffic change requested. Refresh to confirm the serving version.' }
      }
      if (request.task !== 'deploy') throw Error('Choose a supported cluster action.')
      if (existing && p.kind === 'batch') throw Error('Remove the previous batch before submitting another.')
      const manifest = workload(p, request.values)
      if (existing) manifest.metadata.resourceVersion = request.version
      const command = [existing ? 'replace' : 'create', '-f', '-', '-o', 'json']
      await run([...command, '--dry-run=server'], manifest)
      await run(command, manifest)
      return { message: 'Cluster accepted the workload. Refresh to follow startup and readiness.' }
    })
  }
}
