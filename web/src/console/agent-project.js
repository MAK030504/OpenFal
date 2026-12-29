export function newChat(name = 'New chat', turns = []) {
  return { id: crypto.randomUUID(), name, turns, draft: '', engine: 'browser', strength: 0.65, ratio: '3:2' }
}

export function projectFrom(row = {}) {
  const chats = row.chats?.length ? row.chats : [newChat(row.name, row.turns)]
  return {
    id: row.id || crypto.randomUUID(), name: row.name || '', memory: row.memory || '',
    chats, active: chats.some((c) => c.id === row.active) ? row.active : chats[0].id,
    at: row.at || Date.now(),
  }
}

export function buildPlan(chat, model) {
  const prompt = chat.draft.trim()
  if (!prompt || prompt.length > 1500) throw Error('Write 1 to 1,500 characters.')
  if (chat.engine !== 'comfyui' && chat.reference)
    throw Error('Choose a local image model to use the reference, or remove the picture.')
  const [width, height] = { '3:2': [768, 512], '1:1': [768, 768], '2:3': [512, 768] }[chat.ratio]
  return {
    prompt, provider: chat.engine, width, height,
    seed: crypto.getRandomValues(new Uint32Array(1))[0] % 2147483648,
    ...(chat.engine === 'comfyui' && model && { model }),
    ...(chat.reference && { image: chat.reference, strength: chat.strength }),
  }
}

export function refinement(project, chat) {
  if (!chat.draft.trim()) throw Error('Write a prompt before refining.')
  return [
    ...(project.memory ? [{ role: 'user', content: 'Use these project preferences.\n' + project.memory.slice(0, 4000) }] : []),
    ...chat.turns.filter((turn) => turn.image).slice(-4).map((turn) => ({ role: 'assistant', content: turn.prompt })),
    { role: 'user', content: chat.draft.trim() },
  ]
}

export function snapshot(chat, body) {
  const turn = { id: crypto.randomUUID(), at: Date.now(), prompt: body.prompt, engine: body.provider, body, state: 'running' }
  chat.turns.push(turn)
  chat.plan = undefined
  if (chat.name === 'New chat') chat.name = turn.prompt.slice(0, 36)
  return turn
}
