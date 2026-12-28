import { readFile, rename, writeFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

export async function collect(getPage) {
  const seen = new Set(),
    rows = new Map()
  let cursor = ''
  for (;;) {
    if (seen.has(cursor)) throw Error('Repeated page cursor')
    seen.add(cursor)
    const data = await getPage(cursor, seen.size)
    if (!Array.isArray(data.models) || typeof data.has_more !== 'boolean') throw Error('Incomplete page')
    for (const { endpoint_id: id, metadata: m } of data.models) {
      if (m?.status !== 'active') continue
      if (!/^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i.test(id)) throw Error('Unexpected endpoint ID')
      rows.set(id, [
        id,
        m.category || 'unknown',
        m.display_name || id,
        m.thumbnail_url?.startsWith('https://') ? m.thumbnail_url : null,
        m.license_type || 'unspecified',
        m.date?.slice(0, 10) || '',
        m.tags || [],
        m.kind || 'unspecified',
      ])
    }
    if (!data.has_more) break
    if (!data.next_cursor) throw Error('Missing next page cursor')
    cursor = data.next_cursor
  }
  if (!rows.size) throw Error('Empty catalog')
  return [...rows.values()]
}

async function page(cursor, i) {
  if (process.argv[2]) return JSON.parse(await readFile(process.argv[2] + '/page' + i + '.json', 'utf8'))
  if (i > 1) await sleep(6500)
  const params = new URLSearchParams({ limit: '100', cursor })
  const r = await fetch('https://api.fal.ai/v1/models?' + params, { signal: AbortSignal.timeout(30000) })
  if (!r.ok) throw Error('Catalog returned HTTP ' + r.status)
  return r.json()
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rows = await collect(page)
  const target = new URL('../web/public/model-index.json', import.meta.url)
  const tmp = new URL(target.href + '.tmp')
  await writeFile(tmp, '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n')
  await rename(tmp, target)
  console.log('Saved', rows.length, 'active endpoints')
}
