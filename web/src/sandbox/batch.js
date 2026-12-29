import { pMapSettled } from './vendor/p-map.js'
import { isPaid } from './engine.js'

// Only the hosted queue supports overlapping submissions. Deployments and
// direct generation share one local execution slot on the runner.
export async function compare(work, process) {
  const queued = ({ item }) => item.provider === 'fal'
  const run = async (items, concurrency) => {
    const results = await pMapSettled(items, process, { concurrency })
    results.forEach((result, index) => {
      if (result.status === 'rejected')
        Object.assign(items[index].tile, { state: result.reason?.message || 'Request failed.', failed: true })
    })
  }
  await Promise.all([run(work.filter(queued), 3), run(work.filter((entry) => !queued(entry)), 1)])
}

export function requests(round, chosen, quote) {
  const work = []
  for (let i = 0; i < round.repeat; i++)
    for (const item of chosen) {
      const tile = {
        id: crypto.randomUUID(),
        endpoint: item.id,
        provider: item.provider,
        label: item.provider === 'fal' ? item.id : item.title,
        state: 'Waiting',
        seed: round.seed + i,
        price: isPaid(item) ? (quote?.[work.length] ?? null) : 0,
      }
      work.push({ item, tile })
    }
  return work
}

export function total(tiles) {
  return tiles.some((tile) => tile.price == null) ? null : tiles.reduce((sum, tile) => sum + tile.price, 0)
}

// Store the mapped shape for inspection without duplicating source files.
export function requestFields(input) {
  return JSON.parse(JSON.stringify(input, (key, value) =>
    typeof value === 'string' && /^data:image\//.test(value) ? '[attached image]' : value,
  ))
}
