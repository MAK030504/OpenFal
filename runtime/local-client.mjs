import { createFalClient } from '@fal-ai/client'

// Keep the local pairing secret out of SDK credentials and off external requests.
export function localClient(token = process.env.STUDIO_TOKEN, port = 8789) {
  if (!token) throw Error('Set STUDIO_TOKEN to the local pairing token.')
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid runner port.')
  return createFalClient({
    credentials: 'local-only',
    fetch: async (url, init) => {
      const remote = new URL(url)
      const streaming = remote.origin === 'https://fal.run' && remote.pathname.endsWith('/stream')
      if ((!streaming && remote.origin !== 'https://queue.fal.run') || !remote.pathname.startsWith('/local/'))
        throw Error('Use a local/<deployment> queue endpoint.')
      const headers = new Headers(init?.headers)
      headers.set('authorization', 'Bearer ' + token)
      return fetch('http://127.0.0.1:' + port + remote.pathname + remote.search, {
        ...init,
        headers,
        redirect: 'error',
      })
    },
  })
}
