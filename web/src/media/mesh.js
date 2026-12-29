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
import { clone as cloneScene } from 'three/addons/utils/SkeletonUtils.js'
import { checkGlb, relief } from './geometry.js'
import { landscape } from '../landscape.js'
import { download } from '../console/store.js'
import { readResult } from './bridge.js'
import { openModel } from '../gallery.js'
import { projectShelf } from './projects.js'
import { editHistory } from './history.js'
import { makeObject, textures, textureCanvas } from './object.js'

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
function mount({ $, out, controls, run, status, describe, action, input, runner, depthModel = depthEngine }) {
  controls.innerHTML = `<label>Image or GLB<input type="file" accept=".glb,model/gltf-binary,image/png,image/jpeg,image/webp"></label>
 <p>Drop a file here, or use the sample landscape. The browser creates a relief from image brightness.</p>
 <img class="mf-photo" alt="Source image" hidden>
 <p data-kind></p>
 <div data-build hidden>
 <label>Texture size<select data-size><option>512</option><option selected>1024</option><option>2048</option></select></label>
 <details><summary>Advanced</summary><label>Seed<input data-seed type="number" min="0" max="2147483647" step="1" placeholder="Random"></label></details>
 <button data-object>Generate full object · paid key</button>
 <small>Trellis uploads the image to your provider and estimates the hidden sides. <a href="#jobs">Queue</a></small>
 </div>
 <div class="mf-bars"><button data-depth disabled>Estimate AI depth</button><button data-map hidden>Save depth PNG</button></div>
 <small>Depth Anything V2 Small · 27 MB on first use. Measures the visible surface only.</small>
 <details open data-view><summary>View settings</summary><label>Relief depth <output></output><input type="range" value=".54" min="0" max="1.5" step=".02"></label>
 <div class="mf-bars"><label><input type="checkbox" data-wire> Wireframe</label><label><input type="checkbox" data-rotate> Auto rotate</label></div>
 <label data-animations hidden>Animation<select></select></label>
 <label>View angle<input type="range" min="20" max="90" value="40" data-fov></label>
 <div class="mf-bars"><button data-undo>Undo</button><button data-redo>Redo</button></div>
 </details>`
  out.innerHTML =
    `<div class="mf-board"></div><div class="mf-bars"><button data-home>Reset camera</button>
      <button data-glb>Download GLB</button><button data-original hidden>Original GLB</button><button data-shot>Snapshot PNG</button></div>
      <div class="mf-bars" data-textures hidden><select aria-label="Texture"></select><button data-texture>Save texture PNG</button></div>
      <small>Wireframe and auto rotation are preview controls. The GLB includes the camera and textured surface.</small>`
  $('[data-info]').textContent = 'PNG, JPEG or WebP up to 10 MiB · Self-contained GLB up to 64 MiB'
  const board = $('.mf-board'),
    slider = $('[type=range]'),
    wire = $('[data-wire]'),
    rotate = $('[data-rotate]'),
    pic = $('.mf-photo'),
    size = $('[data-size]'), seed = $('[data-seed]'), fov = $('[data-fov]'),
    texture = $('[data-textures] select'),
    animations = $('[data-animations] select')
  const surface = document.createElement('canvas')
  const context = surface.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true })
  if (!context) {
    out.textContent = '3D preview needs WebGL 2. Enable graphics acceleration and reload, or open the hosted Playground.'
    controls.hidden = run.hidden = $('[data-reset]').hidden = true
    $('[data-hosted]').onclick = null
    status('Use the hosted Playground to generate and download a model.')
    return
  }
  const renderer = new WebGLRenderer({ canvas: surface, context, antialias: true, preserveDrawingBuffer: true })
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
    lastMeasurement,
    maps = [],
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
    fov.value = camera.fov = 40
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
  const playClip = () => {
    mixer?.stopAllAction()
    if (animations.value !== '') mixer.clipAction(clips[Number(animations.value)]).play()
    dirty = true
  }
  const read = () => ({
    position: camera.position.toArray(), target: orbit.target.toArray(),
    depth: slider.value, measured: !!measurement, wire: wire.checked, rotate: rotate.checked,
    animation: animations.value, fov: camera.fov, size: size.value, seed: seed.value,
    texture: texture.value,
  })
  const restoreView = (state) => {
    slider.value = state.depth
    measurement = state.measured ? lastMeasurement : null
    $('[data-map]').hidden = !measurement
    if (photo) depth(false)
    size.value = state.size
    seed.value = state.seed
    texture.value = state.texture
    wire.checked = state.wire
    updateWire()
    if (animations.value !== state.animation) {
      animations.value = state.animation
      playClip()
    }
    camera.position.fromArray(state.position)
    orbit.target.fromArray(state.target)
    fov.value = camera.fov = state.fov
    camera.updateProjectionMatrix()
    orbit.autoRotate = false
    orbit.update()
    orbit.autoRotate = rotate.checked = state.rotate
    dirty = true
  }
  const history = editHistory(controls, read, restoreView)
  orbit.addEventListener('end', history.capture)
  wire.onchange = () => { updateWire(); history.capture() }
  rotate.onchange = () => {
    orbit.autoRotate = rotate.checked
    history.capture()
  }
  animations.onchange = () => { playClip(); history.capture() }
  fov.oninput = () => {
    camera.fov = fov.valueAsNumber
    camera.updateProjectionMatrix()
    dirty = true
  }
  slider.onchange = fov.onchange = size.onchange = seed.onchange = texture.onchange = history.capture
  $('[data-home]').onclick = () => { home(); history.capture() }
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
    maps = textures(object)
    texture.replaceChildren(...maps.map(({ label }, i) => new Option(label + ' ' + (i + 1), i)))
    $('[data-textures]').hidden = !maps.length
    details = { ...data, triangles, textures: maps.length }
    $('[data-kind]').textContent = photo
      ? 'Single-view relief · Only the front surface is visible.'
      : '3D file · Inspect all sides by dragging the model.'
    describe(details)
    status(triangles.toLocaleString() + ' triangles · Drag to orbit · Scroll or pinch to zoom')
    updateWire()
    if (fit) home()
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
      const result = lastMeasurement || await depthModel.run(photo, signal, status)
      if (signal.aborted) return
      measurement = lastMeasurement = result
      $('[data-map]').hidden = false
      depth(false)
      history.capture()
      status('Measured depth · ' + result.w + ' × ' + result.h + ' · Ready for GLB export')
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
    })
  }
  slider.oninput = () => depth(false)
  async function load(blob, signal) {
    if (!blob.size || blob.size > 64 * 1024 * 1024) throw Error('Choose a nonempty file up to 64 MiB.')
    status('Reading file…')
    if (/^image\/(png|jpeg|webp)$/.test(blob.type)) {
      if (blob.size > 10 * 1024 * 1024) throw Error('Choose a photo up to 10 MiB.')
      const bitmap = await createImageBitmap(blob)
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
      measurement = null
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
      const storedView = gltf.scene.children.find((item) => item.isPerspectiveCamera && item.userData.openfalView === 1)
      if (storedView) gltf.scene.remove(storedView)
      const bounds = new Box3().setFromObject(gltf.scene)
      if (bounds.isEmpty() || !Number.isFinite(bounds.getSize(new Vector3()).length())) {
        release(gltf.scene)
        throw Error('No visible geometry found.')
      }
      measurement = null
      photo = source = null
      original = blob
      pic.hidden = true
      slider.disabled = true
      clips = gltf.animations
      mixer = clips.length ? new AnimationMixer(gltf.scene) : null
      replace(gltf.scene, { type: 'Binary glTF', bytes: blob.size, animations: clips.length })
      const target = storedView?.userData?.target
      if (Array.isArray(target) && target.length === 3 && target.every(Number.isFinite) &&
        storedView.fov >= 20 && storedView.fov <= 90) {
        camera.position.copy(storedView.position)
        orbit.target.fromArray(target)
        fov.value = camera.fov = storedView.fov
        camera.updateProjectionMatrix()
        orbit.update()
      }
    }
    lastMeasurement = null
    $('[data-build]').hidden = !photo
    $('[data-original]').hidden = !original
    $('[data-depth]').disabled = !photo
    $('[data-map]').hidden = true
    $('[data-animations]').hidden = !clips.length
    animations.replaceChildren(
      new Option('Off', ''),
      ...clips.map((clip, i) => new Option(clip.name || 'Clip ' + (i + 1), i)),
    )
    history.reset()
  }
  projectShelf(controls, '3D', {
    action, status,
    snapshot() {
      if (!object) throw Error('Choose an image or 3D model first.')
      return {
        blob: source || original, measurement, state: read(), expanded: $('[data-view]').open,
        time: mixer && animations.value ? mixer.clipAction(clips[Number(animations.value)]).time : 0,
      }
    },
    async restore(project, signal) {
      await load(project.blob, signal)
      if (signal.aborted) return
      lastMeasurement = project.measurement
      restoreView(project.state)
      if (mixer) mixer.setTime(project.time)
      $('[data-view]').open = project.expanded
      history.reset()
    },
  })
  $('[data-object]').onclick = () => action(async (signal) => {
    if (!source) throw Error('Choose a photo to generate an object.')
    const result = await makeObject({ runner, blob: source, size: Number(size.value), seed: seed.value, signal, status })
    if (!result || signal.aborted) return
    await load(result, signal)
    if (!signal.aborted) $('[data-kind]').textContent = 'Trellis object · Inspect the generated sides and save the original GLB.'
  })
  $('[data-original]').onclick = () => download(original, 'original.glb')
  $('[data-texture]').onclick = () => action(async (signal) => {
    const map = maps[Number(texture.value)]
    if (!map) throw Error('Choose a texture.')
    const canvas = textureCanvas(map.image)
    const blob = await new Promise((ok) => canvas.toBlob(ok))
    if (!blob) throw Error('Could not save this texture. Try a smaller image.')
    if (!signal.aborted) download(blob, map.label + '.png')
  })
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
    })
  }
  $('[data-glb]').onclick = () =>
    action(async (signal) => {
      if (!object) throw Error('Open a model first.')
      const view = camera.clone()
      view.name = 'OpenFal view'
      view.userData = { openfalView: 1, target: orbit.target.toArray() }
      // Three's exporter switches primitives to LINES for wireframe. Keep that preview
      // local, without modifying the scene the user may still be viewing.
      const model = cloneScene(object)
      model.traverse((item) => {
        if (!item.material) return
        const filled = (material) => Object.assign(material.clone(), { wireframe: false })
        item.material = Array.isArray(item.material) ? item.material.map(filled) : filled(item.material)
      })
      // Three.js uses one list of clips per input for multi-object export.
      const bytes = await new GLTFExporter().parseAsync([model, view], {
        binary: true, animations: [clips, []], onlyVisible: false,
      })
      if (!signal.aborted) download(new Blob([bytes], { type: 'model/gltf-binary' }), photo ? 'openfal-relief.glb' : 'openfal-object.glb')
    })
  $('[data-hosted]').onclick = (e) => {
    e.preventDefault()
    if (!source) return openModel('fal-ai/trellis', {})
    const reader = new FileReader()
    reader.onload = () => {
      if (!dead) openModel('fal-ai/trellis', { image_url: reader.result })
    }
    reader.onerror = () => status('Cannot read your photo. Choose it again.')
    reader.readAsDataURL(source)
  }
  const reset = () =>
    action(async (signal) => {
      slider.value = '.54'
      wire.checked = rotate.checked = orbit.autoRotate = false
      await load(
        await (
          await fetch(landscape({ prompt: 'Sunset on a mountain lake', seed: 500, width: 768, height: 512 }))
        ).blob(),
        signal,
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
    cancelAnimationFrame(frame)
    observer.disconnect()
    orbit.dispose()
    mixer?.stopAllAction()
    release(object)
    renderer.dispose()
    renderer.forceContextLoss()
  }
}
