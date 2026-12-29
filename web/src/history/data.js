import { liveQuery } from 'dexie'
import { db, day } from '../console/store.js'

export const pageSize = 12
export function snapshot(row, asset) {
  if (
    !row.input ||
    !asset?.data ||
    asset.request !== row.id ||
    !/^data:image\/(?:png|jpeg|webp);base64,/.test(asset.data)
  )
    return
  const { prompt, seed, width, height, model, quality, strength, usedReference } = row.input
  const provider = row.endpoint === 'mini-pixel-art/l-p1' ? 'sprite' : row.provider
  return {
    body: {
      provider, prompt, seed, width, height, model, quality, strength,
      ...(provider === 'browser' && asset.landscape?.photo
        ? { photo: asset.landscape.photo, opacity: asset.landscape.opacity }
        : {}),
    },
    ratio: width === height ? 'square' : width > height ? 'wide' : 'tall',
    image: asset.data,
    info: [
      'Saved',
      width && height ? width + ' × ' + height : '',
      usedReference ? 'Reattach the original picture to repeat this edit.' : '',
    ]
      .filter(Boolean)
      .join(' · '),
  }
}
// Index the request metadata first. A page of preview images is the largest
// payload we ever read, even for a library with thousands of pictures.
export function historySource(database = db) {
  return {
    contract: 1,
    watch({ term, provider, days, order, page }, observer) {
      const query = term.trim().normalize('NFKC').toLowerCase()
      const from = days ? Date.now() - days * day : 0
      return liveQuery(async () => {
        let items = database.runs.orderBy('at')
        if (order !== 'oldest') items = items.reverse()
        const rows = await items
          .filter(
            (row) =>
              row.asset &&
              row.input &&
              row.at >= from &&
              (!provider || provider === row.provider) &&
              [row.input.prompt, row.endpoint, row.provider, row.input.model, row.id]
                .join(' ')
                .normalize('NFKC')
                .toLowerCase()
                .includes(query),
          )
          .toArray()
        const total = rows.length
        const pages = Math.max(1, Math.ceil(total / pageSize))
        const current = Math.min(page, pages - 1)
        const slice = rows.slice(current * pageSize, (current + 1) * pageSize)
        const assets = await database.assets.bulkGet(slice.map((r) => r.asset))
        return {
          total,
          current,
          pages,
          results: slice.map((row, i) => ({ row, asset: assets[i], item: snapshot(row, assets[i]) })),
        }
      }).subscribe(observer)
    },
  }
}
