import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'
import { fileData } from '../console/file-data.js'
import { plan, readGraph } from './graph.js'

const limit = 64 * 1024 * 1024
const referenceLimit = 8 * 1024 * 1024
const mimeTypes = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' }
const sizeError = 'The project is too large. Export JSON and download large outputs separately.'
const archiveError = 'Choose a ZIP exported by OpenFal with its original reference images.'
const extensions = { 'audio/wav': 'wav', 'video/webm': 'webm', 'video/mp4': 'mp4' }

async function hash(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}
function imageFile(data) {
  const match = /^data:image\/(png|jpeg|webp);base64,/.exec(data)
  if (!match) throw Error('Choose a saved PNG, JPEG or WebP reference.')
  const bytes = Uint8Array.from(atob(data.slice(match[0].length)), (c) => c.charCodeAt(0))
  return { bytes, extension: match[1] }
}

// Graph JSON remains a small portable preset. The opt-in archive carries the
// referenced pixels and current outputs without serializing the editor or runner.
export async function projectZip(snapshot, find, results = []) {
  const graph = readGraph(snapshot)
  plan(graph)
  const files = Object.create(null)
  let total = 0
  function put(name, bytes) {
    total += bytes.length
    if (total > limit - 65536) throw Error(sizeError)
    files[name] = bytes
  }
  const names = new Map()
  const references = []
  for (const node of graph.nodes) {
    if (node.type !== 'asset') continue
    if (!names.has(node.model)) {
      const asset = node.model && (await find(node.model))
      if (!asset) throw Error('Choose an available saved image before packing this project.')
      const { bytes, extension } = imageFile(asset.data)
      if (bytes.length > referenceLimit) throw Error('Each reference image must be 8 MB or smaller.')
      const path = 'inputs/' + node.id + '.' + extension
      put(path, bytes)
      names.set(node.model, path)
      references.push({ path, sha256: await hash(bytes) })
    }
    node.model = names.get(node.model)
  }
  for (const { node, image, audio, video } of results) {
    const media = audio || video
    if (media && !Object.hasOwn(extensions, media.type)) throw Error('Unsupported media type.')
    const { bytes, extension } = media
      ? { bytes: new Uint8Array(await media.arrayBuffer()), extension: extensions[media.type] }
      : imageFile(image)
    put('outputs/' + node.id + '.' + extension, bytes)
  }
  put('project.json', strToU8(JSON.stringify({ version: 1, graph, references }, null, 2)))
  return new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' })
}

export async function readProject(bytes, decode = fileData) {
  if (bytes.length > limit) throw Error(sizeError)
  const seen = new Set()
  let total = 0
  let files, meta
  try {
    files = unzipSync(bytes, {
      filter: ({ name, compression, size, originalSize }) => {
        if (
          compression !== 0 ||
          size !== originalSize ||
          seen.has(name) ||
          seen.size >= 65 ||
          !/^(?:project\.json|inputs\/[1-9]\d*\.(?:png|jpeg|webp)|outputs\/[1-9]\d*\.(?:png|jpeg|webp|mp4|webm|wav))$/.test(
            name,
          )
        )
          throw Error()
        seen.add(name)
        total += size
        if (
          total > limit ||
          size > (name === 'project.json' ? 512000 : name.startsWith('inputs/') ? referenceLimit : limit)
        )
          throw Error()
        // Exported outputs are for the person opening the ZIP. Never execute,
        // import, or seed the run cache with media from an untrusted archive.
        return !name.startsWith('outputs/')
      },
    })
    meta = JSON.parse(strFromU8(files['project.json']))
  } catch {
    throw Error(archiveError)
  }
  if (meta?.version !== 1 || !Array.isArray(meta.references) || meta.references.length > 32)
    throw Error(archiveError)
  const graph = readGraph(meta.graph)
  plan(graph)
  const used = new Set(graph.nodes.filter((n) => n.type === 'asset').map((n) => n.model))
  if (used.size !== meta.references.length || used.size !== Object.keys(files).length - 1)
    throw Error(archiveError)
  const images = []
  for (const ref of meta.references) {
    const path = ref?.path
    if (
      typeof path !== 'string' ||
      !path.startsWith('inputs/') ||
      !used.delete(path) ||
      !Object.hasOwn(files, path)
    )
      throw Error(archiveError)
    if ((await hash(files[path])) !== ref.sha256)
      throw Error('A reference image changed. Export the project again.')
    const name = path.split('/')[1]
    const file = new File([files[path]], name, { type: mimeTypes[name.split('.')[1]] })
    const data = await decode(file)
    const id = crypto.randomUUID()
    images.push({ id, at: Date.now(), name: graph.name + ' · ' + name, folder: 'Workflows', data, tags: '' })
    for (const node of graph.nodes) if (node.type === 'asset' && node.model === path) node.model = id
  }
  return { graph, images }
}
