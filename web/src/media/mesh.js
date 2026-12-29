import { depthEngine } from './depth.js'
import { openModelView, supportsPreview } from './model-viewer.js'
import { landscape } from '../landscape.js'
import { download } from '../console/store.js'
import { handOff, readResult } from './bridge.js'
import { openModel } from '../gallery.js'
import { editHistory, projectShelf } from './projects.js'
import { makeObject, textureCanvas } from './object.js'

export const meshTool = { contract: 1, version: '2.0.0', mount }

function mount({ $, out, controls, run, status, describe, action, input, runner, depthModel = depthEngine }) {
  controls.innerHTML = `<label>Image or 3D file<input type="file" accept=".glb,model/gltf-binary,image/png,image/jpeg,image/webp,.ply,.splat,.ksplat,.spz,.sog,.ssproj"></label>
 <p>Drop a file here. Lighter parts of a picture rise above darker ones. For a complete object, open Trellis with your own key. For 3D captures, open the <a href="#mesh/splats">splat editor</a>.</p>
 <small data-origin></small>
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
 <details open data-view><summary>View settings</summary><label data-relief for="mf-depth">Relief depth <output></output><input id="mf-depth" type="range" value=".54" min="0" max="1.5" step=".02"></label>
 <div class="mf-bars"><label><input type="checkbox" data-wire> Wireframe</label><label><input type="checkbox" data-rotate> Auto rotate</label></div>
 <label data-animations hidden>Animation<select></select></label>
 <label>View angle<input type="range" min="20" max="90" value="40" data-fov></label>
 </details>`
  out.innerHTML =
    `<div class="mf-board" style="position:relative"></div>
      <div class="mf-bars"><button data-undo disabled>Undo</button><button data-redo disabled>Redo</button><button data-home disabled>Reset camera</button>
      <button data-glb disabled>Download GLB</button><button data-original hidden>Original GLB</button><button data-shot disabled>Snapshot PNG</button></div>
      <div class="mf-bars" data-textures hidden><select aria-label="Texture"></select><button data-texture>Save texture PNG</button></div>
      <small>Wireframe and auto rotation are preview controls. The GLB includes the camera and textured surface.</small>`
  $('[data-hosted]').textContent = 'Open Trellis ↗'
  $('[data-info]').textContent = 'PNG, JPEG or WebP up to 10 MiB · Self-contained, uncompressed GLB up to 64 MiB'
  const board = $('.mf-board'),
    slider = $('#mf-depth'),
    wire = $('[data-wire]'),
    rotate = $('[data-rotate]'),
    pic = $('.mf-photo'),
    size = $('[data-size]'), seed = $('[data-seed]'), fov = $('[data-fov]'),
    texture = $('[data-textures] select'),
    animations = $('[data-animations] select')
  if (!supportsPreview()) {
    out.textContent = '3D preview needs WebGL 2. Enable graphics acceleration and reload, or open the hosted Playground.'
    controls.hidden = run.hidden = $('[data-reset]').hidden = true
    $('[data-hosted]').onclick = null
    status('Use the hosted Playground to generate and download a model.')
    return
  }
  let measurement, lastMeasurement, view, photo, source, original, changes, historySession, dead = false
  function read() {
    const { position: [x, y, z], target: [targetX, targetY, targetZ], fov } = view.read()
    return {
      x, y, z, targetX, targetY, targetZ, fov,
      depth: slider.value, measurement, wire: wire.checked, rotate: rotate.checked,
      animation: animations.value, size: size.value, seed: seed.value, texture: texture.value,
    }
  }
  function commit() {
    changes.commit(read())
    describeModel()
  }
  function describeModel() {
    const data = photo
      ? { type: measurement ? 'Depth Anything V2 Small' : 'Image relief',
          depth: slider.valueAsNumber, width: photo.width, height: photo.height }
      : { type: 'Binary glTF', bytes: original.size, animations: view.clips.length }
    const { measurement: map, ...settings } = read()
    describe({ ...data, triangles: view.triangles, textures: view.maps.length,
      view: settings, ...(map && { depthMap: [map.w, map.h] }) })
  }
  function depth() {
    $('output').textContent = slider.value
    if (!photo) return
    view.setDepth(slider.valueAsNumber, measurement)
    describeModel()
  }
  function restoreView(state) {
    const changeDepth = slider.value !== state.depth || measurement !== state.measurement
    slider.value = state.depth
    measurement = state.measurement
    $('[data-map]').hidden = !measurement
    if (photo && changeDepth) depth()
    size.value = state.size ?? '1024'
    seed.value = state.seed ?? ''
    texture.value = state.texture ?? '0'
    wire.checked = state.wire
    view.wireframe(wire.checked)
    if (animations.value !== state.animation) {
      animations.value = state.animation
      view.play(animations.value)
    }
    fov.value = state.fov ?? 40
    view.restore({
      position: state.position || [state.x, state.y, state.z],
      target: state.target || [state.targetX, state.targetY, state.targetZ],
      fov: state.fov ?? 40,
    })
    rotate.checked = state.rotate
    view.rotate(rotate.checked)
    describeModel()
  }
  function onMove(angle) {
    fov.value = angle
    commit()
  }
  wire.onchange = () => { view.wireframe(wire.checked); commit() }
  rotate.onchange = () => { view.rotate(rotate.checked); commit() }
  animations.onchange = () => { view.play(animations.value); commit() }
  fov.oninput = () => {
    view.setAngle(fov.valueAsNumber)
    describeModel()
  }
  slider.oninput = depth
  slider.onchange = fov.onchange = size.onchange = seed.onchange = texture.onchange = commit
  $('[data-home]').onclick = () => { view.home(); fov.value = 40; commit() }
  function ready(value) {
    $('[data-view]').hidden = !value
    for (const el of out.querySelectorAll('[data-home], [data-shot], [data-glb]')) el.disabled = !value
  }
  ready(false)
  $('[data-depth]').onclick = () =>
    action(async (signal) => {
      if (!photo) throw Error('Open a photograph first.')
      if (depthModel.contract !== 1 || !depthModel.version) throw Error('Incompatible depth model')
      status('Loading and verifying the depth model…')
      const result = lastMeasurement || await depthModel.run(photo, signal, status)
      if (signal.aborted) return
      measurement = lastMeasurement = result
      $('[data-map]').hidden = false
      depth()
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
  async function load(blob, signal, project, origin) {
    signal.throwIfAborted()
    if (/\.(ply|splat|ksplat|spz|sog|ssproj)$/i.test(blob.name))
      return handOff('mesh/splats', { blob, name: blob.name })
    let canvas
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
      canvas = document.createElement('canvas')
      const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      bitmap.close()
    }
    // Older projects store the camera arrays and a measured flag outside the history.
    const state = project?.history?.value ?? project?.state
    const cachedMap = project?.lastMeasurement ?? project?.measurement ?? state?.measurement ?? null
    const activeMap = state?.measurement ?? (state?.measured ? cachedMap : null)
    const next = await openModelView(board, {
      blob, photo: canvas, depth: Number(state?.depth ?? 0.54),
      measurement: activeMap, signal, onMove,
    })
    if (signal.aborted) {
      next.dispose()
      return
    }
    historySession?.abort()
    view?.dispose()
    view = next
    photo = canvas
    source = photo ? blob : null
    original = photo ? null : blob
    lastMeasurement = cachedMap
    measurement = activeMap
    pic.hidden = slider.disabled = !photo
    if (photo) pic.src = photo.toDataURL('image/jpeg', 0.9)
    else pic.removeAttribute('src')
    slider.value = state?.depth ?? 0.54
    $('output').textContent = slider.value
    fov.value = view.read().fov
    wire.checked = rotate.checked = false
    $('[data-build]').hidden = !photo
    $('[data-original]').hidden = !original
    $('[data-depth]').disabled = !photo
    $('[data-relief]').hidden = !photo
    $('[data-origin]').textContent = project?.origin || origin || blob.name || 'Imported file'
    $('[data-map]').hidden = !measurement
    $('[data-animations]').hidden = !view.clips.length
    animations.replaceChildren(
      new Option('Off', ''),
      ...view.clips.map((name, i) => new Option(name || 'Clip ' + (i + 1), i)),
    )
    texture.replaceChildren(...view.maps.map(({ label }, i) => new Option(label + ' ' + (i + 1), i)))
    $('[data-textures]').hidden = !view.maps.length
    $('[data-kind]').textContent = photo
      ? 'Single-view relief · Only the front surface is visible.'
      : '3D file · Inspect all sides by dragging the model.'
    ready(true)
    $('[data-view]').open = project?.expanded ?? true
    $('[data-build] details').open = project?.advanced ?? false
    if (state && !project.history) restoreView({ ...state, measurement: activeMap })
    historySession = new AbortController()
    changes = editHistory({
      initial: read(), saved: project?.history, apply: restoreView, toolbar: out, signal: historySession.signal,
    })
    if (project?.time && animations.value) view.play(animations.value, project.time)
    if (!project) clearName()
    describeModel()
    status(view.triangles.toLocaleString() + ' triangles · Drag to orbit · Scroll or pinch to zoom')
  }
  const clearName = projectShelf(controls, '3D', {
    action, status,
    snapshot() {
      if (!view) throw Error('Choose an image or 3D model first.')
      return {
        blob: source || original, origin: $('[data-origin]').textContent,
        history: { ...changes.snapshot(), value: read() }, lastMeasurement, expanded: $('[data-view]').open,
        advanced: $('[data-build] details').open, time: animations.value ? view.time : 0,
      }
    },
    restore: (project, signal) => load(project.blob, signal, project),
  })
  $('[data-object]').onclick = () => action(async (signal) => {
    if (!source) throw Error('Choose a photo to generate an object.')
    const result = await makeObject({ runner, blob: source, size: Number(size.value), seed: seed.value, signal, status })
    if (!result || signal.aborted) return
    await load(result, signal, undefined, 'Trellis object')
    if (!signal.aborted) $('[data-kind]').textContent = 'Trellis object · Inspect the generated sides and save the original GLB.'
  })
  $('[data-original]').onclick = () => download(original, 'original.glb')
  $('[data-texture]').onclick = () => action(async (signal) => {
    const map = view.maps[Number(texture.value)]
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
  $('[data-shot]').onclick = () => action(async (signal) => {
    const blob = await view.snapshot()
    if (!blob) throw Error('Could not save the snapshot. Reset the camera and try again.')
    if (!signal.aborted) download(blob, 'openfal-view.png')
  })
  $('[data-glb]').onclick = () => action(async (signal) => {
    const blob = await view.exportGlb()
    if (!signal.aborted) download(blob, photo ? 'openfal-relief.glb' : 'openfal-object.glb')
  })
  $('[data-hosted]').onclick = (e) => {
    e.preventDefault()
    if (!source) return openModel('fal-ai/trellis', {})
    const reader = new FileReader()
    reader.onload = () => {
      if (!dead) openModel('fal-ai/trellis', { image_url: reader.result })
    }
    reader.onerror = () => status('Could not attach this picture. Choose a different file and try again.')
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
    view?.dispose()
  }
}
