// Reference rates from public model pages on 2026-12-29. Never used to authorize charges.
const units = {
  'fal-ai/flux/schnell': '$0.003 for each started megapixel',
  'fal-ai/flux-pro/kontext': '$0.04 per image',
  'fal-ai/wan/v2.2-5b/image-to-video': '$0.15 per video',
}
export const rate = (id) => (Object.hasOwn(units, id) ? units[id] + ' · Dec 29, 2026' : null)
