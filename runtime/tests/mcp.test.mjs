import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

test('a real MCP client can browse the catalog offline and cannot use the local queue without pairing', async () => {
  const client = new Client({ name: 'catalog-test', version: '1.0.0' })
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [fileURLToPath(new URL('../mcp.mjs', import.meta.url))],
    env: { STUDIO_TOKEN: '' },
  })
  try {
    await client.connect(transport)
    const tools = (await client.listTools()).tools
    assert.deepEqual(tools.map((t) => t.name).sort(), ['endpoints', 'result', 'search_models', 'submit'])
    const search = (args) => client.callTool({ name: 'search_models', arguments: args })
    const result = await search({ query: 'fal-ai/flux/schnell', category: 'text-to-image', limit: 1 })
    const { matches } = JSON.parse(result.content[0].text)
    assert.equal(matches.length, 1)
    assert.equal(matches[0].playground, '#detail/fal-ai%2Fflux%2Fschnell')
    assert.equal(matches[0].schema, 'openfal://schemas/fal-ai/flux/schnell')
    const { resources } = await client.listResources()
    assert.ok(resources.some(r => r.uri === matches[0].schema))
    const { contents } = await client.readResource({ uri: matches[0].schema })
    const saved = JSON.parse(contents[0].text)
    assert.equal(saved.id, matches[0].id)
    assert.ok(saved.input.required.includes('prompt'))
    assert.ok(saved.output.properties.images)
    assert.equal((await search({ limit: 30 })).isError, true)
    assert.equal((await client.callTool({ name: 'endpoints', arguments: {} })).isError, true)
  } finally {
    await client.close()
  }
})
