import { z } from 'zod'
import { sdkClient } from './client.mjs'

const text = data => ({ content: [{ type: 'text', text: JSON.stringify(data) }] })
const request = { id: z.string().regex(/^[a-z0-9_-]{1,128}$/i) }

export function registerScoped(server, connect = sdkClient) {
  server.registerTool('endpoints', {
    description: 'Show the authorized endpoint, job IDs, limit and cancellation permission.',
    inputSchema: {}, annotations: { readOnlyHint: true },
  }, async () => text(await (await connect()).info()))
  server.registerTool('submit', {
    description: 'Queue an input on the authorized endpoint. Hosted jobs can incur charges. Obtain confirmation first.',
    inputSchema: { input: z.record(z.string(), z.unknown()), confirmed: z.boolean().optional() },
    annotations: { readOnlyHint: false, idempotentHint: false, openWorldHint: true },
  }, async ({ input, confirmed }) => {
    const job = await (await connect()).submit(input, { confirmed })
    return text({ request_id: job.request_id, status: job.status })
  })
  server.registerTool('status', {
    description: 'Check an authorized job without submitting again.',
    inputSchema: request, annotations: { readOnlyHint: true },
  }, async ({ id }) => text(await (await connect()).status(id)))
  server.registerTool('result', {
    description: 'Retrieve the output of a completed job.',
    inputSchema: request, annotations: { readOnlyHint: true },
  }, async ({ id }) => {
    const result = await (await connect()).result(id)
    const url = result?.images?.[0]?.url
    if (typeof url !== 'string' || !/^data:image\/(png|jpeg|webp);base64,/.test(url)) return text(result)
    return { content: [{ type: 'image', mimeType: url.slice(5, url.indexOf(';')), data: url.split(',')[1] }] }
  })
  server.registerTool('cancel', {
    description: 'Request cancellation if the token grants it. Hosted charges may still apply.',
    inputSchema: request, annotations: { destructiveHint: true, readOnlyHint: false },
  }, async ({ id }) => {
    await (await connect()).cancel(id)
    return text({ request_id: id, cancellation_requested: true })
  })
}
