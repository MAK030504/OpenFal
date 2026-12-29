import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  SphereGeometry,
  Mesh,
  MeshBasicMaterial,
  Texture,
  SRGBColorSpace,
} from 'three'
import { db, saveAsset } from './console/store.js'
import { editHistory } from './media/projects.js'
import { landscape } from './landscape.js'
import { handOff, readResult } from './media/bridge.js'
import { mediaRequest } from './media/provider.js'
import './worlds.css'

const presets = ['Ocean', 'Forest', 'Sunset', 'Night']
const initial = () => ({ yaw: 0, pitch: 0, fov: 72 })
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const radians = Math.PI / 180
const wrap = (n) => ((((n + 540) % 360) + 360) % 360) - 180

// A lightweight animated title. The four spheres also open different panoramas.
function globe(canvas, kind) {
  const ctx = canvas.getContext('2d')
  canvas.width = canvas.height = 484
  ctx.translate(242, 242)
  ctx.scale(2, 2)
  const points = []
  for (let i = 0; i < 1200; i++) {
    const y = (i + 0.5) / 600 - 1
    const r = Math.sqrt(1 - y * y)
    points.push({ r, y, t: i * 2.399963 })
  }
  return (time) => {
    ctx.clearRect(-121, -121, 242, 242)
    if (kind === 2) {
      ctx.save()
      ctx.rotate(time * 0.26)
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 95, 28 + Math.sin(time + i) * 14, i * 0.52, 0, Math.PI * 2)
        ctx.strokeStyle = i % 2 ? '#54eaff61' : '#88cbff55'
        ctx.lineWidth = 18
        ctx.stroke()
      }
      ctx.restore()
      return
    }
    const size = kind === 0 ? 101 : 82
    const dot = (x, y, z, i) => {
      const a = 0.24 * Math.sin(time * 0.5 + kind)
      const px = x * size,
        py = (y * Math.cos(a) - z * Math.sin(a)) * size
      if (kind === 0) {
        const w = 7 + ((i * 17) % 10)
        ctx.fillStyle = ['#dedbd1', '#111', '#000', '#666', '#080808', '#f4f3ed'][i % 6]
        ctx.fillRect(px - w / 2, py - w / 2, w, w)
      } else {
        ctx.fillStyle = kind === 1 ? '#aa76eb' : '#b0ed00'
        ctx.fillRect(px, py, z > 0 ? 2 : 1.3, z > 0 ? 2 : 1.3)
      }
    }
    if (kind === 1) {
      for (let j = 0; j < 14; j++)
        for (let i = 0; i < 82; i++) {
          const lat = (i * Math.PI) / 82,
            lon = (j * Math.PI) / 7 + time * 0.23
          const r = Math.sin(lat)
          if (Math.abs(Math.cos(lat)) > 0.1) dot(Math.cos(lon) * r, Math.cos(lat), Math.sin(lon) * r, i)
        }
    } else
      for (let i = 0; i < points.length; i += kind === 0 ? 3 : 1) {
        const p = points[i],
          t = p.t + time * 0.22
        dot(p.r * Math.cos(t), p.y, p.r * Math.sin(t), i / 3)
      }
  }
}

function viewer(canvas) {
  let renderer
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, preserveDrawingBuffer: true })
  if (gl) renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, preserveDrawingBuffer: true })
  const flat = renderer ? null : canvas.getContext('2d')
  const camera = new PerspectiveCamera(72, 1, 0.1, 10)
  const scene = new Scene()
  const shape = new SphereGeometry(4, 96, 64)
  shape.scale(-1, 1, 1)
  const texture = new Texture()
  texture.colorSpace = SRGBColorSpace
  const material = new MeshBasicMaterial({ map: texture })
  scene.add(new Mesh(shape, material))
  return {
    set(image) {
      texture.image = image
      texture.needsUpdate = true
    },
    draw({ yaw, pitch, fov }) {
      if (!texture.image || !canvas.clientWidth) return
      const dpr = Math.min(devicePixelRatio, 2)
      const width = Math.round(canvas.clientWidth * dpr),
        height = Math.round(canvas.clientHeight * dpr)
      if (renderer) {
        if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
        camera.aspect = width / height
        camera.fov = fov
        camera.updateProjectionMatrix()
        camera.rotation.set(pitch * radians, -yaw * radians, 0, 'YXZ')
        renderer.render(scene, camera)
      } else {
        // Software fallback for browsers without a WebGL2 device.
        canvas.width = width
        canvas.height = height
        const h = (height * 180) / fov,
          w = 2 * h,
          y = (height - h) / 2 + (pitch * h) / 180
        let x = (width - w) / 2 - (yaw * w) / 360
        while (x > 0) x -= w
        for (; x < width; x += w) flat.drawImage(texture.image, x, y, w, h)
      }
    },
    dispose() {
      shape.dispose()
      material.dispose()
      texture.dispose()
      renderer?.dispose()
      renderer?.forceContextLoss()
    },
  }
}

const markup = `
<div class="wo-hero">
 <nav class="wo-nav" aria-label="Worlds navigation">
  <a href="#home" class="wo-logo"><img src="./logo-on-light.svg" alt="OpenFal home"></a>
  <div><a href="#explore">●　Products</a><a href="https://github.com/imagine-art/OpenFal#quick-start">Docs</a><a href="#models/q=world">World models</a><a href="#tools">Tools</a><a href="#workflows">●　Workflows</a></div>
  <div><a href="#mesh">3D editor</a><a href="#playground">Try a model</a></div>
 </nav>
 <div class="wo-orbs">${presets.map((name, i) => `<button aria-label="Explore ${name}" data-scene="${i}"><canvas aria-hidden="true"></canvas></button>`).join('')}</div>
 <h1>Worlds</h1>
 <div class="wo-bottom"><p>Look around a panorama, save a view or turn it into 3D.</p><button data-enter>Open viewer ↘</button></div>
</div>
<div class="wo-studio">
 <div class="wo-bar"><h2>Panorama viewer</h2>
 <label class="wo-upload">Upload panorama<input aria-label="Upload panorama" type="file" accept="image/jpeg,image/png,image/webp"></label>
 <select aria-label="Panorama source">${presets.map((s, i) => `<option value="sample:${i}">Example · ${s}</option>`).join('')}<optgroup label="My images"></optgroup></select>
 <select aria-label="Saved views"><option value="">Saved views</option></select>
 </div>
 <details class="wo-create">
  <summary>Generate a panorama · paid provider key</summary>
  <label>Describe the scene<textarea rows="2" maxlength="2000">An empty hillside observatory overlooking a mountain valley at sunrise</textarea></label>
  <label><input type="checkbox" data-reference> Include my current panorama as a reference</label>
  <div><button data-create>Generate with Iris360 Fast</button><button data-stop hidden>Stop</button> <a href="#jobs">Queue</a></div>
  <p aria-live="polite"></p>
 </details>
 <div class="wo-screen">
  <canvas tabindex="0" aria-label="Panorama. Drag or use arrow keys to look around. Scroll to zoom."></canvas>
  <output></output>
  <button data-full aria-label="Toggle fullscreen">⛶</button>
 </div>
 <div class="wo-controls">
  <button data-spin aria-pressed="false">Auto orbit</button>
  <button data-undo disabled>Undo</button>
  <button data-redo disabled>Redo</button>
  <button data-reset>Reset</button>
  <label>Zoom <input aria-label="Zoom" type="range" min="30" max="100" value="58"></label>
  <button data-save>Save view</button><button data-download>Download PNG ↓</button><button data-mesh>Use this view in 3D →</button>
 </div>
 <p role="status" data-message>Choose an image or drop a panorama here.</p>
 <footer><p>Drag to look around. Choose a panorama twice as wide as it is tall for a seamless view. Pictures stay on this device.</p>
 <a href="#assets">See saved views in Assets ↗</a>
 <a href="#mesh">Make a relief from a photo ↗</a>
 <a href="#detail/fal-ai%2Fhyper3d%2Frodin%2Fv2.5">Open Rodin · provider key required ↗</a></footer>
</div>`

export function mountWorlds(host, route, savedView, runner) {
  host.innerHTML = markup
  const controller = new AbortController()
  const on = (el, name, fn, options = {}) =>
    el.addEventListener(name, fn, { ...options, signal: controller.signal })
  const find = (selector) => host.querySelector(selector)
  const stage = find('.wo-studio'),
    screen = find('.wo-screen'),
    canvas = find('.wo-screen canvas')
  const sources = find('[aria-label="Panorama source"]'),
    views = find('[aria-label="Saved views"]')
  const status = find('[data-message]'),
    spin = find('[data-spin]'),
    zoom = find('[type=range]')
  const art = [...host.querySelectorAll('.wo-orbs canvas')].map(globe)
  const toolbar = find('.wo-controls')
  const fullscreen = find('[data-full]')
  fullscreen.hidden = !screen.requestFullscreen || !document.fullscreenEnabled
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const view = viewer(canvas)
  let frame,
    previous = 0,
    heroTime = -100,
    turn = 0,
    drag,
    orbit = false,
    pose = initial(),
    source = '',
    changing = false,
    editing,
    edits,
    dataURL,
    job,
    alive = true
  const say = (text) => {
    if (alive) status.textContent = text
  }
  function draw() {
    pose.yaw = wrap(pose.yaw)
    pose.fov = clamp(pose.fov, 30, 100)
    pose.pitch = clamp(pose.pitch, -90 + pose.fov / 2, 90 - pose.fov / 2)
    zoom.value = 130 - pose.fov
    find('output').textContent =
      `${Math.round(pose.yaw)}° yaw　${Math.round(pose.pitch)}° pitch　${pose.fov}° FOV`
    view.draw(pose)
  }
  function block(loading) {
    changing = loading
    toolbar.inert = screen.inert = loading || !source
    screen.setAttribute('aria-busy', String(loading))
  }
  function changed() {
    if (!source || changing) return
    views.value = ''
    edits.commit({ ...pose })
  }
  function camera(saved) {
    editing?.abort()
    editing = new AbortController()
    edits = editHistory({
      toolbar, signal: editing.signal, initial: { ...pose }, saved,
      apply(next) {
        rotate(false)
        views.value = ''
        pose = { ...next }
        draw()
      },
    })
  }
  function rotate(value) {
    orbit = value
    spin.setAttribute('aria-pressed', String(value))
  }
  function loop(now) {
    if (!alive) return
    if (!host.hidden) {
      if ((!reduced || heroTime < 0) && now - heroTime > 45 && stage.getBoundingClientRect().top > 0) {
        art.forEach((fn) => fn(now / 1000))
        heroTime = now
      }
      if (orbit) {
        pose.yaw += Math.min(now - previous, 80) * 0.012
        draw()
      }
    }
    previous = now
    frame = requestAnimationFrame(loop)
  }
  const observer = new ResizeObserver(draw)
  observer.observe(screen)
  const refresh = async () => {
    // Retain only names and IDs. Original photos and rendered views can be large.
    const rows = []
    await db.assets.orderBy('at').reverse().each(({ id, name, data, world }) => {
      if (/^data:image\/(jpeg|png|webp);base64,/.test(data)) rows.push({ id, name, version: world?.version })
    })
    if (!alive) return
    const group = sources.querySelector('optgroup')
    group.replaceChildren()
    views.length = 1
    for (const row of rows) {
      if (row.version === 1) views.add(new Option(row.name, row.id))
      else group.append(new Option(row.name, row.id))
    }
    if (source) sources.value = source
  }
  async function load(id, viewId = '') {
    const ticket = ++turn
    rotate(false)
    block(true)
    say('Opening panorama…')
    try {
      const saved = viewId && (await db.assets.get(viewId))?.world
      if (viewId && !saved) throw Error('That view is gone. Choose a different panorama.')
      if (saved) id = saved.source
      let data
      if (id.startsWith('sample:')) {
        const n = Number(id.slice(7))
        data = landscape({ prompt: presets[n], seed: 34 + n, width: 1600, height: 800 })
      } else data = (await db.assets.get(id))?.data
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(data))
        throw Error('Source image missing. Choose another panorama.')
      const image = new Image()
      image.src = data
      await image.decode()
      if (!alive || ticket !== turn) return
      dataURL = data
      view.set(image)
      pose = { ...(saved?.pose || initial()) }
      source = id
      sources.value = id
      if (saved?.prompt != null) find('.wo-create textarea').value = saved.prompt
      find('[data-reference]').checked = !!saved?.reference
      camera(saved?.history)
      views.value = viewId
      draw()
      say((saved ? 'Opened saved view. ' : id.startsWith('sample:') ? 'Example panorama. ' : '') +
        'Drag to orbit or use the arrow keys. Scroll to zoom.')
    } catch (e) {
      if (alive && ticket === turn) {
        sources.value = source
        views.value = ''
        say(e.message + ' Choose a different picture to continue.')
      }
    } finally {
      if (alive && ticket === turn) block(false)
    }
  }
  async function upload(file, signal) {
    if (!file) return
    const ticket = ++turn
    rotate(false)
    block(true)
    say('Opening photo…')
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 32 * 1024 * 1024)
        throw Error('Choose a JPEG, PNG or WebP up to 32 MB.')
      const image = await createImageBitmap(file)
      const tooBig = image.width * image.height > 48000000
      image.close()
      if (tooBig) throw Error('Choose a panorama up to 48 megapixels.')
      const data = await new Promise((ok, fail) => {
        const r = new FileReader()
        r.onload = () => ok(r.result)
        r.onerror = () => fail(r.error)
        r.readAsDataURL(file)
      })
      if (!alive || signal?.aborted || ticket !== turn) return
      const id = await saveAsset(data, file.name, 'Panoramas')
      if (!alive || signal?.aborted || ticket !== turn) return
      await refresh()
      if (!alive || signal?.aborted || ticket !== turn) return
      views.value = ''
      await load(id)
    } catch (e) {
      if (signal) throw e
      if (alive && ticket === turn) say(e.message + ' Check the file and available browser storage.')
    } finally {
      if (alive && ticket === turn) block(false)
    }
  }
  const enter = () => {
    stage.scrollIntoView({ block: 'start', behavior: reduced ? 'instant' : 'smooth' })
    canvas.focus({ preventScroll: true })
  }
  on(find('[data-enter]'), 'click', enter)
  host.querySelectorAll('[data-scene]').forEach((b) =>
    on(b, 'click', () => {
      views.value = ''
      load('sample:' + b.dataset.scene)
      enter()
    }),
  )
  on(sources, 'change', () => {
    views.value = ''
    load(sources.value)
  })
  on(views, 'change', () => {
    if (views.value) load(null, views.value)
  })
  on(find('[type=file]'), 'change', (e) => {
    upload(e.target.files[0])
    e.target.value = ''
  })
  on(host, 'dragover', (e) => e.preventDefault())
  on(host, 'drop', (e) => {
    e.preventDefault()
    enter()
    upload(e.dataTransfer.files[0])
  })
  on(canvas, 'pointerdown', (e) => {
    rotate(false)
    canvas.setPointerCapture(e.pointerId)
    drag = { x: e.clientX, y: e.clientY, ...pose }
  })
  on(canvas, 'lostpointercapture', () => {
    if (drag) changed()
    drag = null
  })
  on(canvas, 'pointermove', (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    pose.yaw = drag.yaw + ((drag.x - e.clientX) * pose.fov) / canvas.clientHeight
    pose.pitch = drag.pitch + ((e.clientY - drag.y) * pose.fov) / canvas.clientHeight
    draw()
  })
  on(
    canvas,
    'wheel',
    (e) => {
      e.preventDefault()
      rotate(false)
      pose.fov += Math.sign(e.deltaY) * 4
      draw()
      changed()
    },
    { passive: false },
  )
  on(canvas, 'keydown', (e) => {
    const movement = { ArrowRight: [5, 0], ArrowLeft: [-5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key]
    if (!movement) return
    e.preventDefault()
    rotate(false)
    pose.yaw += movement[0]
    pose.pitch += movement[1]
    draw()
    changed()
  })
  on(spin, 'click', () => {
    rotate(!orbit)
    if (!orbit) changed()
  })
  on(zoom, 'change', changed)
  on(zoom, 'input', () => {
    rotate(false)
    pose.fov = 130 - Number(zoom.value)
    draw()
  })
  on(find('[data-reset]'), 'click', () => {
    pose = initial()
    rotate(false)
    draw()
    changed()
  })
  on(find('[data-full]'), 'click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await screen.requestFullscreen()
    } catch {
      say('Fullscreen unavailable in this browser.')
    }
  })
  on(find('[data-save]'), 'click', async () => {
    if (!source || changing) return
    const version = turn
    const button = find('[data-save]')
    button.disabled = true
    try {
      rotate(false)
      draw()
      changed()
      const snapshot = edits.snapshot()
      const name =
        sources.selectedOptions[0].textContent +
        ' · ' +
        Math.round(pose.yaw) +
        '° · ' +
        Math.round(pose.pitch) +
        '°'
      const id = await saveAsset(canvas.toDataURL('image/png'), name, 'World views', {
        world: {
          version: 1, source, pose: { ...pose }, history: snapshot,
          prompt: find('.wo-create textarea').value, reference: find('[data-reference]').checked,
        },
      })
      if (!alive || version !== turn) return
      await refresh()
      if (!alive || version !== turn) return
      if (snapshot.value === edits.snapshot().value) views.value = id
      say('View saved in Assets → World views')
    } catch {
      say('Could not save this view. Download the picture and check browser storage.')
    } finally {
      button.disabled = false
    }
  })
  on(find('[data-download]'), 'click', () => {
    if (!source || changing) return
    rotate(false)
    draw()
    const a = document.createElement('a')
    a.download = 'world-view.png'
    a.href = canvas.toDataURL('image/png')
    a.click()
  })
  const generate = find('[data-create]')
  const stop = find('[data-stop]')
  const note = find('.wo-create [aria-live]')
  on(stop, 'click', () => {
    if (job) {
      note.textContent = 'Stopping. Check Queue before trying again.'
      job.abort()
    }
  })
  on(generate, 'click', async () => {
    if (job) return
    const prompt = find('.wo-create textarea').value.trim()
    const reference = find('[data-reference]').checked
    if (!prompt) {
      note.textContent = 'Describe your panorama first.'
      return
    }
    if (reference && (!dataURL || dataURL.length > 13981016)) {
      note.textContent = 'Choose a panorama up to 10 MiB or omit the reference.'
      return
    }
    job = new AbortController()
    const { signal } = job
    generate.disabled = true
    stop.hidden = false
    const message = (label) => { if (alive) note.textContent = label }
    try {
      const data = await mediaRequest(runner, {
        endpoint: 'speridlabs/iris360-dev/fast', signal, status: message,
        input: { prompt, output_format: 'jpeg', ...(reference ? { image_urls: [dataURL] } : {}) },
      })
      if (!data || signal.aborted) return
      const image = data.images?.[0]
      if (!image?.url) throw Error('No image was returned. Check Queue for details.')
      const blob = await readResult(image.url, signal)
      await upload(new File([blob], 'Iris360 panorama.jpg', { type: blob.type.startsWith('image/') ? blob.type : 'image/jpeg' }), signal)
      if (!signal.aborted) message('Saved in Assets → Panoramas.')
    } catch (error) {
      if (!signal.aborted) message(error.message)
    } finally {
      job = null
      generate.disabled = false
      stop.hidden = true
    }
  })
  on(find('[data-mesh]'), 'click', () => {
    if (!source) return say('Open a picture first.')
    rotate(false)
    draw()
    canvas.toBlob((blob) => {
      if (!alive) return
      if (!blob || blob.size > 10 * 1024 * 1024) return say('Try a smaller window for the 3D view.')
      handOff('mesh', { blob })
    }, 'image/jpeg', 0.95)
  })
  frame = requestAnimationFrame(loop)
  block(true)
  if (!savedView) load('sample:0')
  const first = turn
  refresh().then(() => {
    if (savedView && alive && first === turn) {
      load(null, savedView)
      enter()
    }
  }).catch(() => {
    if (alive && first === turn) {
      if (savedView) load('sample:0')
      say('Could not read saved views. Allow browser storage to reopen a panorama.')
    }
  })
  return () => {
    alive = false
    editing?.abort()
    job?.abort()
    controller.abort()
    cancelAnimationFrame(frame)
    observer.disconnect()
    view.dispose()
    host.replaceChildren()
  }
}
