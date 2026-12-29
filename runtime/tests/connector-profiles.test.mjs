import { test } from 'node:test'
import assert from 'node:assert/strict'
import { editorProfile, cliExamples } from '../../web/src/connectors/profiles.js'
import { registerDiscovery } from '../control/discovery.mjs'

test('only the account inspector prompts privately for a key', () => {
  assert.deepEqual(editorProfile('generation'), {
    servers: { fal: { type: 'http', url: 'https://mcp.fal.ai/mcp-relay' } },
  })
  assert.deepEqual(editorProfile('docs'), {
    servers: { 'fal-docs': { type: 'http', url: 'https://fal.ai/docs/mcp' } },
  })
  const { servers, inputs } = editorProfile('platform')
  const endpoint = servers['fal-platform']
  assert.equal(endpoint.url, 'https://api.fal.ai/v1/mcp/platform')
  assert.equal(endpoint.headers.Authorization, 'Key ${input:fal-key}')
  assert.equal(inputs[0].id, 'fal-key')
  assert.equal(inputs[0].password, true)
  assert.throws(() => editorProfile('__proto__'))
})

test('terminal commands target the model without embedding shell input or creating a job', () => {
  const id = 'fal-ai/wan/v2.2-5b/image-to-video'
  const cli = cliExamples(id)
  assert.ok(Object.values(cli).every(v => v.includes(id)))
  assert.equal(cli.flags, 'genmedia run ' + id + ' --help')
  assert.equal(cli.check, 'genmedia status ' + id + ' "$REQUEST_ID" --logs')
  assert.match(cli.download, /--download/)
  assert.match(cli.cancel, /--cancel/)
  for (const invalid of ['bad/id; echo test', '--flag/id', '../bad', 'bad/id\ncommand']) {
    assert.throws(() => cliExamples(invalid))
  }
})

test('local lookup returns offline schemas as readable MCP resources without any network calls', async () => {
  let lookup
  const resources = new Map()
  registerDiscovery({
    registerResource(name, uri, meta, read) {
      assert.equal(meta.mimeType, 'application/json')
      resources.set(uri, read)
    },
    registerTool(name, meta, run) {
      assert.equal(name, 'search_models')
      assert.equal(meta.annotations.openWorldHint, false)
      lookup = run
    },
  })
  assert.ok(resources.size >= 3)
  for (const [uri, read] of resources) {
    const { contents } = await read()
    const { id, input, output } = JSON.parse(contents[0].text)
    assert.ok(input.properties)
    assert.ok(output.properties)
    const { content } = await lookup({ query: id, limit: 1 })
    assert.equal(JSON.parse(content[0].text).matches[0].schema, uri)
  }
})
