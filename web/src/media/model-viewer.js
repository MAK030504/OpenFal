import { ModelViewerElement } from '@google/model-viewer/lib/model-viewer.js'
import { $scene, $renderer } from '@google/model-viewer/lib/model-viewer-base.js'
import { $controls } from '@google/model-viewer/lib/features/controls.js'
import { Spherical, Vector3 } from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { clone as cloneScene } from 'three/addons/utils/SkeletonUtils.js'
import { checkGlb, relief, shapeRelief } from './geometry.js'
import { textures } from './object.js'

// Each source has a private, short-lived URL. Don't keep discarded scenes in GPU memory.
ModelViewerElement.modelCacheSize = 0
ModelViewerElement.mapURLs((url) => {
  if (!url.startsWith('blob:')) throw Error('Use a GLB with all textures embedded.')
  return url
})

const binary = (bytes) => new Blob([bytes], { type: 'model/gltf-binary' })

async function localSource(blob, photo, depth, measurement) {
  if (photo) {
    const surface = relief(photo, depth, measurement)
    try {
      return binary(await new GLTFExporter().parseAsync(surface, { binary: true }))
    } finally {
      surface.geometry.dispose()
      surface.material.map.dispose()
      surface.material.dispose()
    }
  }
  // Reject external references before the loader sees the file. The component's
  // optional compression decoders would otherwise be fetched from a CDN.
  const json = checkGlb(await blob.arrayBuffer())
  const extensions = [...(json.extensionsUsed || []), ...(json.extensionsRequired || [])]
  if (extensions.some((key) => ['KHR_draco_mesh_compression', 'KHR_texture_basisu', 'EXT_meshopt_compression'].includes(key)) ||
      json.images?.some((image) => image.mimeType === 'image/ktx2') ||
      json.textures?.some((texture) => texture.extensions?.KHR_texture_basisu))
    throw Error('Export an uncompressed GLB with embedded PNG or JPEG textures and open it here.')
  return blob
}

function loadElement(element, board, url, signal) {
  const listeners = new AbortController()
  const options = { signal: listeners.signal }
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), options)
    element.addEventListener('load', resolve, options)
    element.addEventListener('error', () => {
      reject(Error('This model could not open. Try an uncompressed GLB with embedded images.'))
    }, options)
    element.src = url
    board.append(element)
  }).finally(() => listeners.abort())
}

export function supportsPreview() {
  return new ModelViewerElement()[$renderer].canRender
}

// Keep the previous viewer in place until the replacement has loaded successfully.
export async function openModelView(board, { blob, photo, depth, measurement, signal, onMove }) {
  const source = await localSource(blob, photo, depth, measurement)
  signal.throwIfAborted()
  const element = new ModelViewerElement()
  Object.assign(element, {
    alt: '3D preview. Drag to rotate and pinch to zoom.',
    loading: 'eager',
    interactionPrompt: 'none',
    cameraControls: true,
    interpolationDecay: 0,
    cameraOrbit: photo ? '19deg 70deg 105%' : '31deg 70deg 105%',
    minCameraOrbit: 'auto auto 2%',
    maxCameraOrbit: 'auto auto 800%',
    minFieldOfView: '20deg',
    maxFieldOfView: '90deg',
    fieldOfView: '40deg',
    autoRotateDelay: 0,
    animationCrossfadeDuration: 0,
  })
  element.style.cssText = 'display:block;position:absolute;inset:0;width:100%;height:100%;opacity:0;--progress-bar-color:var(--accent)'
  const url = URL.createObjectURL(source)
  try {
    await loadElement(element, board, url, signal)
    signal.throwIfAborted()
    const view = connect(element, photo, onMove)
    element.style.opacity = '1'
    return view
  } catch (error) {
    element.src = null
    element.remove()
    throw error
  } finally {
    URL.revokeObjectURL(url)
  }
}

function connect(element, photo, onMove) {
  // model-viewer 4.4's scene and controls are accessed only in this adapter.
  // The project format uses absolute camera coordinates, including older saves.
  const scene = element[$scene]
  const controls = element[$controls]
  const { scene: model, animations } = scene.currentGLTF
  const bounds = scene.boundingBox
  if (bounds.isEmpty() || !Number.isFinite(bounds.getSize(new Vector3()).length()))
    throw Error('No visible geometry found. Open another model.')

  let triangles = 0, surface, savedCamera, timer
  model.traverse((node) => {
    if (node.isPerspectiveCamera && node.userData.openfalView === 1) savedCamera = node
    if (!node.isMesh) return
    surface = node.geometry
    triangles += Math.floor((surface.index?.count || surface.attributes.position?.count || 0) / 3)
  })
  savedCamera?.removeFromParent()
  const homeTarget = bounds.getCenter(new Vector3())
  const homeOrbit = controls.getCameraSpherical()
  const homePosition = new Vector3().setFromSpherical(homeOrbit).add(homeTarget)
  const home = { target: homeTarget.toArray(), position: homePosition.toArray(), fov: 40 }

  function read() {
    const target = new Vector3().copy(element.getCameraTarget())
    const orbit = controls.getCameraSpherical()
    orbit.theta -= element.turntableRotation
    const position = new Vector3().setFromSpherical(orbit).add(target)
    const fov = Number(element.getFieldOfView().toFixed(8))
    return { position: position.toArray(), target: target.toArray(), fov }
  }
  function setAngle(fov) {
    controls.changeSource = 'none'
    controls.setFieldOfView(fov)
    controls.jumpToGoal()
    scene.queueRender()
  }
  function restore({ target, position, fov }) {
    clearTimeout(timer)
    const orbit = new Spherical().setFromVector3(
      new Vector3().fromArray(position).sub(new Vector3().fromArray(target)),
    )
    element.resetTurntableRotation()
    scene.setTarget(...target)
    scene.jumpToGoal()
    controls.setOrbit(orbit.theta, orbit.phi, orbit.radius)
    setAngle(fov)
    element.jumpCameraToGoal()
  }
  const target = savedCamera?.userData.target
  if (Array.isArray(target) && target.length === 3 && target.every(Number.isFinite) &&
      savedCamera.fov >= 20 && savedCamera.fov <= 90)
    restore({ target, position: savedCamera.position.toArray(), fov: savedCamera.fov })
  else restore(home)

  // Finish a drag before the next edit can reach the history. Wheel and key
  // events have no pointer release, so let a short burst form one edit.
  const pointers = new Set()
  const pressed = (event) => {
    clearTimeout(timer)
    pointers.add(event.pointerId)
  }
  const released = (event) => {
    if (!pointers.delete(event.pointerId) || pointers.size || controls.changeSource !== 'user-interaction') return
    clearTimeout(timer)
    controls.changeSource = 'none'
    controls.jumpToGoal()
    scene.jumpToGoal()
    element.jumpCameraToGoal()
    onMove(element.getFieldOfView())
  }
  const moved = ({ detail }) => {
    if (pointers.size || detail.source !== 'user-interaction') return
    clearTimeout(timer)
    timer = setTimeout(() => onMove(element.getFieldOfView()), 150)
  }
  element.addEventListener('pointerdown', pressed, true)
  element.addEventListener('pointerup', released, true)
  element.addEventListener('pointercancel', released, true)
  element.addEventListener('camera-change', moved)
  return {
    triangles,
    maps: photo ? [{ label: 'Color', image: photo }] : textures(model),
    clips: element.availableAnimations,
    read, restore, setAngle,
    home: () => restore(home),
    get time() { return element.currentTime },
    setDepth(amount, measurement) {
      shapeRelief(surface, photo, amount, measurement)
      scene.updateBoundingBox()
      scene.queueRender()
    },
    wireframe(value) {
      model.traverse((node) => {
        for (const material of [node.material].flat().filter(Boolean)) material.wireframe = value
      })
      scene.queueRender()
    },
    rotate(value) { element.autoRotate = value },
    play(index, time = 0) {
      if (index === '') {
        element.pause()
        scene.stopAnimation()
        scene.queueRender()
      } else {
        element.animationName = element.availableAnimations[Number(index)]
        element.play()
        element.currentTime = time
      }
    },
    snapshot: () => element.toBlob({ mimeType: 'image/png' }),
    async exportGlb() {
      const state = read()
      const camera = scene.camera.clone()
      camera.name = 'OpenFal view'
      camera.userData = { openfalView: 1, target: state.target }
      camera.position.fromArray(state.position)
      camera.lookAt(...state.target)
      camera.fov = state.fov
      // The exporter turns wireframes into lines. Export filled triangles without
      // toggling the live preview or losing the imported skeleton and clips.
      const copy = cloneScene(model)
      copy.traverse((node) => {
        if (!node.material) return
        const filled = (m) => Object.assign(m.clone(), { wireframe: false })
        node.material = Array.isArray(node.material) ? node.material.map(filled) : filled(node.material)
      })
      copy.add(camera)
      return binary(await new GLTFExporter().parseAsync(copy, {
        binary: true, animations, onlyVisible: false,
      }))
    },
    dispose() {
      clearTimeout(timer)
      element.removeEventListener('pointerdown', pressed, true)
      element.removeEventListener('pointerup', released, true)
      element.removeEventListener('pointercancel', released, true)
      element.removeEventListener('camera-change', moved)
      element.pause()
      element.src = null
      element.remove()
    },
  }
}
