import { graphlib } from '@dagrejs/dagre'
import { fieldSpec, validateInput } from '../models/schema.js'
import { parameters } from '../sandbox/engine.js'
import { kinds, plan, readGraph } from './graph.js'

const slug = /^[a-z0-9_-]{1,128}$/i
const app = /^[a-z0-9_-]+(?:\/[a-z0-9_-][a-z0-9_.-]*)+$/i
const record = (value) => value && typeof value === 'object' && !Array.isArray(value)

export function address(value) {
  const path = value.trim().replace(/^https:\/\/fal\.run\//, '').replace(/^workflows\//, '')
  const parts = path.split('/')
  if (parts.length !== 2 || !parts.every((part) => slug.test(part)))
    throw Error('Enter the owner and name, for example team/demo.')
  return { username: parts[0], workflow_name: parts[1] }
}

export function inputFields(contents) {
  const input = contents?.schema?.input || {}
  return input.type === 'object' && record(input.properties) ? input.properties : input
}

// Use the same model fields as the canvas. Reject unsupported ports without
// silently dropping a local effect, uploading media or changing an endpoint.
export async function toHosted(raw, schema, asset) {
  const graph = readGraph(raw)
  const name = graph.name.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'project'
  const contents = { name, version: '1.0.0', nodes: {}, output: {}, schema: { input: {}, output: {} } }
  const paths = new Map(), inputs = {}
  for (const { node, source, frames } of plan(graph)) {
    const { type, model, id, x, y } = node
    const kind = kinds[type]
    if (type === 'prompt' || type === 'asset') {
      const key = (type === 'asset' ? 'image_' : 'prompt_') + id
      contents.schema.input[key] = { type: 'string' }
      if (type === 'asset' && node.model && asset) {
        const image = await asset(node.model)
        if (!/^data:image\/(png|jpeg|webp);base64,/i.test(image?.data))
          throw Error('Choose a saved image on the canvas before converting it.')
        inputs[key] = image.data
      } else inputs[key] = type === 'asset' ? '' : node.prompt
      paths.set(id, '$input.' + key)
      continue
    }
    if (type === 'output' || type === 'videoOutput') {
      const key = 'output_' + id
      contents.output[key] = paths.get(source)
      contents.schema.output[key] = { type: 'string' }
      continue
    }
    if (type !== 'fal' && kind.provider !== 'fal')
      throw Error('Keep ' + kind.title + ' in the local editor. Only fal steps, prompts and image inputs can be published here.')
    if (!model) throw Error('Select a model before exporting this step.')
    const definition = await schema.load(model)
    const mode = kind.category || 'text-to-image'
    if (definition.category && definition.category !== mode)
      throw Error('The model category changed. Check ' + model + ' in Playground.')
    const { input } = parameters(definition.input, {
      prompt: paths.get(source), mode, images: frames.map((frame) => paths.get(frame)),
      seed: node.seed, ratio: node.ratio || (type === 'fal' ? '3:2' : '1:1'),
    })
    const key = 'node_' + id
    const depends = [...new Set([source, ...frames].map((n) => paths.get(n).split('.')[0].slice(1)))]
    contents.nodes[key] = { id: key, type: 'run', app: model, input, depends, metadata: { position: { x, y } } }
    const output = definition.output?.properties || {}
    const field = kind.out === 'image' ? 'image' : 'video'
    const list = fieldSpec(output[field + 's'] || {})
    if (fieldSpec(list.items || {}).properties?.url) paths.set(id, '$' + key + '.' + field + 's.0.url')
    else if (fieldSpec(output[field] || {}).properties?.url) paths.set(id, '$' + key + '.' + field + '.url')
    else throw Error('No matching ' + field + ' output for ' + model + '. Keep this graph in the local editor.')
  }
  return { body: hostedBody({ name, title: graph.name, contents }), inputs }
}

// A workflow schema can be a field map or a complete JSON schema. In either
// case validate the *run* values separately from the definition sent on create.
export function runInput(contents, values) {
  const declared = contents?.schema?.input
  const fields = inputFields(contents)
  const schema = declared?.type === 'object' && record(declared.properties)
    ? declared
    : { type: 'object', properties: fields }
  const input = validateInput(schema, values)
  for (const { parent, key } of references([contents.nodes, contents.output])) {
    if (parent !== 'input') continue
    if (!Object.hasOwn(input, key) || input[key] === '')
      throw Error('Enter a value for ' + key + ' before running.')
  }
  return input
}

function* references(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) yield* references(child)
  } else if (typeof value === 'string') {
    const ref = /^\$([a-z0-9_-]+)\.(.+)$/i.exec(value)
    if (ref) yield { parent: ref[1], key: ref[2].split('.')[0], value }
  }
}

function checkFallback(fallback) {
  if (!app.test(fallback?.endpoint) || !record(fallback.input) ||
    (fallback.on !== undefined && (!Array.isArray(fallback.on) || !fallback.on.length ||
      fallback.on.some((reason) => !['server_error', 'policy'].includes(reason)))))
    throw Error('Check the backup model, its inputs and its failure triggers.')
}
export function hostedBody(raw) {
  const doc = raw?.workflow || raw
  const { name, title, contents } = doc || {}
  if (typeof name !== 'string' || !slug.test(name) || typeof title !== 'string' || !title.trim() || title.length > 256)
    throw Error('Give your workflow a title and a short name with letters, numbers, dashes or underscores.')
  if (!record(contents?.nodes) || !Object.keys(contents.nodes).length ||
    !record(contents.output) || !Object.keys(contents.output).length ||
    typeof contents.version !== 'string' || typeof contents.name !== 'string' ||
    !record(contents.schema?.input) || !record(contents.schema.output))
    throw Error('Open a fal workflow with steps, input fields and a final output.')
  const graph = new graphlib.Graph({ directed: true })
  graph.setNode('input')
  for (const [key, node] of Object.entries(contents.nodes)) {
    if (!slug.test(key) || ['__proto__', 'prototype', 'constructor'].includes(key) ||
      !record(node) || node.id !== key || !Array.isArray(node.depends ?? []) ||
      (node.type === 'run' && (!app.test(node.app) || !record(node.input))))
      throw Error('Check the settings for step ' + key + '.')
    graph.setNode(key)
    for (const parent of node.depends || []) {
      if (typeof parent !== 'string' || (parent !== 'input' && !Object.hasOwn(contents.nodes, parent)))
        throw Error('Missing dependency for step ' + key + '.')
      graph.setEdge(parent, key)
    }
    const backups = node.config?.fallbacks
    if (backups !== undefined) {
      if (!Array.isArray(backups) || backups.length > 1) throw Error('Choose at most one backup per step.')
      if (backups.length) checkFallback(backups[0])
    }
  }
  // References also express dependencies. A dangling backup can otherwise
  // fail only after the primary has already incurred charges.
  for (const [key, node] of Object.entries(contents.nodes)) {
    const data = [node.input, node.config?.fallbacks?.[0]?.input]
    for (const { parent, key: field, value } of references(data)) {
      if (!graph.hasNode(parent)) throw Error('Missing dependency for step ' + key + '.')
      if (parent === 'input' && !Object.hasOwn(inputFields(contents), field))
        throw Error('Unknown workflow input ' + value + '.')
      graph.setEdge(parent, key)
    }
  }
  if (!graphlib.alg.isAcyclic(graph)) throw Error('Remove the loop in the workflow connections.')
  for (const ref of Object.values(contents.output)) {
    if (typeof ref !== 'string' || !/^\$[a-z0-9_-]+\..+$/i.test(ref) ||
      !graph.hasNode(ref.slice(1).split('.')[0]))
      throw Error('Each final output must reference a connected step.')
  }
  return { name, title, contents, is_public: doc.is_public === true }
}

export function withFallback(contents, step, backup) {
  const next = structuredClone(contents)
  const node = Object.hasOwn(next.nodes, step) && next.nodes[step]
  if (node?.type !== 'run') throw Error('Choose a model step for this backup.')
  if (backup) {
    checkFallback(backup)
    node.config = { ...node.config, fallbacks: [backup] }
  } else if (node.config) delete node.config.fallbacks
  return next
}
