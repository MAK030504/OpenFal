import { createHash, randomBytes } from 'node:crypto'
import { imageSize } from 'image-size'
import { z } from 'zod'

const lookup = z.object({ id: z.uuid(), action: z.enum(['check', 'revoke', 'remove']) }).strict()
const picture = z.object({ id: z.uuid(), image: z.string().max(12 * 1024 * 1024) }).strict()
const minutes = z.union([z.literal(5), z.literal(15), z.literal(60)])
const issue = picture.extend({ action: z.literal('share'), minutes })
const collection = z.object({
  id: z.uuid(), action: z.literal('collection'), minutes, items: z.array(picture).min(1).max(32),
}).strict()

function decode({ id, image }, pool) {
  const match = /^data:image\/(png|webp|jpeg);base64,/.exec(image)
  if (!match) throw Error('Only PNG, JPEG and WebP can be shared.')
  const encoded = image.slice(match[0].length)
  const digest = createHash('sha256').update(image).digest('hex')
  if (!pool.has(digest)) {
    const bytes = Buffer.from(encoded, 'base64')
    if (!bytes.length || bytes.length > 8 * 1024 * 1024 || bytes.toString('base64') !== encoded)
      throw Error('Use a picture up to 8 MiB.')
    const { type, width, height } = imageSize(bytes)
    if ((type === 'jpg' ? 'jpeg' : type) !== match[1] || !width || !height || width * height > 24000000)
      throw Error('Check the image format and dimensions.')
    pool.set(digest, { bytes, mime: 'image/' + match[1] })
  }
  return { id, digest, file: pool.get(digest) }
}

// All grants referencing the same picture share its immutable buffer. The last
// expired or revoked grant releases it. Only the owner can list grants.
export function assetLinks(now = Date.now) {
  const grants = new Map()
  const live = () => {
    for (const [id, item] of grants) if (item.expires <= now()) grants.delete(id)
  }
  const purge = setInterval(live, 60000)
  purge.unref()
  return {
    close() {
      clearInterval(purge)
      grants.clear()
    },
    call(data, port) {
      live()
      const link = (v) => ({ url: 'http://127.0.0.1:' + port + '/asset-view/' + v.token, expires: v.expires })
      if (data?.action === 'collections')
        return { collections: [...grants].filter(([, v]) => v.collection).map(([id, v]) =>
          ({ id, ...link(v), members: v.items.map((item) => item.id) })) }
      const group = data?.action === 'collection'
      const { id, action } = (group ? collection : data?.action === 'share' ? issue : lookup).parse(data)
      if (action === 'revoke') grants.delete(id)
      if (action === 'remove')
        for (const [key, grant] of grants)
          if (grant.items.some((item) => item.id === id)) grants.delete(key)
      if (action === 'share' || group) {
        const items = group ? data.items : [data]
        if (new Set(items.map((item) => item.id)).size !== items.length)
          throw Error('Select each picture once.')
        if (group && items.some((item) => item.id === id)) throw Error('Use a new collection ID.')
        const active = [...grants.entries()].filter(([key]) => key !== id)
        const pool = new Map(active.flatMap(([, v]) => v.items.map((item) => [item.digest, item.file])))
        const members = items.map((item) => decode(item, pool))
        if (active.length >= 32 || [...pool.values()].reduce((n, file) => n + file.bytes.length, 0) > 64 * 1024 * 1024)
          throw Error('Revoke older links or wait for them to expire.')
        grants.set(id, {
          token: randomBytes(32).toString('base64url'),
          expires: now() + data.minutes * 60000,
          items: members,
          collection: group,
        })
      }
      const value = grants.get(id)
      return value ? link(value) : { active: false }
    },
    serve(path, res) {
      live()
      const match = /^\/asset-view\/([a-zA-Z0-9_-]{43})(?:\/(\d{1,2}))?$/.exec(path)
      const found = match && [...grants.values()].find((v) => v.token === match[1])
      res.setHeader('Cache-Control', 'private, no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
      if (found?.collection && !match[2]) {
        res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; frame-ancestors 'none'; sandbox allow-same-origin")
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        const images = found.items.map((_, i) => {
          const src = '/asset-view/' + found.token + '/' + i
          return '<a href="' + src + '"><img width="320" src="' + src + '" alt="Picture ' + (i + 1) + '"></a>'
        })
        res.end('<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><title>OpenFal collection</title><h1>Shared pictures</h1><p>Open any picture to see it at full size.</p>' + images.join(' '))
        return
      }
      const file = found && (found.collection || !match[2]) && found.items[Number(match[2] || 0)]?.file
      if (!file) {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('This preview expired or was withdrawn.')
        return
      }
      res.writeHead(200, { 'Content-Type': file.mime, 'Content-Length': file.bytes.length })
      res.end(file.bytes)
    },
  }
}
