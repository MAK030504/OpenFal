// Persist only typed data. Never hydrate Drawflow's HTML from a file.
export const kinds = {
  prompt: { title: 'Prompt', out: 'text' },
  browser: { title: 'Landscape Studio', in: 'text', out: 'image' },
  comfyui: { title: 'ComfyUI', in: 'text', out: 'image' },
  asset: { title: 'Saved image', out: 'image' },
  suffix: { title: 'Prompt suffix', in: 'text', out: 'text' },
  fal: { title: 'fal model', in: 'text', out: 'image', paid: true },
  replicate: { title: 'Replicate', in: 'text', out: 'image', paid: true },
  imagineart: { title: 'ImagineArt', in: 'text', out: 'image', paid: true },
  deployment: { title: 'Local endpoint', in: 'text', out: 'image' },
  crop: { title: 'Crop', in: 'image', out: 'image' },
  extend: { title: 'Extend', in: 'image', out: 'image' },
  upscale: { title: 'Upscale', in: 'image', out: 'image' },
  cutout: { title: 'Portrait cutout', in: 'image', out: 'image' },
  filter: { title: 'Color grade', in: 'image', out: 'image' },
  output: { title: 'Output', in: 'image' },
}
export const presets = {
  crop: ['1:1', '16:9', '9:16', '4:5'],
  extend: ['16:9', '1:1', '9:16', '4:5'],
  upscale: ['2', '3', '4', 'AI 3×', 'GPU 2×'],
  filter: ['Monochrome', 'Warm', 'Cool', 'High contrast', 'Vintage'],
}

export function template(key) {
  if (key === 'variants')
    return {
      version: 1,
      name: 'Campaign sizes',
      nodes: [
        { id: 1, type: 'prompt', x: 20, y: 210, prompt: 'Morning over a layered mountain range' },
        { id: 2, type: 'browser', x: 316, y: 210, seed: 18 },
        { id: 3, type: 'crop', x: 612, y: 90, model: '1:1' },
        { id: 4, type: 'extend', x: 612, y: 335, model: '9:16' },
        { id: 5, type: 'output', x: 908, y: 60 },
        { id: 6, type: 'output', x: 908, y: 315 },
      ],
      edges: [
        [1, 2],
        [2, 3],
        [2, 4],
        [3, 5],
        [4, 6],
      ],
    }
  if (key === 'photo')
    return {
      version: 1,
      name: 'Photo treatment',
      nodes: [
        { id: 1, type: 'asset', x: 30, y: 120 },
        { id: 2, type: 'filter', x: 330, y: 120, model: 'Warm' },
        { id: 3, type: 'crop', x: 630, y: 120, model: '4:5' },
        { id: 4, type: 'output', x: 930, y: 120 },
      ],
      edges: [
        [1, 2],
        [2, 3],
        [3, 4],
      ],
    }
  return starter(key)
}
export function starter(engine = 'browser') {
  return {
    version: 1,
    name: engine === 'browser' ? 'Golden hour' : 'Local generation',
    nodes: [
      {
        id: 1,
        type: 'prompt',
        x: 40,
        y: 150,
        prompt: 'Sunset over a mountain lake, a forest of pine trees',
      },
      { id: 2, type: engine, x: 360, y: 150, seed: 42 },
      { id: 3, type: 'output', x: 680, y: 150 },
    ],
    edges: [
      [1, 2],
      [2, 3],
    ],
  }
}

export function readGraph(raw) {
  if (
    raw?.version !== 1 ||
    typeof raw.name !== 'string' ||
    !raw.name.trim() ||
    raw.name.length > 80 ||
    !Array.isArray(raw.nodes) ||
    raw.nodes.length > 32 ||
    !Array.isArray(raw.edges) ||
    raw.edges.length > 64
  )
    throw Error('Expected an OpenFal v1 workflow with a name and up to 32 nodes.')
  const ids = new Set()
  const nodes = raw.nodes.map(({ id, type, x, y, prompt = '', seed = 42, model = '' }) => {
    if (
      !Number.isSafeInteger(id) ||
      id < 1 ||
      ids.has(id) ||
      !Object.hasOwn(kinds, type) ||
      typeof type !== 'string' ||
      ![x, y].every((n) => Number.isFinite(n) && Math.abs(n) < 100000) ||
      typeof prompt !== 'string' ||
      prompt.length > 2000 ||
      typeof model !== 'string' ||
      model.length > 512 ||
      !Number.isInteger(seed) ||
      seed < 0 ||
      seed > 2147483647
    )
      throw Error('Invalid node, prompt or seed.')
    if (presets[type] && !presets[type].includes(model)) throw Error('Unsupported ' + type + ' preset.')
    if (type === 'fal' && model && !/^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(model))
      throw Error('Invalid model endpoint.')
    ids.add(id)
    return { id, type, x, y, prompt, seed, model }
  })
  const edges = raw.edges.map(([from, to]) => {
    if (!ids.has(from) || !ids.has(to) || from === to) throw Error('Invalid connection.')
    return [from, to]
  })
  return { version: 1, name: raw.name.trim(), nodes, edges }
}

export function plan(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const parent = new Map()
  const used = new Set()
  for (const [from, to] of graph.edges) {
    const output = kinds[byId.get(from).type].out
    if (!output || output !== kinds[byId.get(to).type].in)
      throw Error('Incompatible connection. Match text ports to text and image ports to image.')
    if (parent.has(to)) throw Error('Each input needs exactly one connection.')
    parent.set(to, byId.get(from))
    used.add(from)
  }
  const outputs = graph.nodes.filter((n) => n.type === 'output')
  if (!outputs.length) throw Error('Add an Output node.')
  for (const n of graph.nodes) {
    if ((kinds[n.type].in && !parent.has(n.id)) || (kinds[n.type].out && !used.has(n.id)))
      throw Error('Connect or remove the unused ' + kinds[n.type].title + ' node.')
    if (n.type === 'prompt' && !n.prompt.trim()) throw Error('Enter a prompt.')
  }
  const ordered = [],
    done = new Set(),
    visiting = new Set()
  function visit(node) {
    if (visiting.has(node.id)) throw Error('A cycle was found. Disconnect the loop before running.')
    if (done.has(node.id)) return
    visiting.add(node.id)
    const source = parent.get(node.id)
    if (source) visit(source)
    ordered.push({ node, source: source?.id })
    visiting.delete(node.id)
    done.add(node.id)
  }
  for (const n of graph.nodes) visit(n)
  return ordered
}
