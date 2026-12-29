import { PlaneGeometry, Mesh, MeshStandardMaterial, CanvasTexture, DoubleSide, SRGBColorSpace } from 'three'
export function checkGlb(bytes) {
  const view = new DataView(bytes)
  if (
    bytes.byteLength < 24 ||
    view.getUint32(0, true) !== 0x46546c67 ||
    view.getUint32(4, true) !== 2 ||
    view.getUint32(8, true) !== bytes.byteLength ||
    view.getUint32(16, true) !== 0x4e4f534a
  )
    throw Error('Select a binary glTF 2.0 (.glb) file.')
  const length = view.getUint32(12, true)
  if (!length || length > 8 * 1024 * 1024 || length > bytes.byteLength - 20)
    throw Error('Invalid or oversized GLB header.')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)))
  if ([...(json.buffers || []), ...(json.images || [])].some((x) => x.uri != null))
    throw Error('Use a self-contained GLB with embedded files.')
  if ((json.nodes?.length || 0) > 5000 || (json.accessors || []).reduce((n, a) => n + a.count, 0) > 12000000)
    throw Error('Choose a smaller mesh.')
  return json
}
function segments({ width, height }) {
  const scale = 144 / Math.max(width, height)
  return [Math.round(width * scale) || 1, Math.round(height * scale) || 1]
}
export function relief(canvas, amount, depth) {
  const { width: w, height: h } = canvas
  const [sx, sy] = segments(canvas)
  const geometry = new PlaneGeometry((3 * w) / Math.max(w, h), (3 * h) / Math.max(w, h), sx, sy)
  shapeRelief(geometry, canvas, amount, depth)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return new Mesh(geometry, new MeshStandardMaterial({ map, side: DoubleSide, roughness: 1 }))
}
// Reuse the same vertices while dragging the depth control in the viewer.
export function shapeRelief(geometry, canvas, amount, depth) {
  const { width: w, height: h } = canvas
  const [sx, sy] = segments(canvas)
  const p = geometry.attributes.position
  const pixels = depth ? null : canvas.getContext('2d').getImageData(0, 0, w, h).data
  for (let j = 0; j <= sy; j++)
    for (let i = 0; i <= sx; i++) {
      const k = 4 * (Math.round((i * (w - 1)) / sx) + w * Math.round((j * (h - 1)) / sy))
      const light = depth
        ? depth.pixels[
            Math.round((i * (depth.w - 1)) / sx) + Math.round((j * (depth.h - 1)) / sy) * depth.w
          ] / 255
        : (0.2126 * pixels[k] + 0.7152 * pixels[k + 1] + 0.0722 * pixels[k + 2]) / 255
      p.setZ(j * (sx + 1) + i, (light - 0.5) * amount)
    }
  p.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}
