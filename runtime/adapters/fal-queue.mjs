// The SDK overrides retry.maxRetries on run and queue.submit. Use a separate
// transport per invocation so an ambiguous POST can never be sent twice.
const uncertain = 'Request may have reached fal. Check provider history and billing before trying again.'
const failures = {
  400: 'Review the endpoint and input.',
  401: 'Check the key on the paired computer.',
  403: 'Check model access and permissions.',
  404: 'Model or request not found.',
  413: 'Choose a smaller input.',
  422: 'Review the model input fields.',
  429: 'Wait for capacity before trying again.',
  499: 'Request cancelled.',
}
function problem(status, paid, headers) {
  const info = failures[status] || (paid ? uncertain : 'Retry the check with the same request ID.')
  const retry = headers?.get('x-fal-needs-retry') === '1' ? ' Provider reported a temporary failure.' : ''
  return Object.assign(Error('fal' + (status ? ' HTTP ' + status : '') + ' · ' + info + retry), { status })
}
function transport(send, receipt) {
  let submitted = false
  return async (url, init) => {
    const target = new URL(url)
    const inference = ['https://fal.run', 'https://queue.fal.run'].includes(target.origin)
    const storage = target.origin === 'https://rest.fal.ai'
    const upload = init.method === 'PUT' && !new Headers(init.headers).has('authorization')
    if (target.protocol !== 'https:' || target.username || target.password || (!inference && !storage && !upload))
      throw Error('Unexpected provider address.')
    const paid = inference && init.method === 'POST'
    if (paid && submitted) throw problem(null, true)
    if (paid) submitted = true
    const timeout = AbortSignal.timeout(paid ? 180000 : 60000)
    let response
    try {
      response = await send(url, {
        ...init,
        redirect: 'error',
        signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
      })
    } catch {
      throw problem(null, paid)
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {})
      throw problem(response.status, paid, response.headers)
    }
    if (receipt && inference) {
      receipt.httpStatus = response.status
      const units = response.headers.get('x-fal-billable-units')
      if (units && /^\d+(\.\d+)?$/.test(units)) receipt.billableUnits = Number(units)
    }
    return response
  }
}

export async function createQueue(credentials, send = fetch) {
  const { createFalClient } = await import('@fal-ai/client')
  const client = (receipt) => createFalClient({ credentials, fetch: transport(send, receipt), retry: { maxRetries: 0 } })
  async function invoke(action, args) {
    const receipt = {}
    const sdk = client(receipt)
    try {
      const result = await (action === 'run' ? sdk.run(...args) : sdk.queue[action](...args))
      if (action === 'cancel') return receipt
      if (action === 'submit' && !/^[a-z0-9_-]{1,128}$/i.test(result?.request_id ?? ''))
        throw Error(uncertain)
      if (action === 'status' && result?.request_id !== args[1].requestId)
        throw Error('Request ID mismatch. Check your saved request.')
      if (action === 'status' && result.error)
        throw problem(result.error_type === 'client_cancelled' ? 499 : 422, false)
      return { ...result, ...receipt }
    } catch (e) {
      // Do not forward raw response bodies, URLs or SDK diagnostics to the browser.
      if (Object.hasOwn(e, 'status')) throw e
      throw problem(null, action === 'run' || action === 'submit')
    }
  }
  return {
    ...client().queue,
    submit: (...args) => invoke('submit', args),
    run: (...args) => invoke('run', args),
    status: (...args) => invoke('status', args),
    cancel: (...args) => invoke('cancel', args),
    result: (...args) => invoke('result', args),
  }
}

export default {
  id: 'fal-queue', contract: 'queue/1', version: '1.1.0', createQueue,
}
