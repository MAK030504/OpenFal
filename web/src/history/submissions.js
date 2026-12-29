// Store a digest for duplicate detection. Files, signed URLs and private model
// parameters must not be copied into the browser's request log.
export async function submissionKey(provider, endpoint, input) {
  const body = JSON.stringify([provider, endpoint, input], (_, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]))
      : value,
  )
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body))
  return Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
}

export const unresolved = (row) =>
  !!row.submission && !row.external && ['running', 'unconfirmed'].includes(row.state)

export function admit(row, previous) {
  const matching = previous.filter((r) => row.submission && row.submission === r.submission)
  if (matching.some(unresolved))
    throw Error('An identical run may already have been accepted. Open Requests to check it before paying again.')
  row.attempt = 1 + matching.reduce((max, r) => Math.max(max, r.attempt || 1), 0)
}

export function safeLog({ submission, ...row }) {
  // A shared log is an allowlist. Even an error or a URL may include a private
  // prompt, an access token or a link to the user's file.
  const { id, at, ended, state, provider, endpoint, attempt, events, estimate, billable, external } = row
  return {
    id, at, ended, state, provider, endpoint, attempt, estimate, billable, external,
    events: events?.map(({ at, state }) => ({ at, state })),
  }
}

export function recoveryState(row, external) {
  if (!unresolved(row)) throw Error('This request has already changed. Reopen its details.')
  if (row.state === 'running' && Date.now() - row.at < 120000)
    throw Error('Still waiting for a reply. Check again in two minutes.')
  return external === null ? 'accepted' : external ? 'queued' : 'not submitted'
}
