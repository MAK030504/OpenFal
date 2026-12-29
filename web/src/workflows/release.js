import { kinds, plan, readGraph } from './graph.js'

const shape = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
})
export function workflowContract(source, registry) {
  const graph = readGraph(source)
  const steps = plan(graph)
  const pins = {},
    inputs = {},
    outputs = {},
    approvals = []
  for (const { node } of steps) {
    const { type, id, model } = node
    const kind = kinds[type]
    const adapter = registry[type]
    if (
      adapter?.contract !== 1 ||
      typeof adapter.run !== 'function' ||
      !/^\d+\.\d+\.\d+$/.test(adapter.version)
    )
      throw Error('Use the browser editor for ' + kind.title + '. It is unavailable on this runner.')
    if (adapter.accepts && !adapter.accepts(node))
      throw Error('Choose a supported setting for ' + kind.title + '.')
    pins[type] = { contract: adapter.contract, version: adapter.version }
    if (type === 'prompt') {
      const name = 'prompt_' + id
      inputs[name] = { type: 'string', minLength: 1, maxLength: 2000, default: node.prompt }
    }
    if (!kind.out) outputs['output_' + id] = { type: 'string', description: kind.in + ' data URL' }
    if (
      (['asset', 'deployment', 'comfyui', 'localEdit', 'fal'].includes(type) || kind.provider === 'fal') &&
      !model
    )
      throw Error('Choose a model or file for ' + kind.title + ' before publishing.')
    if (kind.paid)
      approvals.push({
        step: id,
        provider: kind.provider || type,
        endpoint: kind.provider === 'fal' || type === 'fal' ? model : type,
      })
  }
  return { version: 1, graph, pins, input: shape(inputs), output: shape(outputs), approvals }
}
export function bindRelease(release, registry, values) {
  const current = workflowContract(release.graph, registry)
  if (release.version !== current.version || JSON.stringify(release.pins) !== JSON.stringify(current.pins))
    throw Error(
      'This version needs different modules. Open it in the editor to review and publish a new version.',
    )
  if (
    !values ||
    typeof values !== 'object' ||
    Array.isArray(values) ||
    Object.keys(values).some((k) => !Object.hasOwn(current.input.properties, k))
  )
    throw Error('Only the listed input fields are allowed.')
  for (const n of current.graph.nodes)
    if (n.type === 'prompt') {
      const value = values['prompt_' + n.id]
      if (typeof value !== 'string' || !value.trim() || value.length > 2000)
        throw Error('Enter 1–2,000 characters for each prompt.')
      n.prompt = value.trim()
    }
  return current.graph
}
export function releaseDefaults(contract) {
  return Object.fromEntries(
    Object.entries(contract.input.properties).map(([name, field]) => [name, field.default]),
  )
}
