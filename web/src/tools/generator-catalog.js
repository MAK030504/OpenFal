import { compatibleFields, fieldSpec } from '../models/schema.js'

const photo = [
  [
    'ai-image-generator',
    'FLUX 3 Klein',
    'blackforestlabs/flux-3/klein',
    'edit-image',
    'AI Image Generator',
    'Build a scene from text or rework a photo with a reference.',
    ['Product photo', 'Illustration', 'Landscape'],
  ],
  [
    'minimax-h3-image',
    'MiniMax H3 Image',
    'minimax/h3-image',
    'edit',
    'MiniMax H3 Image',
    'Compose an editorial photograph, experiment with lighting or change the setting of your reference.',
    ['Editorial photo', 'Poster', 'Concept art'],
  ],
  [
    'kling-image-4',
    'Kling Image 4.0',
    'kling/v4',
    'image-to-image',
    'Kling Image 4.0',
    'Start with a prompt or a product shot and direct the composition, color and typography.',
    ['Poster', 'Portrait', 'Product photo'],
  ],
  [
    'mai-image-2.7',
    'MAI Image 2.7',
    'microsoft/mai-image-2.7',
    'edit',
    'MAI Image 2.7',
    'Create a new scene with Microsoft MAI Image or describe a precise change to an uploaded photo.',
    ['Poster', 'Portrait', 'Interior'],
  ],
].map(([slug, name, base, edit, title, description, examples]) => ({
  slug,
  name,
  title,
  description,
  examples,
  endpoint: base + '/text-to-image',
  reference: base + '/' + edit,
  video: false,
}))
const film = [
  [
    'flux-video',
    'FLUX 3 Max',
    'blackforestlabs/flux-3-max',
    5,
    '720p',
    'Plan a short shot with sound. Write the action and the camera movement, or begin with a single still.',
  ],
  [
    'grok-imagine-free',
    'Grok Imagine',
    'xai/grok-imagine-video/v1.5/lite',
    6,
    '720p',
    'Add a starting image and describe the motion and sound for a shot with Grok Imagine Video 1.5 Lite.',
  ],
  [
    'minimax-h3-max',
    'MiniMax H3 Max',
    'minimax/h3-max',
    5,
    '768p',
    'Describe the subject, camera movement and background sounds for a short video.',
  ],
  [
    'seedance-2.0-free',
    'Seedance 2.0',
    'bytedance/seedance-2.0/us',
    10,
    '480p',
    'Create a longer scene from a description or an opening frame using ByteDance Seedance 2.0.',
  ],
  [
    'seedance-2.5-free',
    'Seedance 2.5',
    'bytedance/seedance-2.5/us',
    10,
    '480p',
    'Describe your shot and sound design or animate an opening frame with ByteDance Seedance 2.5.',
  ],
].map(([slug, name, base, seconds, resolution, description]) => ({
  slug,
  name,
  title: name + ' video generator',
  description,
  seconds,
  resolution,
  video: true,
  examples: ['Tracking shot', 'Slow motion', 'Time lapse'],
  endpoint: base + '/text-to-video',
  reference: base + '/image-to-video',
  needsImage: slug === 'grok-imagine-free',
}))
export const generators = [...photo, ...film]
export const samples = {
  'Tracking shot':
    'Track a paper boat down a narrow stream at water level. Sunlight through leaves, soft running water.',
  'Slow motion':
    'A drop of cobalt dye blooms in clear water, filmed in slow motion against a white studio backdrop.',
  'Time lapse':
    'Locked camera over a hillside orchard. Clouds race overhead and the late sunlight fades to blue.',
  'Product photo':
    'A brushed metal travel tumbler on pale travertine, soft side light, long clean shadow, editorial product photography.',
  Illustration: 'Screen print of a coastal town on a cliff with deep teal shadows and warm orange rooftops.',
  Landscape: 'Pine forest around a calm lake at sunrise, layers of blue mountains fading into mist.',
  'Editorial photo':
    'A red bicycle leaning against a butter yellow wall in winter sunlight. Fine film grain, editorial photography.',
  Poster:
    'A modern exhibition poster for “Field Notes” with bold geometric type and an oversized blue leaf silhouette.',
  'Concept art':
    'A research station perched over a jade canyon, soft atmospheric depth and tiny glowing windows.',
  Portrait:
    'Portrait of a ceramic artist by a bright workshop window, natural texture, soft reflected light.',
  Interior: 'Quiet reading room with an oak shelf, linen curtains, a low blue chair and afternoon light.',
}
export function endpointFor(tool, reference, textOnly = false) {
  return reference || (tool.needsImage && !textOnly) ? tool.reference : tool.endpoint
}
// Restrict the quick controls to fields the live operation declares. Keep custom options in Playground.
export function quickDefaults(tool, schema, ratio) {
  const props = schema.properties || {}
  const options = tool.video
    ? { duration: tool.seconds, resolution: tool.resolution, generate_audio: true }
    : { resolution: '2K', output_format: 'png', num_images: 1 }
  if (tool.video && fieldSpec(props.duration || {}).type === 'string') options.duration = String(tool.seconds)
  if (tool.video && props.resolution) {
    const listed = fieldSpec(props.resolution).enum?.find(
      (entry) => String(entry).toLowerCase() === tool.resolution.toLowerCase(),
    )
    if (listed) options.resolution = listed
  }
  if (!tool.video && props.image_size && ratio) {
    const edge = tool.slug === 'ai-image-generator' ? 1024 : 2048
    options.image_size = {
      width: ratio === '3:4' ? edge * 0.75 : edge,
      height: ratio === '4:3' ? edge * 0.75 : edge,
    }
  }
  return compatibleFields(schema, options)
}
