import { test } from 'node:test'
import assert from 'node:assert/strict'
import { localConfig, exampleCall } from '../web/src/connectors/config.js'

test('local settings only carry a single valid absolute path, including spaces and accents', () => {
  for (const path of ['/Users/Maëlle/OpenFal/runtime/mcp.mjs', 'D:\\My Work\\OpenFal\\runtime\\mcp.mjs']) {
    assert.deepEqual(JSON.parse(localConfig(path)), {
      mcpServers: { openfal: { command: 'node', args: [path] } },
    })
  }
  for (const path of ['', '--help', 'runtime/mcp.mjs', '../runtime/mcp.mjs', '/runtime/other.mjs',
    '/one/../runtime/mcp.mjs', '//host/runtime/mcp.mjs', '/bad\n/runtime/mcp.mjs',
    'https://example.org/runtime/mcp.mjs', 'C:/runtime/mcp.mjs --help']) {
    assert.equal(localConfig(path), '', path)
  }
})

test('example requests reject incomplete inputs and match the queue limits', () => {
  const fields = { endpoint: 'test-one', prompt: 'Snow at dawn', seed: '27' }
  assert.deepEqual(JSON.parse(exampleCall('submit', fields)), {
    name: 'submit', arguments: { name: fields.endpoint, prompt: fields.prompt, seed: 27 },
  })
  for (const change of [{ seed: '1.25' }, { seed: '-1' }, { seed: '2147483648' }, { endpoint: 'invalid name' }, { prompt: ' ' }])
    assert.equal(exampleCall('submit', { ...fields, ...change }), '')
  assert.ok(!('seed' in JSON.parse(exampleCall('submit', { ...fields, seed: '' })).arguments))
  assert.deepEqual(JSON.parse(exampleCall('endpoints', fields)), { name: 'endpoints', arguments: {} })
  assert.equal(exampleCall('result', { id: 'missing' }), '')
  const id = 'ed253cd6-50c9-4726-b82a-fbd727ce5a95'
  assert.deepEqual(JSON.parse(exampleCall('result', { id })), { name: 'result', arguments: { id } })
  assert.equal(exampleCall('unknown', {}), '')
  assert.deepEqual(JSON.parse(exampleCall('search_models', { query: 'illustration' })).arguments,
    { query: 'illustration', category: 'text-to-image', limit: 3 })
})
