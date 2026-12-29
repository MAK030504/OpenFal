const aliases = {
  fal: 'fal-ai',
  ltx: 'ltx',
  'topaz-labs': 'topaz',
  'black-forest-labs': 'blackforestlabs',
  'bria-ai': 'bria',
  'luma-ai': 'luma',
}
export function byLab(id, slug) {
  const name = Object.hasOwn(aliases, slug) ? aliases[slug] : slug
  return (
    id.startsWith(name + '/') ||
    id.startsWith('fal-ai/' + name + '/') ||
    id.startsWith('fal-ai/' + name + '-') ||
    (slug === 'ltx' && id.startsWith('lightricks/ltx'))
  )
}
// Shelves lead to editable searches in the main directory.
export const searches = {
  'new-and-noteworthy': 'sort=Newest',
  'flux-3-max-by-fal': 'q=flux-3-max',
  'h3-max-by-fal': 'q=h3-max',
  worlds: 'capability=Worlds',
  'seedance-2.5': 'q=seedance-2.5',
  'recently-added': 'sort=Newest',
  video: 'capability=Video',
  image: 'capability=Image',
  audio: 'capability=Audio',
  '3d': 'capability=3D',
  'grok-imagine': 'q=grok-imagine',
  'best-ai-image-generators': 'category=text-to-image',
  'best-image-editing-models': 'category=image-to-image',
  'seedance-2.0': 'q=seedance-2.0',
  'text-to-speech-apis': 'category=text-to-speech',
  'ai-image-generator-apis': 'category=text-to-image',
  'text-to-video-apis': 'category=text-to-video',
  'image-to-video-apis': 'category=image-to-video',
  'best-image-models': 'capability=Image',
  'background-remover-apis': 'q=background+removal',
  'marquee-video-models': 'capability=Video',
  'best-avatar-models': 'q=avatar',
  'audio-models': 'capability=Audio',
  'text-to-music-apis': 'q=music',
  'best-lora-trainers': 'capability=Training',
  'virtual-try-on-apis': 'q=try-on',
  'image-to-3d-model-apis': 'category=image-to-3d',
  'text-to-3d-model-apis': 'category=text-to-3d',
  'text-to-image-apis': 'category=text-to-image',
}

function isCap(r, name) {
  const type = r.category.toLowerCase()
  if (name === 'Audio') return /audio|speech/.test(type.split('-to-').at(-1))
  if (name === 'Text') return ['llm', 'vision', 'speech-to-text'].includes(type) || type.endsWith('text')
  if (name === 'Workflows') return type === 'workflow'
  if (name === 'Training') return r.kind === 'training' || type === 'training'
  return type.endsWith(name.toLowerCase())
}

export function queryRows(data, state, saved, capabilities) {
  const terms = state.q.toLowerCase().trim().split(/\s+/)
  const filtered = data.filter(
    (r) =>
      (state.archived || r.kind !== 'archive') &&
      (!state.saved || saved.has(r.id)) &&
      (!state.provider || byLab(r.id, state.provider)) &&
      (!state.tag || r.tags?.includes(state.tag)) &&
      ['kind', 'license', 'category'].every((k) => !state[k] || state[k] === r[k]) &&
      terms.every((t) =>
        [r.title, r.id, r.category, ...(r.tags || [])].join(' ').toLowerCase().includes(t),
      ),
  )
  const counts = Object.fromEntries(
    capabilities.map((name) => [name, filtered.filter((r) => isCap(r, name)).length]),
  )
  const matches = state.capability ? filtered.filter((r) => isCap(r, state.capability)) : filtered
  if (state.sort === 'Newest') matches.sort((a, b) => (b.date || '').localeCompare(a.date || ''))
  if (state.sort === 'Name') matches.sort((a, b) => a.title.localeCompare(b.title))
  return { matches, counts }
}
