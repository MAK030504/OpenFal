import { createFalClient } from '@fal-ai/client'

// The official client handles queue polling, response parsing and cancellation.
// Its transport can only reach this runner's scoped queue, including on retries.
export async function sdkClient({
  token = process.env.OPENFAL_SDK_TOKEN,
  port = Number(process.env.OPENFAL_SDK_PORT || 8789),
  fetch: send = fetch,
} = {}) {
  if (!token) throw Error('Set OPENFAL_SDK_TOKEN from MCP server in the dashboard.')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid SDK port.')
  const base = 'http://127.0.0.1:' + port + '/sdk/jobs'
  async function request(path, method = 'GET', body, signal) {
    const res = await send(base + path, {
      method, redirect: 'error', signal: signal || AbortSignal.timeout(180000),
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
    }).catch(() => { throw Error('Connection lost. Inspect existing requests before trying again.') })
    if (!res.ok) throw Error((await res.json()).error || 'Runner HTTP ' + res.status)
    return res
  }
  const info = async () => (await request('')).json()
  const { endpoint, local } = await info()
  function client(confirmed) {
    // queue.submit overrides maxRetries. Each explicit submit gets a fresh
    // transport so an interrupted response cannot trigger a second POST.
    let sent = false
    return createFalClient({
      credentials: 'scoped', retry: { maxRetries: 0 },
      fetch(url, init) {
        const target = new URL(url)
        if (target.origin !== 'https://queue.fal.run') throw Error('Only scoped queue operations are supported.')
        if (init.method === 'POST' && target.pathname === '/' + endpoint) {
          if (!local && confirmed !== true) throw Error('Confirm provider charges first.')
          if (sent) throw Error('The runner may have accepted this job. Inspect existing requests before trying again.')
          sent = true
          return request('', 'POST', { endpoint, input: JSON.parse(init.body), confirmed }, init.signal)
        }
        const match = /\/requests(\/[a-z0-9_-]{1,128}(?:\/(?:status|cancel))?)$/i.exec(target.pathname)
        if (!match || !['GET', 'PUT'].includes(init.method)) throw Error('Unknown SDK operation.')
        return request(match[1], init.method, undefined, init.signal)
      },
    })
  }
  const queue = client(false).queue
  return {
    endpoint, info,
    submit: (input, { confirmed = false } = {}) => client(confirmed).queue.submit(endpoint, { input }),
    status: requestId => queue.status(endpoint, { requestId, logs: true }),
    result: async requestId => (await queue.result(endpoint, { requestId })).data,
    cancel: requestId => queue.cancel(endpoint, { requestId }),
    wait: async (requestId, onQueueUpdate) => {
      await queue.subscribeToStatus(endpoint, { requestId, onQueueUpdate })
      return (await queue.result(endpoint, { requestId })).data
    },
  }
}
