import together from './together.json' with { type: 'json' }
import film from './local-film.json' with { type: 'json' }
import postcard from './alpine-postcard.json' with { type: 'json' }
// Persist only typed data. Never hydrate Drawflow's HTML from a file.
export const kinds = {
  prompt: { title: 'Prompt', out: 'text' },
  sprite: { title: 'Mini Pixel Art', in: 'text', out: 'image' },
  pixelScale: { title: 'Enlarge pixel art', in: 'image', out: 'image' },
  speech: { title: 'Make speech', in: 'text', out: 'audio' },
  level: { title: 'Normalize speech', in: 'audio', out: 'audio' },
  audioOutput: { title: 'Audio output', in: 'audio' },
  browser: { title: 'Landscape Studio', in: 'text', out: 'image' },
  comfyui: { title: 'ComfyUI', in: 'text', out: 'image' },
  pair: { title: 'Side by side', in: 'image', out: 'image', frames: 1, required: 1 },
  asset: { title: 'Saved image', out: 'image' },
  suffix: { title: 'Prompt suffix', in: 'text', out: 'text' },
  imagineart: {
    title: 'ImagineArt', provider: 'imagineart', paid: true, category: 'text-to-image',
    in: 'text', out: 'image',
  },
  imagineEdit: {
    title: 'ImagineArt edit', provider: 'imagineart', paid: true, category: 'image-to-image',
    in: 'text', frames: 1, required: 1, out: 'image',
  },
  imagineVideo: {
    title: 'ImagineArt text to video', provider: 'imagineart', paid: true, category: 'text-to-video',
    in: 'text', out: 'video',
  },
  imagineAnimate: {
    title: 'ImagineArt image to video', provider: 'imagineart', paid: true, category: 'image-to-video',
    in: 'text', frames: 1, required: 1, out: 'video',
  },
  fal: { title: 'fal model', in: 'text', out: 'image', paid: true },
  replicate: { title: 'Replicate', in: 'text', out: 'image', paid: true },
  deployment: { title: 'Local endpoint', in: 'text', out: 'image' },
  crop: { title: 'Crop', in: 'image', out: 'image' },
  extend: { title: 'Extend', in: 'image', out: 'image' },
  upscale: { title: 'Upscale', in: 'image', out: 'image' },
  subject: { title: 'Subject cutout', in: 'image', out: 'image' },
  cutout: { title: 'Portrait cutout', in: 'image', out: 'image' },
  filter: { title: 'Color grade', in: 'image', out: 'image' },
  output: { title: 'Output', in: 'image' },
  localEdit: { title: 'ComfyUI edit', in: 'text', frames: 1, required: 1, out: 'image', provider: 'comfyui' },
  falEdit: {
    title: 'fal image edit',
    in: 'text',
    frames: 1,
    required: 1,
    out: 'image',
    provider: 'fal',
    paid: true,
    category: 'image-to-image',
    initial: 'fal-ai/flux-pro/kontext',
  },
  falVideo: {
    title: 'fal text to video',
    in: 'text',
    out: 'video',
    provider: 'fal',
    paid: true,
    category: 'text-to-video',
    initial: 'minimax/h3-max/text-to-video',
  },
  falAnimate: {
    title: 'fal image to video',
    in: 'text',
    frames: 1,
    required: 1,
    out: 'video',
    provider: 'fal',
    paid: true,
    category: 'image-to-video',
    initial: 'minimax/h3-max/image-to-video',
  },
  wan: { title: 'Wan 2.1', in: 'text', frames: 1, out: 'video', provider: 'comfyui' },
  ltx: { title: 'LTX 2.5', in: 'text', frames: 2, out: 'video', provider: 'comfyui' },
  narrate: { title: 'Spoken captions', in: 'text', narration: true, frames: 1, out: 'video' },
  dub: { title: 'Replace soundtrack', in: 'video', narration: true, out: 'video' },
  clip: { title: 'Caption clip', in: 'text', frames: 1, out: 'video' },
  videoOutput: { title: 'Video output', in: 'video' },
}
export const presets = {
  speech: ['Heart', 'Bella', 'Michael', 'Emma'],
  level: ['−3 dB', '−6 dB', '−12 dB'],
  pixelScale: ['256', '512', '1024'],
  crop: ['1:1', '16:9', '9:16', '4:5'],
  extend: ['16:9', '1:1', '9:16', '4:5'],
  upscale: ['2', '3', '4', 'AI 3×', 'GPU 2×'],
  filter: ['Monochrome', 'Warm', 'Cool', 'High contrast', 'Vintage'],
}

export const sizes = {
  auto: ['Automatic'],
  square: ['Square · 768 × 768', 768, 768],
  wide: ['Wide · 1024 × 576', 1024, 576],
  tall: ['Tall · 576 × 1024', 576, 1024],
}
export function nativeSize(node) {
  if (!['comfyui', 'localEdit'].includes(node.type) || !node.size || node.size === 'auto') return {}
  const [, width, height] = sizes[node.size]
  return { width, height, quality: 'full' }
}
export const mediaTemplates = {
  film: [film.name],
  pair: [together.name],
  postcard: [postcard.name],
  sprite: ['Pixel badge'],
  talk: ['Spoken message'],
  story: ['Narrated picture'],
  clip: ['Caption film', 'clip', 'A ridge in the morning light\nOne quiet moment'],
  imagineMovie: ['Image to video · ImagineArt', 'imagineAnimate', 'Glide over the water toward the trees, with a gentle breeze.'],
  imagineRemix: ['Edit with ImagineArt', 'imagineEdit', 'Light up the water with reflections of lanterns.'],
  movie: ['Image to video · fal', 'falAnimate', 'A slow move forward. Mist rises from the lake.'],
  wan: ['Animate locally · Wan 2.1', 'wan', 'A flock of birds rises together above the lake.'],
  ltx: ['Animate locally · LTX', 'ltx', 'A slow move forward. Mist rises from the lake.'],
  remix: ['Edit with a model · fal', 'falEdit', 'Change the time of day to blue hour.'],
  localEdit: ['Edit locally · ComfyUI', 'localEdit', 'Warm light in a mountain valley, golden sky.'],
}

function storyboard(key) {
  const [name, type, prompt] = mediaTemplates[key]
  return {
    version: 1,
    name,
    nodes: [
      { id: 1, type: 'prompt', x: 20, y: 260, prompt: 'Sunrise over a mountain lake' },
      { id: 2, type: 'browser', x: 315, y: 260, seed: 42 },
      { id: 3, type: 'prompt', x: 315, y: 36, prompt },
      { id: 4, type, x: 610, y: 128, model: kinds[type].initial || '' },
      { id: 5, type: kinds[type].out === 'image' ? 'output' : 'videoOutput', x: 906, y: 128 },
    ],
    edges: [
      [1, 2],
      [3, 4],
      [2, 4, 2],
      [4, 5],
    ],
  }
}
export function template(key) {
  if (key === 'pair') return structuredClone(together)
  if (key === 'film') return structuredClone(film)
  if (key === 'story')
    return {
      version: 1,
      name: mediaTemplates.story[0],
      nodes: [
        { id: 1, type: 'prompt', prompt: 'A small red boat on a blue lake.', x: 16, y: 45 },
        { id: 2, type: 'sprite', seed: 42, x: 312, y: 270 },
        { id: 3, type: 'speech', model: 'Heart', x: 312, y: 58 },
        { id: 4, type: 'narrate', x: 608, y: 135, seconds: 3, format: 'auto', ratio: '16:9' },
        { id: 5, type: 'videoOutput', x: 904, y: 140 },
      ],
      edges: [
        [1, 2],
        [1, 3],
        [1, 4],
        [3, 4, 2],
        [2, 4, 3],
        [4, 5],
      ],
    }
  if (key === 'sprite' || key === 'talk') {
    const badge = key === 'sprite'
    return {
      version: 1,
      name: mediaTemplates[key][0],
      nodes: badge
        ? [
            { id: 1, type: 'prompt', x: 20, y: 130, prompt: 'Small golden crown with red jewels' },
            { id: 2, type: 'sprite', x: 316, y: 130, seed: 42 },
            { id: 3, type: 'filter', x: 612, y: 130, model: 'Warm' },
            { id: 4, type: 'pixelScale', x: 908, y: 130, model: '512' },
            { id: 5, type: 'output', x: 1204, y: 130 },
          ]
        : [
            { id: 1, type: 'prompt', x: 20, y: 200, prompt: 'A quiet afternoon' },
            { id: 2, type: 'suffix', x: 316, y: 200, prompt: 'and a cup of tea by the window.' },
            { id: 3, type: 'speech', x: 612, y: 200, model: 'Heart' },
            { id: 4, type: 'level', x: 908, y: 200, model: '−3 dB' },
            { id: 5, type: 'audioOutput', x: 1204, y: 200 },
          ],
      edges: [
        [1, 2],
        [2, 3],
        [3, 4],
        [4, 5],
      ],
    }
  }
  if (key === 'postcard') return structuredClone(postcard)
  if (Object.hasOwn(mediaTemplates, key)) return storyboard(key)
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
        { id: 6, type: 'output', x: 908, y: 365 },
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
    name: engine === 'browser' ? 'Golden hour' : kinds[engine]?.paid ? kinds[engine].title + ' image' : 'Local generation',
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
  const nodes = raw.nodes.map(
    ({
      id,
      type,
      x,
      y,
      prompt = '',
      seed = 42,
      model = '',
      size = 'auto',
      ratio = '16:9',
      seconds = 3,
      format = 'mp4',
    }) => {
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
        typeof size !== 'string' ||
        !Object.hasOwn(sizes, size) ||
        !Number.isInteger(seed) ||
        seed < 0 ||
        seed > 2147483647
      )
        throw Error('Invalid node, prompt or seed.')
      if (presets[type] && !presets[type].includes(model)) throw Error('Unsupported ' + type + ' preset.')
      if (
        !['16:9', '9:16', '1:1'].includes(ratio) ||
        !Number.isInteger(seconds) ||
        seconds < 2 ||
        seconds > 5 ||
        (['ltx', 'wan'].includes(type) && seconds < 3) ||
        (!['mp4', 'webm'].includes(format) &&
          !(format === 'auto' && ['clip', 'dub', 'narrate'].includes(type)))
      )
        throw Error('Invalid video settings.')
      if (
        (type === 'fal' || kinds[type].provider === 'fal') &&
        model &&
        !/^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(model)
      )
        throw Error('Check the model address and try again.')
      ids.add(id)
      return {
        id,
        type,
        x,
        y,
        prompt,
        seed,
        model,
        ...(['comfyui', 'localEdit'].includes(type) && size !== 'auto' && { size }),
        ...(kinds[type].out === 'video' && { ratio, seconds, format }),
      }
    },
  )
  const edges = raw.edges.map((edge) => {
    if (!Array.isArray(edge) || edge.length < 2 || edge.length > 3) throw Error('Invalid connection.')
    const [from, to, port = 1] = edge
    if (!Number.isInteger(port) || port < 1 || port > 3) throw Error('Invalid input port.')
    if (!ids.has(from) || !ids.has(to) || from === to) throw Error('Invalid connection.')
    return port === 1 ? [from, to] : [from, to, port]
  })
  return { version: 1, name: raw.name.trim(), nodes, edges }
}

export function inputType(kind, port) {
  if (port === 1) return kind.in
  if (kind.narration && port === 2) return 'audio'
  return port <= 1 + Number(!!kind.narration) + (kind.frames || 0) ? 'image' : undefined
}

export function plan(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const parent = new Map()
  const used = new Set()
  for (const [from, to, port = 1] of graph.edges) {
    const output = kinds[byId.get(from).type].out
    const target = kinds[byId.get(to).type]
    const expected = inputType(target, port)
    if (!output || output !== expected)
      throw Error('Incompatible connection. Match text, image, audio and video ports.')
    const sources = parent.get(to) || []
    if (sources[port - 1]) throw Error('Each input needs exactly one connection.')
    sources[port - 1] = byId.get(from)
    parent.set(to, sources)
    used.add(from)
  }
  const outputs = graph.nodes.filter((n) => ['output', 'videoOutput', 'audioOutput'].includes(n.type))
  if (!outputs.length) throw Error('Add an Output node.')
  for (const n of graph.nodes) {
    const sources = parent.get(n.id) || []
    if (kinds[n.type].narration && !sources[1])
      throw Error('Connect a speech recording to ' + kinds[n.type].title + '.')
    if ((kinds[n.type].required || sources[2]) && !sources[1])
      throw Error('Connect the first image port on ' + kinds[n.type].title + '.')
    if ((kinds[n.type].in && !sources[0]) || (kinds[n.type].out && !used.has(n.id)))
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
    const sources = parent.get(node.id) || []
    for (const source of sources) visit(source)
    ordered.push({ node, source: sources[0]?.id, frames: sources.slice(1).map((n) => n.id) })
    visiting.delete(node.id)
    done.add(node.id)
  }
  for (const n of graph.nodes) visit(n)
  return ordered
}
