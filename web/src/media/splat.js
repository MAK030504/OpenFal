import { page, version } from '../../../vendor/supersplat/entry.js'
import { projectShelf } from './projects.js'

const extensions = '.ply,.splat,.ksplat,.spz,.sog,.ssproj'

// A small, original Gaussian scene in the 32-byte .splat format. It goes
// through exactly the same importer, project saver and exporter as a user file.
function ringExample() {
  const bytes = new Uint8Array(160 * 36 * 32)
  const data = new DataView(bytes.buffer)
  let offset = 0
  for (let i = 0; i < 160; i++) {
    const angle = i * Math.PI / 80
    for (let j = 0; j < 36; j++) {
      const tube = j * Math.PI / 18
      const radius = 1 + 0.25 * Math.cos(tube)
      const depth = 0.25 * Math.sin(tube)
      const y = radius * Math.sin(angle)
      const point = [radius * Math.cos(angle), 0.8 * y - 0.6 * depth, 0.6 * y + 0.8 * depth]
      for (let axis = 0; axis < 3; axis++) {
        data.setFloat32(offset + axis * 4, point[axis], true)
        data.setFloat32(offset + 12 + axis * 4, 0.03, true)
      }
      const light = 0.7 + 0.3 * Math.cos(tube + 1)
      bytes.set([(153 + 82 * Math.sin(angle)) * light, 118 * light, 247 * light, 245, 255, 128, 128, 128], offset + 24)
      offset += 32
    }
  }
  return new File([bytes], 'Violet ring.splat')
}

function release(session) {
  if (!session || session.released) return
  session.released = true
  try {
    session.scene?.events.fire('timeline.setPlaying', false)
    session.scene?.events.invoke('openfal.close')
  } finally {
    try {
      session.scene?.app.destroy()
    } finally {
      session.frame.remove()
    }
  }
}

async function start(out, signal) {
  const frame = document.createElement('iframe')
  frame.title = 'OpenFal 3D scene editor'
  frame.allowFullscreen = true
  frame.style.cssText = 'display:block;width:100%;height:clamp(490px,73dvh,860px);border:0;border-radius:5px'
  // Let the canvas size itself while the previous scene stays on screen.
  frame.style.position = 'absolute'
  frame.style.visibility = 'hidden'
  const session = { frame, panel: null }
  const ready = new Promise((resolve, reject) => {
    frame.onload = () => {
      const boot = frame.contentWindow.openfalReady
      if (boot) resolve(boot)
      else reject(Error('The 3D editor could not load. Reload the page and try again.'))
    }
    frame.onerror = () => reject(Error('Could not load the 3D editor. Reload the page and try again.'))
    signal.addEventListener('abort', () => {
      release(session)
      reject(signal.reason)
    }, { once: true })
  })
  frame.src = new URL(page, document.baseURI)
  out.append(frame)
  try {
    const api = await ready
    signal.throwIfAborted()
    frame.onload = frame.onerror = null
    api.scene.events.on('statusBar.panelChanged', (panel) => { session.panel = panel })
    return Object.assign(session, api)
  } catch (error) {
    release(session)
    if (signal.aborted) throw error
    throw Error('Could not start the 3D editor. Enable hardware acceleration in a browser with WebGPU and reload.')
  }
}

async function readScene(session, file, saved, signal) {
  const { editor, scene, frame } = session
  const { events } = scene
  const local = new frame.contentWindow.File([file], file.name)
  if (saved || /\.ssproj$/i.test(file.name)) {
    await events.invoke('openfal.read', local)
    signal.throwIfAborted()
    events.fire('doc.setName', file.name)
    if (saved) {
      events.fire('openfal.restoreSequences', saved.sequences ?? [])
      editor.layers.setActive(editor.layers.list()[saved.active]?.id ?? null)
      events.fire('preferences.suspend')
      try {
        await editor.viewport.setView(saved.view, { signal })
        scene.camera.ortho = saved.ortho
        events.fire('camera.setControlMode', saved.cameraMode)
        events.fire('tool.setCoordSpace', saved.space)
        if (saved.tool !== events.invoke('tool.active')) events.fire(saved.tool ? 'tool.' + saved.tool : 'tool.deactivate')
        if (saved.panel === 'timeline') events.fire('timelinePanel.toggle')
        if (saved.panel === 'splatData') events.fire('dataPanel.toggle')
        if (saved.settings) events.fire('settingsPanel.setVisible', true)
        if (saved.overlays) events.fire('overlaysPanel.setVisible', true)
        frame.contentDocument.body.classList.toggle('collapsed', saved.collapsed)
      } finally {
        events.fire('preferences.resume')
      }
    }
  } else {
    await events.invoke('import', [{ filename: local.name, contents: local }], false, { signal, throwOnError: true })
    await editor.viewport.focus('scene', undefined, { signal })
  }
  if (!editor.layers.list().length) throw Error('The file contains no scene layers.')
  events.fire('doc.saved')
}

async function prepareScene({ scene, editor }, signal) {
  const { events } = scene
  if (events.invoke('colorPanel.pending'))
    throw Error('Choose Apply in the color panel to keep your color changes first.')
  events.fire('timeline.setPlaying', false)
  await events.invoke('sequence.idle')
  const info = await editor.inspect.scene({ signal })
  if (info.busy) throw Error('Wait for the import or render to finish and try again.')
  if (!info.layers.length) throw Error('Add a layer first.')
  return info
}

async function snapshot(session, signal) {
  const { scene, frame, MemoryFileSystem } = session
  const { events } = scene
  const info = await prepareScene(session, signal)
  // Background and lens settings are already stored in the native document.
  const { background, ...view } = info.view
  const memory = new MemoryFileSystem()
  await events.invoke('queue', () => events.invoke('openfal.write', memory, signal))
  signal.throwIfAborted()
  const archive = memory.results.get('scene.ssproj')
  if (!archive?.byteLength) throw Error('Could not save this scene. Export a project file from the File menu.')
  return {
    file: new File([archive], info.document.name || 'scene.ssproj'),
    sequences: events.invoke('openfal.sequences'),
    active: info.layers.findIndex((layer) => layer.id === info.activeLayer),
    ortho: scene.camera.ortho,
    cameraMode: events.invoke('camera.controlMode'),
    panel: session.panel,
    settings: events.invoke('settingsPanel.visible'),
    overlays: events.invoke('overlaysPanel.visible'),
    collapsed: frame.contentDocument.body.classList.contains('collapsed'),
    space: events.invoke('tool.coordSpace'),
    tool: events.invoke('tool.active'),
    view,
  }
}

function mount({ $, controls, out, run, status, describe, action, input }) {
  controls.innerHTML = `<label>3D splat file<input type="file" accept="${extensions}"></label>
    <p>Open a Gaussian PLY, SPLAT, KSPLAT, SPZ, SOG or SSPROJ file. Files stay on this device.</p>
    <button data-example>Try the violet ring</button>
    <div class="mf-bars"><button data-undo>Undo</button><button data-redo>Redo</button>
    <button data-export>Export visible layers as PLY</button></div>
    <p>Use File → Import to add layers. Render saves the camera view as a picture or video. File → Save As downloads a project with the current frame. Use Save project here to keep all frames of a sequence.</p>
    <small><a href="./splat/LICENSE.txt" target="_blank" rel="noopener">Editor licenses</a></small>`
  const file = controls.querySelector('input')
  const example = $('[data-example]')
  const undo = $('[data-undo]')
  const redo = $('[data-redo]')
  const download = $('[data-export]')
  const close = $('[data-reset]')
  let current, closed = false
  out.style.position = 'relative'
  run.textContent = 'Open scene'
  close.textContent = 'Close scene'
  $('[data-info]').textContent = 'Requires a browser with WebGPU. Save a local version before leaving.'
  const update = () => {
    if (closed) return
    const editor = current?.editor
    const layers = editor?.layers.list() || []
    undo.disabled = !editor?.history.canUndo()
    redo.disabled = !editor?.history.canRedo()
    download.disabled = !layers.some((layer) => layer.visible && layer.total > 0)
    close.disabled = !editor
    describe({ layers: layers.map(({ name, visible, total, selected }) => ({ name, visible, total, selected })) })
  }
  const reset = () => {
    const previous = current
    current = null
    release(previous)
    out.innerHTML = '<p>Open a scene to move, recolor or remove parts of a 3D capture.</p>'
    update()
    status('Ready')
  }
  const mayClose = () => !current || confirm('Close this scene? Any changes since your last save will be lost.')
  close.onclick = () => {
    if (mayClose()) reset()
  }
  reset()
  if (!navigator.gpu) {
    out.innerHTML = '<p>This editor needs WebGPU. Turn on hardware acceleration and open this page over HTTPS or localhost in a browser with WebGPU.</p>'
    status('WebGPU is unavailable in this browser.')
    file.disabled = example.disabled = run.disabled = true
    return () => { closed = true }
  }
  async function open(blob, signal, saved) {
    if (!blob?.size) throw Error('Choose a nonempty 3D scene file.')
    if (current && !mayClose()) throw Error('The current scene is still open.')
    status('Starting the 3D editor…')
    const next = await start(out, signal)
    try {
      status('Opening the scene…')
      await readScene(next, blob, saved, signal)
      signal.throwIfAborted()
    } catch (error) {
      if (!signal.aborted) release(next)
      throw Error('Could not open this file. Choose a Gaussian splat or a saved scene. ' + error.message)
    }
    const previous = current
    current = next
    release(previous)
    // Reparenting an iframe (including replaceChildren with the same frame)
    // reloads its document, losing both the WebGPU scene and the editor API.
    for (const child of [...out.childNodes]) if (child !== next.frame) child.remove()
    next.frame.style.position = next.frame.style.visibility = ''
    for (const event of ['historyChanged', 'documentChanged', 'selectionChanged']) next.editor.on(event, update)
    update()
    status('Drag to orbit. Select points to edit them, then save the project on this device.')
  }
  run.onclick = () => file.click()
  file.onchange = () => {
    const [blob] = file.files
    file.value = ''
    if (blob) action((signal) => open(blob, signal))
  }
  example.onclick = () => action((signal) => open(ringExample(), signal))
  for (const [button, method] of [[undo, 'undo'], [redo, 'redo']]) {
    button.onclick = () => action(async (signal) => {
      await current.editor.history[method]({ signal })
      update()
    })
  }
  download.onclick = () => action(async (signal) => {
    const session = current
    await prepareScene(session, signal)
    status('Exporting visible layers…')
    await session.editor.files.export({ scope: 'visible_layers', format: 'ply', filename: 'openfal.ply' }, { signal })
    signal.throwIfAborted()
    status('PLY download requested. Save the project to keep layers and camera settings.')
  })
  projectShelf(controls, '3D splat', {
    action,
    status,
    snapshot(signal) {
      if (!current) throw Error('Open a scene before saving.')
      status('Saving the scene on this device…')
      return snapshot(current, signal)
    },
    restore: (saved, signal) => open(saved.file, signal, saved),
    onSaved: () => current?.scene.events.fire('doc.saved'),
  })
  if (input?.blob) {
    const blob = input.blob
    action((signal) => open(new File([blob], input.name || blob.name || 'scene.ply'), signal))
  }
  return () => {
    closed = true
    release(current)
    current = null
  }
}

export const splatTool = { contract: 1, version, mount }
