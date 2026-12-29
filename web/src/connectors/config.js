// Pass a single script argument to Node. Credentials are provided separately by the MCP host.
export function localConfig(path) {
  if (typeof path !== 'string' || /[\x00-\x1f\x7f]/.test(path)) return ''
  const windows = /^[A-Za-z]:[\\/]/.test(path)
  const normalized = windows ? path.slice(2).replaceAll('\\', '/') : path
  if (!normalized.startsWith('/') || !normalized.endsWith('/runtime/mcp.mjs')) return ''
  if (normalized.slice(1).split('/').some((segment) => !segment || segment === '.' || segment === '..'))
    return ''
  return JSON.stringify({ mcpServers: { openfal: { command: 'node', args: [path] } } }, null, 2)
}

// Match the four tools in runtime/mcp.mjs, including the queue's stricter name and seed limits.
export function exampleCall(name, fields) {
  const args = {}
  if (name === 'search_models') {
    args.query = fields.query.trim()
    args.category = 'text-to-image'
    args.limit = 3
    if (args.query.length > 180) return ''
  } else if (name === 'submit') {
    args.name = fields.endpoint.trim()
    args.prompt = fields.prompt.trim()
    if (!/^[a-z][a-z0-9-]{0,47}$/.test(args.name) || !args.prompt || args.prompt.length > 1500) return ''
    if (fields.seed !== '') {
      if (!/^\d+$/.test(fields.seed)) return ''
      args.seed = Number(fields.seed)
      if (!Number.isInteger(args.seed) || args.seed < 0 || args.seed > 2147483647) return ''
    }
  } else if (name === 'result') {
    args.id = fields.id.trim()
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(args.id)) return ''
  } else if (name !== 'endpoints') {
    return ''
  }
  return JSON.stringify({ name, arguments: args }, null, 2)
}
