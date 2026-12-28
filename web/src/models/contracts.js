// The contract major belongs to the slot. Each implementation has its own version.
const slots = {
  catalog: ['page', 'variants'],
  schema: ['load'],
  operations: ['ready', 'connect', 'submit', 'status', 'result', 'cancel'],
  reference: ['describe', 'snippet'],
}

export function modelModules(modules) {
  for (const [slot, methods] of Object.entries(slots)) {
    const impl = modules[slot]
    if (impl?.contract !== 1 || !/^\d+\.\d+\.\d+$/.test(impl.version))
      throw Error('Expected ' + slot + ' contract v1 and a module version')
    for (const method of methods)
      if (typeof impl[method] !== 'function') throw Error('Missing ' + slot + '.' + method)
  }
  return Object.freeze({ ...modules })
}
