// Node adaptation of tonydzi/lambda-cloud-mcp's LambdaClient, flatten_types,
// check_price and launch_instance. See LICENSE-lambda.txt. Protocol 1.10.0
// https://cloud.lambda.com/api/v1/openapi.json
import { randomUUID } from 'node:crypto'
import { isIPv4 } from 'node:net'
import PQueue from 'p-queue'
import { z } from 'zod'

const name = z.string().min(1).max(256)
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const price = z.number().int().positive()
const type = z.object({
  name, description: name, price_cents_per_hour: price,
  specs: z.object({ gpus: z.number().int(), memory_gib: z.number(), storage_gib: z.number() }),
})
const region = z.object({ name })
const instance = z.object({
  id, name: z.string().optional(), status: name, ip: z.string().optional(),
  ssh_key_names: z.array(name), file_system_names: z.array(name), region, instance_type: type,
  actions: z.object({ terminate: z.object({ available: z.boolean() }) }),
})
const intent = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('instances'), page: z.string().max(4096).optional() }),
  z.strictObject({ action: z.literal('status'), id }),
  z.strictObject({ action: z.literal('options') }),
  z.strictObject({
    action: z.literal('review'), name: z.string().trim().min(1).max(64),
    machine: name, region: name, ssh: id, storage: id.optional(), budget: price,
    cents: price,
  }),
  z.strictObject({ action: z.literal('launch'), review: z.uuid(), confirm: z.literal(true) }),
  z.strictObject({ action: z.literal('terminate'), id, confirm: id }),
])
const uncertain = 'Check your machines in Lambda Cloud before trying again. Nothing was retried.'
function parse(schema, value) {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw Error('Unexpected Lambda response. ' + uncertain)
  return parsed.data
}

function flattenTypes(data) {
  const types = parse(z.record(z.string(), z.object({
    instance_type: type, regions_with_capacity_available: z.array(region),
  })), data)
  return Object.values(types).map(({ instance_type: t, regions_with_capacity_available }) => ({
    ...t, regions: regions_with_capacity_available.map(r => r.name),
  })).filter(t => t.specs.gpus > 0).sort((a, b) => a.price_cents_per_hour - b.price_cents_per_hour)
}

function checkMachine(machines, input) {
  const machine = machines.find(t => t.name === input.machine)
  if (!machine?.regions.includes(input.region)) throw Error('Capacity changed. Refresh and choose an available region.')
  if (machine.price_cents_per_hour > input.budget)
    throw Error('This GPU exceeds your hourly limit. Choose another machine or change your limit.')
  if (machine.price_cents_per_hour !== input.cents)
    throw Error('The rate changed. Refresh availability and review the new price.')
  return machine
}

// Only these fields can leave the runner. In particular, never return Jupyter
// credentials, public key contents, owner information or provider error bodies.
function summary({ id, name, status, ip, ssh_key_names, file_system_names, region, instance_type, actions }) {
  return {
    id, name, status, region: region.name, machine: instance_type.description,
    cents: instance_type.price_cents_per_hour, disk: instance_type.specs.storage_gib,
    keys: ssh_key_names, storage: file_system_names, canTerminate: actions.terminate.available,
    ssh: status === 'active' && isIPv4(ip) ? 'ssh ubuntu@' + ip : undefined,
  }
}

export function lambdaCloud(env, {
  transport = fetch, now = Date.now,
  queue = new PQueue({ concurrency: 1, intervalCap: 1, interval: 1050, strict: true }),
} = {}) {
  const key = env.LAMBDA_API_KEY?.trim()
  const writable = !!key && env.LAMBDA_MCP_ALLOW_WRITE === '1'
  let pending, writing = false, nextLaunch = 0
  const request = (path, payload) => queue.add(async () => {
    let response, body
    try {
      response = await transport('https://cloud.lambda.com/api/v1/' + path, {
        method: payload ? 'POST' : 'GET',
        headers: {
          Authorization: 'Bearer ' + key, Accept: 'application/json',
          ...(payload && { 'Content-Type': 'application/json' }),
        },
        body: payload && JSON.stringify(payload),
        redirect: 'error', signal: AbortSignal.timeout(30000),
      })
      if (response.ok) body = await response.json()
    } catch {
      throw Error('Lost contact with Lambda. ' + uncertain)
    }
    if (!response.ok) {
      const help = {
        401: 'Check the Lambda key on the runner.',
        403: 'Check your Lambda account permissions and quota.',
        404: 'Refresh your machines. This resource could be gone.',
        429: 'Wait a minute, then refresh your machines.',
      }
      throw Error('Lambda returned HTTP ' + response.status + '. ' + (help[response.status] || uncertain))
    }
    if (body?.data == null) throw Error('Incomplete Lambda response. ' + uncertain)
    return body
  })
  const machines = async () => flattenTypes((await request('instance-types')).data)
  async function options() {
    const keys = parse(z.array(z.object({ id, name, workspace_id: id.optional() })), (await request('ssh-keys')).data)
    const storage = parse(z.array(z.object({
      id, name, workspace_id: id.optional(), region, mount_point: name,
    })), (await request('filesystems')).data)
    return { keys, storage, machines: await machines() }
  }
  async function get(resource) {
    const row = parse(instance, (await request('instances/' + resource)).data)
    if (row.id !== resource) throw Error('The machine ID changed. Refresh your machines.')
    return summary(row)
  }
  async function call(raw) {
    if (!key) throw Error('Connect Lambda Cloud on your runner first.')
    const result = intent.safeParse(raw)
    if (!result.success) throw Error('Check your choices and confirm the action.')
    const input = result.data
    if (input.action === 'options') return options()
    if (input.action === 'instances') {
      const search = new URLSearchParams({ page_size: '100' })
      if (input.page) search.set('page_token', input.page)
      const body = await request('instances?' + search)
      return { instances: parse(z.array(instance), body.data).map(summary), page: body.page_token || null }
    }
    if (input.action === 'status') return get(input.id)
    if (!writable) throw Error('Read-only access. Enable machine changes on your runner.')
    if (writing) throw Error('Wait for the current machine change to finish.')
    if (input.action === 'review') {
      const data = await options()
      const selected = checkMachine(data.machines, input)
      const ssh = data.keys.find(k => k.id === input.ssh)
      if (!ssh) throw Error('Choose a saved access key.')
      const volume = data.storage.find(v => v.id === input.storage)
      if (input.storage && (volume?.region.name !== input.region || volume.workspace_id !== ssh.workspace_id))
        throw Error('Choose storage in the same region and workspace.')
      const payload = {
        name: input.name, region_name: input.region, instance_type_name: input.machine,
        ssh_key_names: [ssh.name], file_system_names: volume ? [volume.name] : [],
        ...(ssh.workspace_id && { workspace_id: ssh.workspace_id }),
      }
      pending = { review: randomUUID(), expires: now() + 120000, input, payload }
      return {
        review: pending.review, name: input.name, region: input.region, machine: selected.description,
        cents: selected.price_cents_per_hour, budget: input.budget, ssh: ssh.name,
        storage: volume?.name, disk: selected.specs.storage_gib,
      }
    }
    writing = true
    try {
      if (input.action === 'terminate') {
        if (input.confirm !== input.id) throw Error('Enter the full ID of the machine to terminate.')
        if (!(await get(input.id)).canTerminate) throw Error('Lambda cannot terminate this machine right now.')
        const { data } = await request('instance-operations/terminate', { instance_ids: [input.id] })
        const row = parse(z.array(instance), data.terminated_instances).find(item => item.id === input.id)
        if (!row) throw Error('Termination was not confirmed. ' + uncertain)
        return summary(row)
      }
      if (!pending || input.review !== pending.review || pending.expires <= now())
        throw Error('This review expired or was already used. Check your machines before reviewing again.')
      const approved = pending
      pending = undefined
      if (now() < nextLaunch) throw Error('Wait 12 seconds between launches and review again.')
      checkMachine(await machines(), approved.input)
      nextLaunch = now() + 12000
      const { data } = await request('instance-operations/launch', approved.payload)
      const [created] = parse(z.array(id).length(1), data.instance_ids)
      return { id: created }
    } finally {
      writing = false
    }
  }
  return { configured: !!key, writable, call }
}
