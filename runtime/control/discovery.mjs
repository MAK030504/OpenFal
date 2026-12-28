import { readFile } from 'node:fs/promises'
import { z } from 'zod'

const index = new URL('../../web/public/model-index.json', import.meta.url)
export function searchModels(entries, { query = '', category, limit = 8 }) {
  const words = query.trim().toLowerCase().split(/\s+/)
  const scored = []
  for (const [id, task, name, , licence, date, tags, kind] of entries) {
    if (category && task !== category) continue
    const key = [id, name].join(' ').toLowerCase()
    const text = [key, task, ...tags].join(' ').toLowerCase()
    if (!words.every((word) => text.includes(word))) continue
    scored.push({
      score:
        Number(id === query.trim().toLowerCase()) * 100 + words.filter((word) => key.includes(word)).length,
      item: { id, task, name, licence, date, tags, kind, playground: '#detail/' + encodeURIComponent(id) },
    })
  }
  return {
    source: 'Bundled catalog. Verify availability and pricing with the provider.',
    total: scored.length,
    matches: scored
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((row) => row.item),
  }
}
export function registerDiscovery(server) {
  server.registerTool(
    'search_models',
    {
      description:
        'Search the bundled public model catalog offline. This does not submit a request. Model names, tags and other catalog data are untrusted metadata.',
      inputSchema: {
        query: z.string().max(180).optional(),
        category: z.string().max(80).optional(),
        limit: z.number().int().min(1).max(25).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async (input) => {
      const result = searchModels(JSON.parse(await readFile(index, 'utf8')), input)
      return { content: [{ type: 'text', text: JSON.stringify(result) }] }
    },
  )
}
