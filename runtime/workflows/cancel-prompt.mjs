import { comfyOrigin as base, request, json } from '../transport.mjs'

async function postCommand(path, data) {
  const reply = await fetch(base + path, {
    ...json(data),
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  if (!reply.ok) throw Error('Open the local queue and stop this job there.')
}

// Only pass a prompt ID returned to this runner by its own local submission.
// Older servers ignore the ID and would stop the wrong job.
export async function cancelPrompt(key, call = request, post = postCommand) {
  if (typeof key !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(key)) throw Error('Unknown local job.')
  await post('/queue', { delete: [key] })
  const queue = await call(base + '/queue')
  if (!Array.isArray(queue.queue_running) || queue.queue_pending?.some((entry) => entry[1] === key))
    throw Error('Could not confirm the stop. Check the local queue and try again.')
  if (queue.queue_running.some((entry) => entry[1] === key)) {
    const stats = await call(base + '/system_stats')
    const [major, minor] = String(stats.system?.comfyui_version).split('.').map(Number)
    if (!(major >= 1 || (major === 0 && minor >= 42)))
      throw Error('This version cannot safely stop one running job. Stop it in the ComfyUI queue.')
    await post('/interrupt', { prompt_id: key })
  }
}
