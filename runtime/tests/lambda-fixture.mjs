import assert from 'node:assert/strict'
import PQueue from 'p-queue'
import { lambdaCloud } from '../control/lambda.mjs'

// Minimal local transport for the Lambda Cloud API v1.10.0 OpenAPI shapes.
// Does not bind a port, read process.env or request an external resource.
const region = { name: 'us-west-1', description: 'West' }
const workspace_id = 'team1'
const machine = {
  name: 'gpu_1x', description: 'One GPU', gpu_description: 'GPU', architecture: 'x86_64',
  price_cents_per_hour: 240, specs: { memory_gib: 200, storage_gib: 512, vcpus: 8, gpus: 1 },
}
const access = { id: 'key1', name: 'workstation', workspace_id, public_key: 'sensitive' }
const volume = { id: 'disk1', name: 'art', mount_point: '/lambda/nfs/art', workspace_id, region }
const review = {
  action: 'review', machine: machine.name, name: 'Render A', ssh: access.id,
  region: region.name, storage: volume.id, cents: 240, budget: 300,
}
const item = {
  id: 'abc123', name: 'Render A', ip: '192.0.2.52', first_healthy: null,
  instance_type: machine, region, workspace_id, ssh_key_names: [access.name], file_system_names: [volume.name],
  jupyter_token: 'sensitive', jupyter_url: 'sensitive', actions: { terminate: { available: true } },
}
export function fixture(writable = true) {
  const state = {
    writes: [], reads: [], times: 0, capacity: [region], listed: { ...item, status: 'active' },
    price: 240, storage: [volume],
  }
  const transport = async (url, options) => {
    const { pathname, origin, searchParams } = new URL(url)
    state.reads.push(pathname)
    assert.equal(origin, 'https://cloud.lambda.com')
    assert.equal(options.headers.Authorization, 'Bearer local-only')
    assert.equal(options.redirect, 'error')
    if (state.error) return Response.json({ error: { message: 'sensitive' } }, { status: state.error })
    if (options.method === 'POST') {
      state.writes.push([pathname, JSON.parse(options.body)])
      if (state.fail) throw Error('sensitive')
      if (pathname === '/api/v1/instance-operations/launch') {
        state.listed.status = 'booting'
        return Response.json({ data: { instance_ids: [item.id] } })
      }
      if (pathname === '/api/v1/instance-operations/terminate') {
        state.listed.status = 'terminating'
        return Response.json({ data: { terminated_instances: [state.listed] } })
      }
    }
    assert.equal(options.method, 'GET')
    if (pathname === '/api/v1/instances') {
      if (searchParams.has('page_token')) {
        assert.equal(searchParams.get('page_token'), '+next=')
        return Response.json({ data: [], page_token: null })
      }
      return Response.json({ data: [state.listed], page_token: '+next=' })
    }
    const data = {
      '/api/v1/ssh-keys': [access],
      '/api/v1/filesystems': state.storage,
      '/api/v1/instances/abc123': state.listed,
      '/api/v1/instance-types': {
        [machine.name]: {
          instance_type: { ...machine, price_cents_per_hour: state.price },
          regions_with_capacity_available: state.capacity,
        },
      },
    }[pathname]
    assert.ok(data, pathname)
    return Response.json({ data })
  }
  const env = { LAMBDA_API_KEY: 'local-only', LAMBDA_MCP_ALLOW_WRITE: writable ? '1' : '0' }
  const lambda = { queue: new PQueue({ concurrency: 1 }), now: () => state.times, transport }
  return { call: lambdaCloud(env, lambda).call, state, env, lambda }
}

export { region, machine, access, volume, workspace_id, review, item }
