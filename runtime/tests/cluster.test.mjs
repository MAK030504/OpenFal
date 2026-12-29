import test from 'node:test'
import assert from 'node:assert/strict'
import { cluster } from '../control/cluster.mjs'

const base = {
  id: 'lake', image: 'studio/model@sha256:' + 'a'.repeat(64), region: 'coast', namespace: 'studio',
  context: 'studio-west', gpu: 1, limit: 3, secret: 'workspace', volume: 'weights',
}
function fixture(kind, opts = {}) {
  const calls = []
  const state = { item: null, pods: [], revisions: [] }
  const profile = { ...base, kind, ...opts }
  const env = { OPENFAL_CLUSTER_PROFILES: JSON.stringify([profile]), OPENFAL_CLUSTER_WRITE: '1' }
  const call = cluster(env, async (_, p, args, data) => {
    assert.equal(p.context, 'studio-west')
    calls.push({ args, data })
    if (args[0] === 'get') {
      if (args[1] === 'pods') return { items: state.pods }
      if (args[1] === 'revisions.serving.knative.dev') return { items: state.revisions }
      return state.item
    }
    if (args[0] === 'logs') return 'startup'
    if (args.includes('--dry-run=server') && state.reject) throw Error('Rejected')
    return {}
  })
  return { calls, state, send: (task, extra) => call({ id: 'lake', version: null, confirm: 'lake', task, ...extra }) }
}

test('private HTTP worker cap, warm pool and health use Knative concurrency and server validation', async () => {
  const { send, calls, state } = fixture('service')
  const settings = await send('profiles')
  assert.equal(settings.profiles[0].volume, true)
  assert.doesNotMatch(JSON.stringify(settings), /workspace|studio-west/)
  await assert.rejects(send('deploy', { values: { replicas: 4 } }), /limits/)
  await assert.rejects(send('deploy', { values: { replicas: 2 }, command: 'ignored', confirm: 'different' }), /Confirm/)
  const values = { replicas: 2, minimum: 1, target: 5 }
  state.reject = true
  await assert.rejects(send('deploy', { values }), /Rejected/)
  assert.ok(!calls.some(c => c.args[0] === 'create' && !c.args.includes('--dry-run=server')))
  state.reject = false
  await send('deploy', { values })
  assert.ok(calls.at(-2).args.includes('--dry-run=server'))
  const svc = calls.at(-1).data
  assert.equal(svc.kind, 'Service')
  assert.equal(svc.metadata.labels['networking.knative.dev/visibility'], 'cluster-local')
  assert.equal(svc.spec.template.metadata.annotations['autoscaling.knative.dev/min-scale'], '1')
  assert.equal(svc.spec.template.spec.containerConcurrency, 5)
  assert.equal(svc.spec.template.spec.automountServiceAccountToken, false)
  const model = svc.spec.template.spec.containers[0]
  assert.equal(model.image, base.image)
  assert.equal(model.readinessProbe.httpGet.path, '/health-check')
  assert.equal(model.imagePullPolicy, 'IfNotPresent')
  assert.equal(model.volumeMounts[0].readOnly, true)
  assert.equal(model.resources.limits['nvidia.com/gpu'], '1')
})

test('queue depth scales jobs with a locked Prometheus source independently of service concurrency', async () => {
  const { send, calls } = fixture('queue', { prometheus: 'https://metrics.example', query: 'sum(queue_items)' })
  await send('deploy', { values: { replicas: 3, target: 12 } })
  const scaled = calls.at(-1).data
  assert.equal(scaled.kind, 'ScaledJob')
  assert.equal(scaled.spec.maxReplicaCount, 3)
  assert.equal(scaled.spec.triggers[0].metadata.threshold, '12')
  assert.equal(scaled.spec.triggers[0].metadata.query, 'sum(queue_items)')
  assert.equal(scaled.spec.jobTargetRef.template.spec.containerConcurrency, undefined)
})

test('batch task indexing, cancellation, unowned resources and stale changes', async () => {
  const { send, calls, state } = fixture('batch')
  await send('deploy', { values: { replicas: 3, completions: 12 } })
  const batch = calls.at(-1).data
  assert.equal(batch.spec.completionMode, 'Indexed')
  assert.equal(batch.spec.completions, 12)
  assert.equal(batch.spec.parallelism, 3)
  assert.equal(batch.spec.backoffLimit, 0)
  state.item = { metadata: { resourceVersion: 'v2' } }
  await assert.rejects(send('stop', { version: 'v2' }), /another application/)
  state.item.metadata.labels = batch.metadata.labels
  await assert.rejects(send('stop', { version: 'v1' }), /changed/)
  await send('stop', { version: 'v2' })
  assert.deepEqual(calls.at(-1).args, ['delete', 'jobs.batch/openfal-lake', '--wait=false', '--cascade=foreground'])
})

test('rollback and logs only accept listed pods and healthy revisions from this service', async () => {
  const { send, calls, state } = fixture('service')
  state.item = { metadata: { resourceVersion: 'a', labels: { 'openfal.io/profile': 'lake' } } }
  state.revisions.push({ metadata: { name: 'v1', labels: { 'serving.knative.dev/service': 'openfal-lake' } },
    status: { conditions: [{ type: 'Ready', status: 'True' }] } })
  await assert.rejects(send('rollback', { version: 'a', revision: 'other' }), /ready revision/)
  await send('rollback', { version: 'a', revision: 'v1' })
  assert.deepEqual(JSON.parse(calls.at(-1).args.at(-3)).spec.traffic, [{ revisionName: 'v1', percent: 100 }])
  await assert.rejects(send('logs', { pod: '--kubeconfig' }), /Refresh/)
  state.pods = [{ metadata: { name: 'lake-worker' } }]
  assert.deepEqual(await send('logs', { pod: 'lake-worker' }), { logs: 'startup' })
  assert.ok(calls.at(-1).args.includes('--tail=500'))
})
