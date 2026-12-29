import createClient from 'openapi-fetch'
import { z } from 'zod'

const invocation = z.object({
  endpoint: z.string().regex(/^workflows\/[a-z0-9_-]{1,128}\/[a-z0-9_-]{1,128}$/i),
  input: z.record(z.string(), z.unknown()),
  confirm: z.literal(true),
}).strict()

// Forward a single paid POST. A broken stream may have an accepted request
// behind it, so reconnecting by replaying the request is never safe.
export function workflowStream({ key, transport = fetch } = {}) {
  const client = createClient({ baseUrl: 'https://fal.run', fetch: transport, redirect: 'error' })
  return async (body, signal) => {
    if (!key) throw Error('Connect a fal key on your computer and restart the local app.')
    const parsed = invocation.safeParse(body)
    if (!parsed.success) throw Error('Choose a hosted workflow and confirm this paid run.')
    const { endpoint, input } = parsed.data
    const timeout = AbortSignal.timeout(3600000)
    const { response } = await client.POST('/' + endpoint + '/stream', {
      headers: { Authorization: 'Key ' + key, Accept: 'text/event-stream' },
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
      body: input,
      parseAs: 'stream',
    }).catch(() => { throw Error('Lost connection. Check the provider’s request history before trying again.') })
    if (!response.ok || !/^text\/event-stream(?:;|$)/i.test(response.headers.get('content-type') || '')) {
      await response.body?.cancel().catch(() => {})
      const hint = [401, 403].includes(response.status) ? 'Check your key and workflow permissions.'
        : response.status === 422 ? 'Check the required workflow input fields.'
          : 'Check the workflow address and request history before retrying.'
      throw Error('Workflow stream failed (HTTP ' + response.status + '). ' + hint)
    }
    return new Response(response.body, { headers: { 'Content-Type': 'text/event-stream' } })
  }
}
