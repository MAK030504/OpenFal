// These three HTTP services use different authorization mechanisms.
// Never embed browser credentials or the runner token in a profile.
export const relay = 'https://mcp.fal.ai/mcp-relay'
export const profiles = {
  generation: {
    label: 'Generate media',
    name: 'fal',
    url: relay,
    guide: 'https://fal.ai/docs/documentation/setting-up/mcp',
    access: 'Sign in through your client. Uploads leave this device and generation can spend credits.',
    query: 'Show the required inputs and current price for this model. Do not start a job.',
  },
  platform: {
    label: 'Inspect an account',
    name: 'fal-platform',
    url: 'https://api.fal.ai/v1/mcp/platform',
    guide: 'https://fal.ai/docs/documentation/setting-up/platform-mcp',
    access: 'Use a read-only fal key in your client. This connection can inspect authorized apps, logs and spend.',
    query: 'List the apps I can inspect and show their queue sizes.',
  },
  docs: {
    label: 'Search documentation',
    name: 'fal-docs',
    url: 'https://fal.ai/docs/mcp',
    guide: 'https://fal.ai/docs/documentation/setting-up/mcp#documentation-only-mcp',
    access: 'Search public guides without account access or paid calls.',
    query: 'Find instructions for retrieving an existing queue request.',
  },
}

// VS Code editor-managed mcp.json. The editor prompts privately on first use.
export function editorProfile(scope) {
  if (!Object.hasOwn(profiles, scope)) throw Error('Choose a connection.')
  const { name, url } = profiles[scope]
  const server = { type: 'http', url }
  const config = { servers: { [name]: server } }
  if (scope === 'platform') {
    config.inputs = [{ type: 'promptString', id: 'fal-key', description: 'Read-only fal API key', password: true }]
    server.headers = { Authorization: 'Key ${input:fal-key}' }
  }
  return config
}

// Only validated endpoint names are allowed in terminal instructions.
export function cliExamples(id) {
  if (!/^[a-z0-9_][a-z0-9_-]*(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(id)) throw Error('Invalid model ID.')
  return {
    inspect: 'genmedia schema ' + id + '\ngenmedia pricing ' + id,
    flags: 'genmedia run ' + id + ' --help',
    check: 'genmedia status ' + id + ' "$REQUEST_ID" --logs',
    download: 'genmedia status ' + id + ' "$REQUEST_ID" --download ./out/',
    cancel: 'genmedia status ' + id + ' "$REQUEST_ID" --cancel',
  }
}
