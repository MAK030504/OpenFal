// Final integration check. Run after installing runtime/sdk/requirements.txt in a virtual environment.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { runner } from '../server.mjs'
import { sdkClient } from './client.mjs'

const execute = promisify(execFile)
for (const hosted of [false, true]) {
  test('authenticated JS, Python, CLI and stdio MCP on ' + (hosted ? 'provider transport' : 'local queue'),
    { timeout: 45000 }, async t => {
      const endpoint = hosted ? 'provider/image/edit' : 'local/test'
      const requests = new Set()
      const provider = async ({ action, endpoint: target, requestId, confirmed, input }) => {
        assert.equal(target, endpoint)
        if (action === 'submit') {
          assert.equal(confirmed, true)
          assert.equal(input.prompt, 'Sky')
          const request_id = 'req-' + requests.size
          requests.add(request_id)
          return { request_id }
        }
        assert.ok(requests.has(requestId))
        if (action === 'status') return { status: 'COMPLETED' }
        if (action === 'result') return { data: { request: requestId } }
        assert.fail('Unexpected provider operation.')
      }
      const server = runner('owner', { env: {}, configured: () => ['fal'], inference: provider })
      server.listen(0, '127.0.0.1')
      await once(server, 'listening')
      t.after(() => { server.close(); server.closeAllConnections() })
      const port = server.address().port
      const post = async (path, body, token = 'owner') => fetch('http://127.0.0.1:' + port + path, {
        method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
      if (!hosted) {
        const deployed = await post('/control', { action: 'deploy', name: 'test', config: { engine: 'landscape' } })
        assert.equal(deployed.status, 200)
      }
      const { secret, id } = await (await post('/sdk/grants', {
        action: 'issue', endpoint, confirmed: hosted, cancel: true, limit: 4,
      })).json()
      assert.ok(secret)
      for (const path of ['/sdk/grants', '/platform', '/control', '/local/test', '/inference'])
        assert.equal((await post(path, { action: 'summary' }, secret)).status, 401)
      const env = { OPENFAL_SDK_TOKEN: secret, OPENFAL_SDK_PORT: String(port) }
      const python = async (...args) => {
        const { stdout } = await execute(process.env.OPENFAL_SDK_PYTHON || 'python3', args,
          { env: { PATH: process.env.PATH, ...env }, maxBuffer: 3 * 1024 * 1024 })
        return JSON.parse(stdout)
      }
      const cli = (...args) => python('runtime/sdk/openfal.py', ...args)
      const check = (data, requestId) => {
        if (hosted) assert.equal(data.request, requestId)
        else assert.match(data.images[0].url, /^data:image\/png;base64,iVBOR/)
      }
      const client = await sdkClient({ token: secret, port })
      const first = await client.submit({ prompt: 'Sky' }, { confirmed: hosted })
      check(await client.wait(first.request_id), first.request_id)
      const p = await python('-c', [
        'import json',
        'from runtime.sdk.openfal import Client',
        'with Client() as client:',
        '    job = client.submit({"prompt":"Sky"}, confirmed=' + (hosted ? 'True' : 'False') + ')',
        '    print(json.dumps([job.request_id, job.get()]))',
      ].join('\n'))
      check(p[1], p[0])
      const job = await cli('submit', '--input', '{"prompt":"Sky"}', ...(hosted ? ['--confirm-hosted'] : []))
      check(await cli('result', job.request_id), job.request_id)
      assert.equal((await cli('status', job.request_id)).status, 'Completed')
      const mcp = new Client({ name: 'sdk-integration', version: '1.0.0' })
      t.after(() => mcp.close())
      await mcp.connect(new StdioClientTransport({
        command: process.execPath, args: [fileURLToPath(new URL('../mcp.mjs', import.meta.url))], env,
      }))
      const call = async (name, args) => {
        const result = await mcp.callTool({ name, arguments: args })
        assert.ok(!result.isError)
        return result.content[0]
      }
      assert.equal(JSON.parse((await call('endpoints', {})).text).endpoint, endpoint)
      const last = JSON.parse((await call('submit', { input: { prompt: 'Sky' }, confirmed: hosted })).text)
      await client.wait(last.request_id)
      const output = await call('result', { id: last.request_id })
      if (hosted) check(JSON.parse(output.text), last.request_id)
      else assert.equal(output.type, 'image')
      assert.equal((await client.info()).used, 4)
      await post('/sdk/grants', { action: 'revoke', id })
      await assert.rejects(client.info(), /OPENFAL_SDK_TOKEN/)
    })
}
