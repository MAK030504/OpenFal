import { registerScoped } from './sdk/tools.mjs'
import { registerDiscovery } from './control/discovery.mjs'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const server = new McpServer({ name: 'openfal-local', version: '1.0.0' })
registerDiscovery(server)
if (process.env.OPENFAL_SDK_TOKEN) registerScoped(server)
else registerLocal()

function registerLocal() {
  async function control(body) {
    const token = process.env.STUDIO_TOKEN
    if (!token) throw Error('Set STUDIO_TOKEN in the MCP host environment.')
    const response = await fetch('http://127.0.0.1:8789/control', {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const result = await response.json()
    if (!response.ok) throw Error(result.error)
    return result
  }
  const text = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] })
  server.registerTool(
    'endpoints',
    {
      description: 'List local deployed image endpoints',
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => text((await control({ action: 'summary' })).apps),
  )
  server.registerTool(
    'submit',
    {
      description: 'Enqueue a local CPU or ComfyUI image, using the endpoint’s active revision.',
      inputSchema: { name: z.string(), prompt: z.string().min(1).max(1500), seed: z.number().int().optional() },
    },
    async ({ name, ...input }) => text(await control({ action: 'submit', name, input })),
  )
  server.registerTool(
    'result',
    {
      description: 'Read a local job status and image',
      inputSchema: { id: z.uuid() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const { image, ...job } = await control({ action: 'result', id })
      const result = text(job)
      if (image)
        result.content.push({
          type: 'image',
          mimeType: image.substring(5, image.indexOf(';')),
          data: image.split(',')[1],
        })
      return result
    },
  )
}
await server.connect(new StdioServerTransport())
