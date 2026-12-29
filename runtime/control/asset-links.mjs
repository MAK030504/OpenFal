import { randomBytes } from 'node:crypto'
import { imageSize } from 'image-size'
import { z } from 'zod'

const lookup = z.object({ id: z.uuid(), action: z.enum(['check', 'revoke']) }).strict()
const issue = z
  .object({
    id: z.uuid(),
    action: z.literal('share'),
    image: z.string().max(12 * 1024 * 1024),
    minutes: z.union([z.literal(5), z.literal(15), z.literal(60)]),
  })
  .strict()

// A short-lived loopback grant holds one immutable image. Restarting the runner
// clears all grants. No filenames, tags, prompts or filesystem paths are exposed.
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
      const { id, action } = data?.action === 'share' ? issue.parse(data) : lookup.parse(data)
      if (action === 'revoke') grants.delete(id)
      if (action === 'share') {
        const match = /^data:image\/(png|webp|jpeg);base64,/.exec(data.image)
        if (!match) throw Error('Only PNG, JPEG and WebP can be shared.')
        const encoded = data.image.slice(match[0].length)
        const bytes = Buffer.from(encoded, 'base64')
        if (!bytes.length || bytes.length > 8 * 1024 * 1024 || bytes.toString('base64') !== encoded)
          throw Error('Use a picture up to 8 MiB.')
        const { type, width, height } = imageSize(bytes)
        if ((type === 'jpg' ? 'jpeg' : type) !== match[1] || !width || !height || width * height > 24000000)
          throw Error('Check the image format and dimensions.')
        const active = [...grants.entries()].filter(([key]) => key !== id)
        if (
          active.length >= 32 ||
          active.reduce((n, [, grant]) => n + grant.bytes.length, bytes.length) > 64 * 1024 * 1024
        )
          throw Error('Revoke older links or wait for them to expire.')
        grants.set(id, {
          token: randomBytes(32).toString('base64url'),
          expires: now() + data.minutes * 60000,
          bytes,
          mime: 'image/' + match[1],
        })
      }
      const value = grants.get(id)
      return value
        ? { url: 'http://127.0.0.1:' + port + '/asset-view/' + value.token, expires: value.expires }
        : { active: false }
    },
    serve(path, res) {
      live()
      const token = path.slice('/asset-view/'.length)
      const found = [...grants.values()].find((v) => v.token === token)
      res.setHeader('Cache-Control', 'private, no-store')
      res.setHeader('Referrer-Policy', 'no-referrer')
      res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox")
      res.setHeader('X-Content-Type-Options', 'nosniff')
      res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
      if (!found) {
        res.writeHead(404, { 'Content-Type': 'text/plain' })
        res.end('This preview expired or was withdrawn.')
        return
      }
      res.writeHead(200, { 'Content-Type': found.mime, 'Content-Length': found.bytes.length })
      res.end(found.bytes)
    },
  }
}
