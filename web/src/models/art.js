// Original, locally packaged illustrations. They never stand in for a generated result.
const scenes = ["animate", "billboard", "comic", "cover", "emoji", "expand", "figurine", "game-intro", "hair", "headshot", "in-hand", "interior", "match-style", "miniature", "new-angle", "nine-angles", "older", "outfit", "packshots", "pose", "poster", "pour", "product-shot", "product-spin", "relight", "repair", "retro-3d", "seamless", "season", "sketch", "soundscape", "start-end", "sticker", "storyboard-sheet", "trading-card", "ugc", "unbox", "video-clean", "video-restyle", "video-scene", "ember-tide", "violet-gate", "night-crossing", "after-hours", "amber-dunes", "studio-arc"]
export const artwork = (id) => {
  let code = 0
  for (const c of String(id)) code = (31 * code + c.charCodeAt(0)) >>> 0
  return './studio-art/' + scenes[code % scenes.length] + '.avif'
}
export const isArtwork = (path) => /^\.\/studio-art\/[a-z0-9-]+\.avif$/.test(path || '')
