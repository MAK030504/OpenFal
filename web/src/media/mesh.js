import { depthEngine } from './depth.js'
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  HemisphereLight,
  DirectionalLight,
  Box3,
  Vector3,
  LoadingManager,
  AnimationMixer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { checkGlb, relief } from './geometry.js'
import { landscape } from '../landscape.js'
import { download } from '../console/store.js'
import { readResult } from './bridge.js'
import { openModel } from '../gallery.js'
import { editHistory, projectPicker } from './projects.js'

export const meshTool = { contract: 1, version: '1.0.0', mount }
function release(obj) {
  obj?.traverse((child) => {
    child.geometry?.dispose()
    for (const m of [child.material].flat().filter(Boolean)) {
      for (const v of Object.values(m))
        if (v?.isTexture) {
          v.source?.data?.close?.()
          v.dispose()
        }
      m.dispose()
    }
  })
}
async function parse(blob) {
  const bytes = await blob.arrayBuffer()
  checkGlb(bytes)
  const manager = new LoadingManager()
  manager.setURLModifier((url) => {
    if (!url.startsWith('blob:')) throw Error('External model resources are disabled.')
    return url
  })
  return new GLTFLoader(manager).parseAsync(bytes, '')
}
function mount({ $, out, controls, run, status, describe, action, input, depthModel = depthEngine }) {
  controls.innerHTML = `<label>Image or GLB<input type="file" accept=".glb,model/gltf-binary,image/png,image/jpeg,image/webp"></label>
 <p>Drop a file here. Lighter parts of a picture rise above darker ones. For a complete object, open Trellis with your own key.</p>
 <small data-origin></small>
 <img class="mf-photo" alt="Source image" hidden>
 <div class="mf-bars"><button data-depth disabled>Estimate AI depth</button><button data-map hidden>Save depth PNG</button></div>
 <small>Depth Anything V2 Small · 27 MB on first use. Measures the visible surface only.</small>
 <details open><summary>View and depth</summary><label data-relief>Relief depth <output></output><input type="range" value=".54" min="0" max="1.5" step=".02"></label>
 <div class="mf-bars"><label><input type="checkbox" data-wire> Wireframe</label><label><input type="checkbox" data-rotate> Auto rotate</label></div>
 <label data-animations hidden>Animation<select></select></label>
 <small>Save a snapshot to capture the view. Wireframe and rotation only affect the preview.</small></details>`
  out.innerHTML =
    '<div class="mf-board"></div><div class="mf-bars"><button data-undo disabled>Undo</button><button data-redo disabled>Redo</button><button data-home disabled>Reset camera</button><button data-glb disabled>Download GLB</button><button data-shot disabled>Snapshot PNG</button></div>'
  $('[data-hosted]').textContent = 'Open Trellis ↗'
  $('[data-info]').textContent = 'PNG, JPEG or WebP up to 10 MiB · Self-contained GLB up to 64 MiB'
  const board = $('.mf-board'),
    slider = $('[type=range]'),
    wire = $('[data-wire]'),
    rotate = $('[data-rotate]'),
    pic = $('.mf-photo'),
    animations = $('[data-animations] select')
  let renderer
  try {
    renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
  } catch {
    throw Error('3D preview needs graphics acceleration. Enable it in your browser or try another device.')
  }
  renderer.setClearColor(0xf7f7f7)
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  renderer.domElement.setAttribute('aria-label', '3D preview. Drag to rotate and pinch to zoom.')
  board.append(renderer.domElement)
  const scene = new Scene(),
    camera = new PerspectiveCamera(40, 1, 0.001, 5000),
    orbit = new OrbitControls(camera, renderer.domElement)
  const light = new DirectionalLight(0xffffff, 2.3)
  light.position.set(-2, 4, 3)
  scene.add(new HemisphereLight(0xffffff, 0xddddff, 1.9), light)
  let measurement,
    object,
    photo,
    source,
    original,
    frame,
    dead = false,
    mixer,
    clips = [],
    last = 0,
    dirty = true,
    changes,
    historySession,
    details
  function resize() {
    const { clientWidth: w, clientHeight: h } = board
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(board)
  resize()
  orbit.addEventListener('change', () => (dirty = true))
  function draw(time) {
    if (dead) return
    frame = requestAnimationFrame(draw)
    const seconds = Math.min(0.1, (time - last) / 1000)
    last = time
    if (!board.clientWidth || document.hidden) return
    if (orbit.autoRotate) orbit.update(seconds)
    if (mixer && animations.value !== '') {
      mixer.update(seconds)
      dirty = true
    }
    if (dirty) {
      renderer.render(scene, camera)
      dirty = false
    }
  }
  function home() {
    if (!object) return
    const box = new Box3().setFromObject(object),
      focus = box.getCenter(new Vector3()),
      sz = box.getSize(new Vector3())
    const radius = Math.max(0.001, sz.length() * 0.5)
    orbit.target.copy(focus)
    camera.position
      .copy(focus)
      .add(
        new Vector3(photo ? 0.35 : 0.6, 0.38, 1)
          .normalize()
          .multiplyScalar((radius * 2.85) / Math.min(1, camera.aspect)),
      )
    camera.near = radius / 200
    camera.far = radius * 80
    camera.updateProjectionMatrix()
    orbit.minDistance = radius * 0.12
    orbit.maxDistance = radius * 16
    orbit.update()
    dirty = true
  }
  const updateWire = () => {
    object?.traverse((child) => {
      for (const m of [child.material].flat().filter(Boolean)) m.wireframe = wire.checked
    })
    dirty = true
  }
  const view = () => ({
    x: camera.position.x, y: camera.position.y, z: camera.position.z,
    targetX: orbit.target.x, targetY: orbit.target.y, targetZ: orbit.target.z,
    depth: slider.value, wire: wire.checked, rotate: rotate.checked,
    animation: animations.value, measurement,
  })
  const commit = () => {
    changes?.commit(view())
    describeView()
  }
  function describeView() {
    const { measurement: map, ...settings } = view()
    describe({ ...details, view: settings, ...(map && { depthMap: [map.w, map.h] }) })
  }
  orbit.addEventListener('end', commit)
  wire.onchange = () => {
    updateWire()
    commit()
  }
  rotate.onchange = () => {
    orbit.autoRotate = rotate.checked
    commit()
  }
  function playClip(time = 0) {
    mixer?.stopAllAction()
    if (animations.value !== '') {
      mixer.clipAction(clips[Number(animations.value)]).play()
      mixer.setTime(time)
    }
    dirty = true
  }
  animations.onchange = () => {
    playClip()
    commit()
  }
  function apply(value) {
    const rebuild = photo && (measurement !== value.measurement || slider.value !== value.depth)
    measurement = value.measurement
    $('[data-map]').hidden = !measurement
    slider.value = value.depth
    wire.checked = value.wire
    rotate.checked = value.rotate
    if (rebuild) depth(false)
    orbit.autoRotate = false
    camera.position.set(value.x, value.y, value.z)
    orbit.target.set(value.targetX, value.targetY, value.targetZ)
    orbit.update()
    orbit.autoRotate = value.rotate
    animations.value = value.animation
    playClip()
    updateWire()
    describeView()
  }
  $('[data-home]').onclick = () => {
    home()
    commit()
  }
  function replace(next, data, fit = true) {
    if (dead) {
      release(next)
      return
    }
    if (object) {
      scene.remove(object)
      release(object)
    }
    object = next
    scene.add(object)
    let triangles = 0
    object.traverse((c) => {
      if (c.isMesh)
        triangles += Math.floor((c.geometry.index?.count || c.geometry.attributes.position?.count || 0) / 3)
    })
    details = { ...data, triangles }
    status(triangles.toLocaleString() + ' triangles · Drag to orbit · Scroll or pinch to zoom')
    updateWire()
    if (fit) home()
    describeView()
  }
  function depth(fit) {
    $('output').textContent = slider.value
    if (photo)
      replace(
        relief(photo, slider.valueAsNumber, measurement),
        {
          type: measurement ? 'Depth Anything V2 Small' : 'Image relief',
          depth: slider.valueAsNumber,
          width: photo.width,
          height: photo.height,
        },
        fit,
      )
  }
  $('[data-depth]').onclick = () =>
    action(async (signal) => {
      if (!photo) throw Error('Open a photograph first.')
      if (depthModel.contract !== 1 || !depthModel.version) throw Error('Incompatible depth model')
      status('Loading and verifying the depth model…')
      const result = await depthModel.run(photo, signal, status)
      if (signal.aborted) return
      measurement = result
      $('[data-map]').hidden = false
      depth(false)
      commit()
      const done = 'Measured depth · ' + result.w + ' × ' + result.h + ' · Ready for GLB export'
      status(result.storageWarning ? done + '. ' + result.storageWarning : done)
    })
  $('[data-map]').onclick = () => {
    if (!measurement) return
    const { w, h, pixels } = measurement
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d'),
      image = ctx.createImageData(w, h)
    pixels.forEach((v, i) => image.data.set([v, v, v, 255], 4 * i))
    ctx.putImageData(image, 0, 0)
    canvas.toBlob((file) => {
      if (file && !dead) download(file, 'depth.png')
      else if (!dead) status('Could not save the depth map. Try the export again.')
    })
  }
  slider.oninput = () => depth(false)
  slider.onchange = commit
  const clearName = projectPicker({
    root: controls, tool: 'mesh', action, status,
    snapshot: () => object && ({
      blob: source || original,
      origin: $('[data-origin]').textContent,
      history: { ...changes.snapshot(), value: view() },
      expanded: $('details').open,
      time: mixer?.time || 0,
    }),
    restore: (saved, signal) => load(saved.blob, signal, saved),
  })
  function begin() {
    mixer?.stopAllAction()
    measurement = null
    slider.value = '.54'
    wire.checked = rotate.checked = orbit.autoRotate = false
  }
  async function load(blob, signal, saved, origin) {
    if (!blob.size || blob.size > 64 * 1024 * 1024) throw Error('Choose a nonempty file up to 64 MiB.')
    status('Reading file…')
    if (/^image\/(png|jpeg|webp)$/.test(blob.type)) {
      if (blob.size > 10 * 1024 * 1024) throw Error('Choose a photo up to 10 MiB.')
      const bitmap = await createImageBitmap(blob).catch(() => {
        throw Error('Could not read this picture. Try another PNG, JPEG or WebP.')
      })
      if (signal.aborted) {
        bitmap.close()
        return
      }
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
      begin()
      photo = canvas
      source = blob
      original = null
      clips = []
      mixer = null
      pic.src = canvas.toDataURL('image/jpeg', 0.9)
      pic.hidden = false
      slider.disabled = false
      depth(true)
    } else {
      const gltf = await parse(blob)
      if (signal.aborted) {
        release(gltf.scene)
        return
      }
      const bounds = new Box3().setFromObject(gltf.scene)
      if (bounds.isEmpty() || !Number.isFinite(bounds.getSize(new Vector3()).length())) {
        release(gltf.scene)
        throw Error('No visible geometry found.')
      }
      begin()
      photo = source = null
      original = blob
      pic.hidden = true
      slider.disabled = true
      clips = gltf.animations
      mixer = clips.length ? new AnimationMixer(gltf.scene) : null
      replace(gltf.scene, { type: 'Binary glTF', bytes: blob.size, animations: clips.length })
    }
    $('[data-depth]').disabled = !photo
    $('[data-relief]').hidden = !photo
    $('[data-origin]').textContent = saved?.origin || origin || blob.name || 'Imported file'
    $('[data-glb]').textContent = original ? 'Download original GLB' : 'Download GLB'
    for (const selector of ['[data-glb]', '[data-shot]', '[data-home]']) $(selector).disabled = false
    $('[data-map]').hidden = true
    $('[data-animations]').hidden = !clips.length
    animations.replaceChildren(
      new Option('Off', ''),
      ...clips.map((clip, i) => new Option(clip.name || 'Clip ' + (i + 1), i)),
    )
    $('details').open = saved?.expanded ?? true
    historySession?.abort()
    historySession = new AbortController()
    changes = editHistory({
      initial: view(),
      saved: saved?.history,
      apply,
      toolbar: out,
      signal: historySession.signal,
    })
    if (saved) playClip(saved.time)
    else clearName()
    describeView()
  }
  const file = $('[type=file]')
  file.onchange = () => {
    const f = file.files[0]
    if (f) action((signal) => load(f, signal))
    file.value = ''
  }
  for (const el of [controls, board]) {
    el.ondragover = (e) => e.preventDefault()
    el.ondrop = (e) => {
      e.preventDefault()
      const blob = e.dataTransfer.files[0]
      if (blob) action((signal) => load(blob, signal))
    }
  }
  run.onclick = () => file.click()
  $('[data-shot]').onclick = () => {
    if (!object) return
    renderer.render(scene, camera)
    renderer.domElement.toBlob((blob) => {
      if (!dead && blob) download(blob, 'openfal-view.png')
      else if (!dead) status('Could not capture the view. Reset the camera and try again.')
    })
  }
  $('[data-glb]').onclick = () =>
    action(async (signal) => {
      if (!object) throw Error('Open a model first.')
      if (original) return download(original, 'model.glb')
      // The wireframe overlay is a viewer aid. Export triangles with their
      // texture even if that overlay is on, plus the current camera.
      const surface = relief(photo, slider.valueAsNumber, measurement)
      try {
        const bytes = await new GLTFExporter().parseAsync([surface, camera.clone()], { binary: true })
        if (!signal.aborted) download(new Blob([bytes], { type: 'model/gltf-binary' }), 'openfal-relief.glb')
      } finally {
        release(surface)
      }
    })
  $('[data-hosted]').onclick = (e) => {
    e.preventDefault()
    if (!source) return openModel('fal-ai/trellis', {})
    const reader = new FileReader()
    reader.onerror = () => status('Could not attach this picture. Choose a different file and try again.')
    reader.onload = () => {
      if (!dead) openModel('fal-ai/trellis', { image_url: reader.result })
    }
    reader.readAsDataURL(source)
  }
  const reset = () =>
    action(async (signal) => {
      await load(
        await (
          await fetch(landscape({ prompt: 'Sunset on a mountain lake', seed: 500, width: 768, height: 512 }))
        ).blob(),
        signal,
        undefined,
        'Example · Sunset on a mountain lake',
      )
    })
  $('[data-reset]').onclick = reset
  draw(0)
  if (input?.url)
    action(async (signal) => {
      status('Reading model…')
      await load(await readResult(input.url, signal), signal)
    })
  else if (input?.blob) action((signal) => load(input.blob, signal))
  else reset()
  return () => {
    dead = true
    historySession?.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
    orbit.dispose()
    mixer?.stopAllAction()
    release(object)
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
