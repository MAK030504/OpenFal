import { plan, kinds } from './graph.js'

// An upstream identity changes whenever a node is re-run. Layout edits do not invalidate a result.
export function schedule(graph, cache, changedOnly = false) {
  const dirty = new Set()
  return plan(graph).map(({ node, source }) => {
    const key = JSON.stringify([node.type, node.seed, node.model, node.prompt, source])
    const reuse =
      changedOnly &&
      !dirty.has(source) &&
      cache.get(node.id)?.key === key &&
      !['asset', 'deployment'].includes(node.type)
    if (!reuse) dirty.add(node.id)
    return { node, source, key, reuse }
  })
}
export async function execute(steps, cache, modules, { report = () => {}, stopped = () => false } = {}) {
  const keep = new Set(steps.filter((s) => s.reuse).map((s) => s.node.id))
  for (const id of cache.keys()) if (!keep.has(id)) cache.delete(id)
  const unavailable = new Set()
  const results = [],
    errors = []
  for (const { node, source, reuse, key } of steps) {
    if (stopped()) break
    if (unavailable.has(source)) {
      unavailable.add(node.id)
      cache.delete(node.id)
      report(node, 'Skipped')
      continue
    }
    const module = modules[node.type]
    if (!module || module.contract !== 1 || typeof module.run !== 'function' || !module.version)
      throw Error('Missing workflow implementation for ' + node.type)
    try {
      if (!reuse) {
        cache.delete(node.id)
        report(node, 'Running')
        const output = await module.run({
          node,
          input: cache.get(source)?.value,
          stopped,
          progress: (msg) => report(node, msg),
        })
        if (
          kinds[node.type].out === 'text' &&
          (typeof output !== 'string' || !output.trim() || output.length > 2000)
        )
          throw Error('Use a prompt of 1–2,000 characters.')
        if (kinds[node.type].out === 'image' && !/^data:image\/(png|jpeg|webp);base64,/.test(output))
          throw Error('Expected PNG, JPEG or WebP data.')
        cache.set(node.id, { key, value: output })
      }
      report(node, reuse ? 'Reused' : 'Done')
      if (node.type === 'output') results.push({ node, image: cache.get(node.id).value })
    } catch (error) {
      unavailable.add(node.id)
      errors.push({ node, error: error.message })
      report(node, error.message)
    }
  }
  return { results, errors }
}
