// Apply the installed ComfyUI definitions to the selected Fuobe graph, including
// image-to-image and selection nodes. See LICENSE-Fuobe.txt and ../control/LICENSE-zod.txt.
import { z } from 'zod'
import { comfyOrigin, request } from '../transport.mjs'

const file = z.string().regex(/\.safetensors$/i).refine(name =>
  name.split(/[\\/]/).every(part => part && part !== '.' && part !== '..' && !/[:\0]/.test(part)))
const loaders = { CheckpointLoaderSimple: 'ckpt_name', UNETLoader: 'unet_name', CLIPLoader: 'clip_name', VAELoader: 'vae_name' }
const builtIn = z.object({
  api_node: z.literal(false).optional(),
  python_module: z.string().regex(/^(nodes|comfy_extras(\..+)?)$/).optional(),
  input: z.object({ required: z.record(z.string(), z.unknown()) }).optional(),
})

export const checkpointName = value => file.safeParse(value).success

// Only called with runner-composed graphs. Never accept a graph from the request.
export async function checkImageGraph(graph, call = request) {
  const nodes = Object.values(graph)
  const classes = [...new Set(nodes.map(node => node.class_type))]
  await Promise.all(classes.map(async name => {
    const defs = await call(comfyOrigin + '/object_info/' + name, {}, 8000)
    const node = builtIn.safeParse(defs?.[name])
    if (!node.success) throw Error('Use the built-in ComfyUI node ' + name + '. Update ComfyUI and try again.')
    const field = loaders[name]
    if (!field) return
    const options = key => {
      const values = node.data.input?.required[key]
      return Array.isArray(values?.[0]) ? values[0] : values?.[1]?.options
    }
    const files = options(field)
    for (const { inputs } of nodes.filter(node => node.class_type === name)) {
      if (!checkpointName(inputs[field]) || !Array.isArray(files) || !files.includes(inputs[field]))
        throw Error('A model file is missing. Refresh the local models and choose an installed model.')
      if (name === 'CLIPLoader' && !options('type')?.includes(inputs.type))
        throw Error('Update ComfyUI to use this text encoder.')
    }
  }))
}
