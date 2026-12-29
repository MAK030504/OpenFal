// Local requests use only loopback. Hosted Agent requests opt into a separate SDK module.
export default {
  id: 'agent',
  contract: 'local-chat/1',
  version: '1.0.0',
  async run(input, env = process.env) {
    if (input.hosted === true) {
      if (!env.FAL_KEY) throw Error('Set up a provider key with Agent permission on this computer.')
      const { createFalClient } = await import('@openfal/agent-sdk')
      const { hostedAgent } = await import('./hosted-agent.mjs')
      const client = createFalClient({ credentials: env.FAL_KEY, retry: { maxRetries: 0 } })
      return hostedAgent(input, client)
    }
    const { model, messages } = input
    const call = async (path, data) => {
      const response = await fetch('http://127.0.0.1:11434/api/' + path, {
        method: data ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(data ? 180000 : 5000),
        headers: { 'Content-Type': 'application/json' },
        body: data && JSON.stringify(data),
      }).catch(() => {
        throw Error('Start Ollama on the runner machine and install a chat model.')
      })
      if (!response.ok) throw Error('Ollama could not process this request.')
      return response.json()
    }
    const models = (await call('tags')).models
      .map((m) => m.name)
      .filter((name) => !name.endsWith('-cloud') && !name.endsWith(':cloud'))
    if (!model) return { models }
    if (
      !models.includes(model) ||
      !Array.isArray(messages) ||
      messages.length > 16 ||
      messages.some(
        (m) =>
          !['user', 'assistant'].includes(m.role) ||
          typeof m.content !== 'string' ||
          m.content.length > 6000,
      )
    )
      throw Error('Choose an installed model and shorten the conversation.')
    const data = await call('chat', {
      model,
      stream: false,
      messages: [
        {
          role: 'system',
          content:
            'Write a concise production-ready image prompt. Respond with the prompt alone. Do not claim to have run tools.',
        },
        ...messages,
      ],
    })
    return { text: data.message.content.slice(0, 6000) }
  },
}
