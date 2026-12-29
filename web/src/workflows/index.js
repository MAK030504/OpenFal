import { workflowProgress } from './checkpoints.js'
import { workflowEdits } from './edits.js'
import { boardControls } from './board.js'
import { createRunView } from './run-view.js'
import { displayName, readyName } from '../model-choice'
import { mountSteps } from './steps.js'
import Drawflow from 'drawflow'
import { createNodes } from './nodes.js'
import { schedule, execute } from './execute.js'
import { fileData } from '../console/file-data.js'
import { db, list, saveAsset, download } from '../console/store.js'
import {
  inputType,
  kinds,
  starter,
  template,
  mediaTemplates,
  presets,
  sizes,
  readGraph,
  plan,
} from './graph.js'
import './workflows.css'

function upstreamAssets(graph, output) {
  const parents = new Set([Number(output)])
  for (const { node, source, frames } of plan(graph).reverse()) {
    if (!parents.has(node.id)) continue
    if (source) parents.add(source)
    for (const parent of frames) parents.add(parent)
  }
  return [...new Set(graph.nodes.filter((n) => n.type === 'asset' && parents.has(n.id)).map((n) => n.model))]
}

export function mountWorkflows(root, { runner, modules, overrides }) {
  const registry = createNodes({ runner, modules, overrides })
  const cache = new Map()
  const requests = new Map()
  const memory = workflowProgress(registry, cache, requests)
  let loading = 0
  let completed
  const identity = (graph) => JSON.stringify([graph.nodes.map(({ x, y, ...n }) => n), graph.edges])
  const previews = new Map()
  function release(id) {
    if (previews.has(id)) URL.revokeObjectURL(previews.get(id))
    previews.delete(id)
  }
  root.innerHTML = `
  <p class="wf-intro">Connect text, pictures, video and speech to make a finished image or film. Start with the example or open a saved project.</p>
  <div class="wf-toolbar"><h2><a href="#templates" title="Browse workflow templates">Workflows ↗</a></h2>
    <input aria-label="Workflow name" maxlength="80">
    <select aria-label="Open workflow"></select>
    <button data-undo>Undo</button><button data-redo>Redo</button><button data-save title="Save your workflow and completed steps in this browser">Save</button><button data-clear-progress hidden>Clear saved results</button><button data-versions>Versions</button><button data-hosted>Hosted · key</button><button data-import>Import</button><input type="file" accept=".json,.zip" hidden>
    <button data-export title="Workflow settings only">Export</button><button data-pack title="Include the workflow, reference images and current outputs">Save ZIP</button><button data-replay title="Keep completed nodes whose inputs have not changed">Run changes</button><button data-stop hidden>Stop</button><button class="primary" data-run>▶ Run workflow</button>
  </div>
  <div class="wf-feedback">
  <div class="wf-meter" hidden><progress aria-label="Workflow progress"></progress><b></b></div>
  <div class="wf-note" role="status"></div></div>
  <div class="wf-board"><div class="wf-canvas" aria-label="Workflow canvas"></div>
    <div class="wf-tools"><b>Add node</b><select aria-label="More node types"><option value="">More nodes ＋</option></select></div>
    <div class="wf-scale"><button aria-label="Zoom out">−</button><button>Fit</button><button aria-label="Zoom in">+</button><button data-arrange title="Lay out the graph by dependency">Arrange</button><button data-undo-layout hidden>Undo layout</button></div>
  </div>
  <div class="wf-trace" aria-label="Run steps"></div>`
  const $ = (s) => root.querySelector(s)
  const canvas = $('.wf-canvas'),
    editor = new Drawflow(canvas),
    title = $('input'),
    saved = $('select')
  const note = (message) => ($('.wf-note').textContent = message)
  const help =
    'Drag between ports to connect. Select a wire and press Delete to disconnect. Drag the canvas to pan.'
  editor.start()
  editor.on('nodeRemoved', (id) => {
    release(Number(id))
    cache.delete(Number(id))
    runView.clear()
  })
  editor.zoom_min = 0.3
  const getNodes = () => Object.values(editor.export().drawflow.Home.data)
  const element = (id) => $('#node-' + id)
  const storageKey = 'openfal.workflows.v1'
  const savedWorkflows = () => JSON.parse(localStorage.getItem(storageKey) || '[]')
  function refresh() {
    saved.replaceChildren(
      new Option('Open workflow', ''),
      new Option('Browser template', 'browser'),
      new Option('ComfyUI template', 'comfyui'),
      new Option('Campaign sizes', 'variants'),
      new Option('Photo treatment', 'photo'),
      ...Object.entries(mediaTemplates).map(([id, [label]]) => new Option(label, id)),
      new Option('fal model', 'fal'),
      new Option('Replicate', 'replicate'),
      new Option('ImagineArt', 'imagineart'),
      new Option('Local endpoint', 'deployment'),
    )
    try {
      savedWorkflows().forEach(({ name }, i) => saved.add(new Option(name, String(i))))
    } catch {
      note('Browser storage unavailable. Use Export.')
    }
  }
  function add({
    type,
    x,
    y,
    prompt = '',
    seed = 42,
    model = '',
    size = 'auto',
    ratio = '16:9',
    seconds = 3,
    format = 'mp4',
  }) {
    const kind = kinds[type]
    const label = kind.title
    const seedControl = '<label>Seed<input type="number" min="0" max="2147483647"></label>'
    const selector = (name) => '<select aria-label="' + name + '"></select>'
    let fields
    if (type === 'prompt' || type === 'suffix')
      fields = '<textarea aria-label="' + label + '" maxlength="2000" rows="4"></textarea>'
    else if (type === 'output')
      fields =
        '<a download="workflow.png" hidden><img alt="Workflow result">Download image ↓</a><span>Run to preview</span><div class="wf-result"><button data-keep hidden>Keep in Assets</button><button data-edit hidden>Edit result</button></div>'
    else if (type === 'audioOutput')
      fields =
        '<audio controls hidden></audio><a hidden download>Download speech ↓</a><span>Run to preview</span>'
    else if (type === 'sprite') fields = '<small>16 × 16 · Browser · 35.6 MB</small>' + seedControl
    else if (type === 'videoOutput')
      fields =
        '<video controls playsinline hidden></video><a hidden download>Download video ↓</a><span>Run to preview</span>'
    else if (['clip', 'narrate', 'ltx', 'wan'].includes(type))
      fields = ['clip', 'narrate'].includes(type)
        ? '<small>Browser · One caption per line</small>'
        : '<a href="#tools/ai-video-generator">Local GPU · ' +
          (type === 'ltx' ? 'LTX manual setup and model terms' : 'Set up Wan') + ' ↗</a>' + seedControl
    else if (type === 'dub') fields = '<small>Video + speech · Replaces original sound</small>'
    else if (presets[type])
      fields = (type === 'speech' ? '<small>Browser · About 97 MB</small>' : '') + selector(label + ' preset')
    else if (type === 'subject') fields = '<small>People and objects · 4.6 MB</small>'
    else if (type === 'cutout') fields = '<small>MediaPipe · On-device portrait mask</small>'
    else if (type === 'pair')
      fields = '<small>Each photo fills half of the frame. Center crop · 1024 × 576</small>'
    else if (type === 'asset')
      fields =
        selector('Saved asset') +
        '<button data-upload>Choose a picture</button><a href="#assets">Open Assets ↗</a>'
    else if (type === 'fal' || kind.provider === 'fal')
      fields =
        '<small>Paid · ' +
        (kind.category || 'text-to-image') +
        '</small><button data-key>Connect provider key</button>' +
        selector('fal endpoint') +
        seedControl
    else if (type === 'deployment')
      fields = selector('Local endpoint') + '<a href="#deployments">Deployments ↗</a>' + seedControl
    else if (type === 'comfyui' || type === 'localEdit')
      fields =
        '<small>On this computer</small>' +
        selector('Local image model') +
        '<select data-size aria-label="Image size"></select>' +
        seedControl
    else if (kind.paid)
      fields = '<small>Paid · ' + (type === 'replicate' ? 'FLUX.1 Schnell' : 'ImagineArt 1.5') + '</small>'
    else fields = '<small>Browser · Procedural</small>' + seedControl
    if (type === 'browser' || type === 'comfyui')
      fields += type === 'browser'
        ? '<button data-swap type="button">Use a local image model</button>'
        : '<button data-swap type="button">Use Landscape Studio</button>'
    if (kind.out === 'video') {
      if (type !== 'dub')
        fields +=
          '<label>Shape<select data-shape><option>16:9</option><option>9:16</option><option>1:1</option></select></label>'
      if (['clip', 'narrate', 'ltx', 'wan'].includes(type))
        fields +=
          '<label>Seconds<select data-seconds>' +
          (['clip', 'narrate'].includes(type) ? '<option>2</option>' : '') +
          '<option>3</option><option>4</option><option>5</option></select></label>'
      if (['clip', 'narrate', 'dub'].includes(type))
        fields +=
          '<label>Export format<select data-format><option value="auto">Best available</option><option value="mp4">MP4</option><option value="webm">WebM</option></select></label>'
    }
    if (['wan', 'ltx', 'falVideo', 'falAnimate'].includes(type))
      fields += '<a data-original hidden download>Download original clip ↓</a>'
    if (type === 'pair') fields = '<div class="wf-input-labels">Left picture · Right picture</div>' + fields
    else if (kind.frames)
      fields =
        '<div class="wf-input-labels">Text · ' +
        (kind.narration ? 'Audio · ' : '') +
        (kind.required
          ? 'Reference image'
          : type === 'ltx'
            ? 'First and last frames optional'
            : 'Optional image') +
        '</div>' +
        fields
    const id = editor.addNode(
      type,
      +!!kind.in + (kind.frames || 0) + Number(!!kind.narration),
      +!!kind.out,
      x,
      y,
      type,
      {},
      '<div class="wf-head">' +
        kind.title +
        '<button aria-label="Remove ' +
        kind.title +
        '">×</button></div>' +
        fields,
    )
    const node = element(id)
    if (kind.frames || kind.narration) {
      const labels = [
        'Prompt',
        kind.required ? 'Reference image' : 'First frame (optional)',
        'Last frame (optional)',
      ]
      node.querySelectorAll('.inputs .input').forEach((port, i) => {
        port.title =
          type === 'pair'
            ? ['Left picture', 'Right picture'][i]
            : kind.narration
              ? [kind.in === 'text' ? 'Captions' : 'Video', 'Speech', 'Picture (optional)'][i]
              : labels[i]
        port.dataset.medium = inputType(kind, i + 1)
      })
    }
    if (kind.out === 'video' && type !== 'dub') node.querySelector('[data-shape]').value = ratio
    if (['clip', 'narrate', 'ltx', 'wan'].includes(type))
      node.querySelector('[data-seconds]').value = String(seconds)
    if (['clip', 'narrate', 'dub'].includes(type)) node.querySelector('[data-format]').value = format
    if (kind.out) node.querySelector('.outputs .output').dataset.medium = kind.out
    node.querySelector('button').onclick = () => editor.removeNodeId('node-' + id)
    if (type === 'prompt' || type === 'suffix') node.querySelector('textarea').value = prompt
    const swap = node.querySelector('[data-swap]')
    if (swap) swap.onclick = guard(() => {
      const graph = snapshot()
      const image = graph.nodes.find((item) => item.id === Number(id))
      if (type === 'browser') {
        image.type = 'comfyui'
        image.size = 'wide'
        image.model = readyName(runner.status)
      } else {
        image.type = 'browser'
        image.model = ''
        delete image.size
      }
      load(graph, true)
      if (image.type === 'comfyui' && !image.model) {
        note('Set up a local image model, then return to run this project.')
        runner.open()
      }
    })
    if (type === 'output') {
      const keep = node.querySelector('[data-keep]')
      const edit = node.querySelector('[data-edit]')
      let pending = false
      async function store(open) {
        if (pending) return
        pending = true
        const image = node.querySelector('img').src
        try {
          let key = keep.dataset.asset
          if (!key || !(await db.assets.get(key))) {
            const graph = completed?.graph
            const parents = graph ? upstreamAssets(graph, id) : []
            key = await saveAsset(image, graph?.name || title.value, 'Workflows', {
              parents,
              workflow: graph?.name,
              step: id,
            })
          }
          if (node.querySelector('img').src !== image) return
          keep.dataset.asset = key
          keep.textContent = 'View in Assets'
          if (open) location.hash = open + '/' + key
          else note('Saved to Assets on this device.')
        } catch (e) {
          note(e.message)
        } finally {
          pending = false
        }
      }
      keep.onclick = () => store(keep.dataset.asset ? 'assets' : '')
      edit.onclick = () => store('editor')
    }
    if (presets[type]) {
      const select = node.querySelector('select')
      for (const option of presets[type])
        select.add(new Option(option + (type === 'upscale' && !option.includes('×') ? '×' : ''), option))
      if (model) select.value = model
    }
    const key = node.querySelector('[data-key]')
    if (key) key.onclick = () => runner.open(true)
    if (['asset', 'deployment', 'fal'].includes(type) || kind.provider === 'fal') {
      const select = node.querySelector('select')
      const fallback = type === 'fal' ? 'fal-ai/flux/schnell' : kind.initial || ''
      const update = (rows) => {
        const current = select.value || model || fallback
        const byID = new Map(rows)
        if (current && !byID.has(current)) byID.set(current, current)
        select.replaceChildren(new Option('Choose ' + kind.title.toLowerCase(), ''))
        for (const [value, name] of byID) select.add(new Option(name, value))
        select.value = current
      }
      update([])
      let loading = false
      const options = async () => {
        if (loading) return
        loading = true
        try {
          if (type === 'asset') update((await list('assets')).map((x) => [x.id, x.name]))
          if (type === 'deployment' && runner.status)
            update(
              (await runner.control({ action: 'summary' })).apps.map((x) => [
                x.name,
                x.name + ' · v' + x.rev + (x.paused ? ' (paused)' : ''),
              ]),
            )
          if (type === 'fal' || kind.provider === 'fal')
            update(
              (await modules.catalog.index())
                .filter((x) => x.category === (kind.category || 'text-to-image') && x.kind === 'inference')
                .map((x) => [x.id, x.id]),
            )
        } catch (e) {
          note(e.message)
        } finally {
          loading = false
        }
      }
      options()
      select.onfocus = options
      if (type === 'asset')
        node.querySelector('[data-upload]').onclick = () => {
          const input = document.createElement('input')
          input.type = 'file'
          input.accept = 'image/png,image/jpeg,image/webp'
          input.onchange = async () => {
            const file = input.files[0]
            if (!file) return
            try {
              const data = await fileData(file)
              if (!node.isConnected || run.disabled) return
              const key = await saveAsset(data, file.name, 'Uploads')
              select.add(new Option(file.name, key, true, true))
              select.value = key
              edits.capture()
              note('Added to Assets on this device.')
            } catch (e) {
              note(e.message)
            }
          }
          input.click()
        }
    }
    if (node.querySelector('input')) node.querySelector('input').value = seed
    if (type === 'comfyui' || type === 'localEdit') {
      const select = node.querySelector('select')
      const format = node.querySelector('[data-size]')
      for (const [value, [label]] of Object.entries(sizes)) format.add(new Option(label, value))
      format.value = size
      const options = (current) => {
        const choices = runner.status?.models || []
        select.replaceChildren(new Option('Best for this computer', ''))
        for (const m of new Set([...choices, ...(current ? [current] : [])])) {
          const restricted = /^(sd_xl_base_1\.0|v1-5-pruned-emaonly)\.safetensors$/.test(m)
          const label = displayName(m) + (restricted ? ' · Restricted' : '')
          select.add(new Option(label, m))
        }
        select.value = current
      }
      options(model || readyName(runner.status))
      select.onfocus = () => options(select.value)
    }
    return id
  }
  function snapshot() {
    const nodes = getNodes()
    return readGraph({
      version: 1,
      name: title.value,
      nodes: nodes.map((n) => {
        const node = element(n.id)
        return {
          id: Number(n.id),
          type: n.name,
          x: n.pos_x,
          y: n.pos_y,
          prompt: node.querySelector('textarea')?.value,
          seed: node.querySelector('input')?.valueAsNumber,
          model: node.querySelector(
            'select:not([data-wire],[data-shape],[data-seconds],[data-format],[data-size])',
          )?.value,
          size: node.querySelector('[data-size]')?.value,
          ratio: node.querySelector('[data-shape]')?.value,
          seconds: node.querySelector('[data-seconds]')
            ? Number(node.querySelector('[data-seconds]').value)
            : undefined,
          format: node.querySelector('[data-format]')?.value,
        }
      }),
      edges: nodes.flatMap((n) =>
        (n.outputs.output_1?.connections || []).map((c) => [
          Number(n.id),
          Number(c.node),
          Number(c.output.split('_')[1]),
        ]),
      ),
    })
  }
  const board = boardControls({
    editor,
    canvas,
    element,
    getNodes,
    tools: $('.wf-tools'),
    scale: $('.wf-scale'),
  })
  const { fit } = board
  const stepHelp = 'Choose the source for each step, or switch to the graph to move nodes.'
  const inSteps = mountSteps({
    root,
    editor,
    getNodes,
    element,
    fit,
    onMode: (active) => {
      if ([stepHelp, help].includes($('.wf-note').textContent)) note(active ? stepHelp : help)
    },
  })
  const runView = createRunView({ root, element, inSteps, focus: board.focus })
  let edits
  function load(raw, editing = false) {
    const graph = readGraph(raw)
    for (const id of previews.keys()) release(id)
    loading++
    if (!editing) {
      memory.reset()
      $('[data-clear-progress]').hidden = true
      cache.clear()
      completed = undefined
    }
    $('[data-replay]').textContent = 'Run changes'
    board.clear()
    runView.clear()
    editor.clear()
    title.value = graph.name
    // Drawflow.clear() retains its counter. Preserve IDs used by saved edges,
    // published input names, archive filenames and resumable step records.
    for (const node of graph.nodes) {
      editor.nodeId = node.id
      add(node)
    }
    editor.nodeId = Math.max(0, ...graph.nodes.map((node) => node.id)) + 1
    for (const [a, b, port = 1] of graph.edges)
      editor.addConnection(a, b, 'output_1', 'input_' + port)
    fit()
    note(inSteps() ? stepHelp : help)
    if (editing) {
      edits?.remember()
      if (completed && identity(completed.graph) === identity(snapshot()))
        showOutputs(schedule(completed.graph, cache, true), completed.results)
    } else edits?.reset()
  }
  const extra = $('.wf-tools select')
  const addToCanvas = (type) => {
    const count = getNodes().length
    if (count >= 32) return note('This workflow already has 32 nodes.')
    const id = add({
      type,
      x: (canvas.clientWidth / 2 - editor.canvas_x) / editor.zoom - 120 + (count % 4) * 20,
      y: (canvas.clientHeight * 0.58 - editor.canvas_y) / editor.zoom,
    })
    runView.clear()
    if (inSteps()) element(id).scrollIntoView({ block: 'center' })
  }
  for (const [type, kind] of Object.entries(kinds)) {
    if (!['prompt', 'browser', 'comfyui', 'output'].includes(type)) {
      extra.add(new Option(kind.title, type))
      continue
    }
    const button = document.createElement('button')
    button.textContent = '+ ' + kind.title
    button.onclick = () => addToCanvas(type)
    $('.wf-tools').insertBefore(button, extra)
  }
  extra.onchange = () => {
    if (extra.value) addToCanvas(extra.value)
    extra.value = ''
  }
  const [minus, reset, plus] = root.querySelectorAll('.wf-scale button')
  minus.onclick = () => editor.zoom_out()
  plus.onclick = () => editor.zoom_in()
  reset.onclick = fit
  const guard = (fn) => async () => {
    try {
      await fn()
    } catch (e) {
      note(e.message)
    }
  }
  $('[data-arrange]').onclick = guard(() => {
    board.arrange()
    note('Arranged by connection. Undo layout restores the previous positions.')
  })
  async function verifiedAssets(graph) {
    const valid = new Set()
    for (const { id, type, model } of graph.nodes) {
      if (type !== 'asset' || !cache.has(id)) continue
      const asset = await db.assets.get(model)
      if (asset && asset.data === cache.get(id).value) valid.add(id)
    }
    return valid
  }
  const reusable = (steps) => steps.filter((s) => s.reuse).map((s) => s.node.id)
  async function reopen(graph) {
    load(graph)
    const ticket = loading
    note('Opened your copy · ' + graph.name)
    const restore = await memory.open(snapshot())
    if (ticket !== loading || run.disabled || identity(snapshot()) !== identity(graph)) return
    restore()
    if (!cache.size && !requests.size) return
    $('[data-clear-progress]').hidden = false
    const assets = await verifiedAssets(graph)
    if (ticket !== loading || run.disabled || identity(snapshot()) !== identity(graph)) return
    const steps = schedule(graph, cache, true, assets)
    const results = []
    for (const { node, reuse } of steps) {
      if (!reuse) {
        cache.delete(node.id)
        continue
      }
      const field = { output: 'image', videoOutput: 'video', audioOutput: 'audio' }[node.type]
      if (field) results.push({ node, [field]: cache.get(node.id).value })
    }
    completed = { graph, results }
    showOutputs(steps, results)
    const unfinished = steps.some((s) => !s.reuse)
    if (unfinished) replay.textContent = 'Resume'
    note('Restored ' + cache.size + ' steps · ' + graph.name +
      (requests.size ? ' · Resume to check existing jobs.' : unfinished ? ' · Resume to finish.' : ''))
  }
  saved.onchange = guard(async () => {
    const value = saved.value
    saved.value = ''
    if (value) {
      if (/^\d+$/.test(value)) await reopen(savedWorkflows()[Number(value)])
      else load(template(value))
      history.replaceState(null, '', '#workflows' + (Object.hasOwn(mediaTemplates, value) ? '/' + value : ''))
    }
  })
  $('[data-save]').onclick = guard(async () => {
    const graph = snapshot()
    const all = savedWorkflows().filter((g) => g.name !== graph.name)
    let steps
    try {
      steps = schedule(graph, cache, true, await verifiedAssets(graph))
    } catch {
      // Incomplete boards may be saved as drafts without any results.
      steps = []
    }
    const ids = new Set(steps.map((s) => s.node.id))
    for (const id of requests.keys()) if (!ids.has(id)) requests.delete(id)
    localStorage.setItem(storageKey, JSON.stringify([graph, ...all]))
    refresh()
    try {
      await memory.replace(graph, reusable(steps), true)
      $('[data-clear-progress]').hidden = false
      note('Saved in this browser · ' + graph.name + ' · Completed steps will be kept here.')
    } catch {
      note('Saved the workflow only. Free browser storage or save a ZIP to keep your results.')
    }
  })
  $('[data-clear-progress]').onclick = guard(async () => {
    const graph = snapshot()
    if (!memory.matches(graph)) throw Error('Open the saved copy before clearing results.')
    if (!confirm('Remove saved results and job links from this browser? Jobs already sent may keep running.')) return
    await memory.clear()
    load(graph)
    note('Cleared results. Save again to keep future steps.')
  })
  const file = $('[type=file]')
  $('[data-import]').onclick = () => file.click()
  file.onchange = guard(async () => {
    const source = file.files[0]
    file.value = ''
    if (!source) return
    if (source.size > 64 * 1024 * 1024) throw Error('Choose a project up to 64 MB.')
    const sig = new Uint8Array(await source.slice(0, 2).arrayBuffer())
    if (sig[0] === 80 && sig[1] === 75) {
      const { readProject } = await import('./archive.js')
      const { graph, images } = await readProject(new Uint8Array(await source.arrayBuffer()))
      if (run.disabled) throw Error('Wait for the current run to finish before importing.')
      if (images.length) {
        if (
          !confirm(
            'Add ' +
              images.length +
              ' reference image' +
              (images.length === 1 ? '' : 's') +
              ' to Assets on this device and open this workflow?',
          )
        )
          return
        await db.transaction('rw', db.assets, () => db.assets.bulkAdd(images))
      }
      load(graph)
    } else {
      if (source.size > 512000) throw Error('Workflow exceeds 500 KB.')
      const graph = readGraph(JSON.parse(await source.text()))
      plan(graph)
      load(graph)
    }
    history.replaceState(null, '', '#workflows')
  })
  $('[data-export]').onclick = guard(() => {
    const graph = snapshot()
    plan(graph)
    const a = document.createElement('a')
    a.download = graph.name + '.json'
    a.href = URL.createObjectURL(new Blob([JSON.stringify(graph, null, 2)], { type: 'application/json' }))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  })
  $('[data-pack]').onclick = guard(async () => {
    const graph = snapshot()
    const same = completed && identity(completed.graph) === identity(graph)
    const results = same ? completed.results : []
    const refs = new Set(graph.nodes.filter((n) => n.type === 'asset').map((n) => n.model))
    if (
      refs.size &&
      !confirm(
        'Include ' +
          refs.size +
          ' reference image' +
          (refs.size === 1 ? '' : 's') +
          ' from Assets in the ZIP? Anyone with the file can see them.',
      )
    )
      return
    const { projectZip } = await import('./archive.js')
    const zip = await projectZip(graph, (id) => db.assets.get(id), results)
    download(zip, graph.name.replace(/[^a-z0-9_ .-]/gi, '_') + '.zip')
    note(
      'Saved workflow ZIP · ' +
        refs.size +
        ' references · ' +
        results.length +
        ' outputs' +
        (completed && !same ? ' · Run your changes to include new outputs.' : ''),
    )
  })
  const run = $('[data-run]')
  const replay = $('[data-replay]'),
    stop = $('[data-stop]')
  let stopped = false,
    controller
  stop.onclick = () => {
    stopped = true
    controller?.abort()
    note('Stopping after the current operation. Check Queue for submitted work.')
  }
  function showOutputs(steps, results) {
    for (const { node } of steps) {
      const link = element(node.id).querySelector('[data-original]')
      const clip = cache.get(node.id)?.value
      if (!link || !(clip instanceof Blob)) continue
      const url = URL.createObjectURL(clip)
      previews.set(node.id, url)
      link.href = url
      link.download = node.type + '-original.' + clip.type.slice(6)
      link.hidden = false
      editor.updateConnectionNodes('node-' + node.id)
    }
    for (const { node, image, video, audio } of results) {
      const row = element(node.id)
      if (video || audio) {
        const url = URL.createObjectURL(video || audio)
        previews.set(node.id, url)
        const link = row.querySelector('a'),
          player = row.querySelector('video, audio')
        link.href = player.src = url
        link.download = audio ? 'workflow.wav' : 'workflow.' + video.type.slice(6)
        player.hidden = link.hidden = false
        row.querySelector('span').hidden = true
        editor.updateConnectionNodes('node-' + node.id)
        continue
      }
      row.querySelector('a').href = row.querySelector('img').src = image
      row.querySelector('a').download =
        'workflow.' +
        (image.startsWith('data:image/jpeg') ? 'jpg' : image.startsWith('data:image/webp') ? 'webp' : 'png')
      row.querySelector('[data-keep]').hidden =
        row.querySelector('a').hidden =
        row.querySelector('[data-edit]').hidden =
          false
      row.querySelector('span').hidden = true
      editor.updateConnectionNodes('node-' + node.id)
    }
  }
  async function start(changes) {
    const graph = snapshot()
    for (const node of graph.nodes)
      if (['comfyui', 'localEdit'].includes(node.type) && !node.model && readyName(runner.status)) {
        node.model = readyName(runner.status)
        const select = element(node.id).querySelector('[aria-label="Local image model"]')
        if (!Array.from(select.options).some((o) => o.value === node.model))
          select.add(new Option(node.model, node.model))
        select.value = node.model
      }
    const assets = await verifiedAssets(graph)
    if (run.disabled || identity(snapshot()) !== identity(graph)) return
    const steps = schedule(graph, cache, changes, assets)
    if (requests.size && !changes &&
      !confirm('Some jobs may still be running. Start over and pay again for any paid steps? Choose Cancel, then Resume to check them first.'))
      return
    const work = steps.filter((s) => !s.reuse)
    const paid = work.filter(({ node }) => kinds[node.type].paid)
    for (const { node } of work) {
      const kind = kinds[node.type]
      const provider = kind.provider || node.type
      if (
        ((provider === 'comfyui' || (node.type === 'upscale' && node.model === 'GPU 2×')) &&
          !runner.status?.comfy) ||
        (node.type === 'deployment' && !runner.status) ||
        (kinds[node.type].paid && !runner.status?.providers.includes(provider))
      ) {
        runner.open()
        return note('Finish setup to run ' + kinds[node.type].title + ', then try again.')
      }
      if (['comfyui', 'localEdit'].includes(node.type) && !runner.status.models.includes(node.model)) {
        if (!node.model) runner.open()
        return note(
          node.model
            ? 'This model is missing. Pick an installed model or choose Best for this computer.'
            : 'Choose Best for this computer to finish image setup, then run the workflow again.',
        )
      }
      if ((['deployment', 'asset', 'fal'].includes(node.type) || provider === 'fal') && !node.model)
        throw Error('Choose ' + kinds[node.type].title + '.')
    }
    if (
      work.some(({ node }) => ['localEdit', 'ltx', 'wan'].includes(node.type)) &&
      !confirm(
        'Use these prompts and pictures on your connected computer? It may keep copies of the pictures.',
      )
    )
      return note('Cancelled before sending to ComfyUI.')
    if (
      paid.length &&
      !confirm(
        'Continue with ' +
          paid.length +
          ' paid steps? Existing jobs are checked first when resuming. New requests send prompts and any attached images to ' +
          paid
            .map(({ node }) =>
              node.type === 'fal' || kinds[node.type].provider === 'fal' ? node.model : node.type,
            )
            .join(', ') +
          '.',
      )
    )
      return
    completed = undefined
    stopped = false
    controller = new AbortController()
    stop.hidden = false
    run.disabled =
      replay.disabled =
      saved.disabled =
      title.disabled =
      $('[data-hosted]').disabled =
      $('[data-versions]').disabled =
      $('[data-save]').disabled =
      $('[data-import]').disabled =
      $('[data-pack]').disabled =
      $('[data-export]').disabled =
        true
    $('[data-clear-progress]').disabled = true
    $('[data-undo]').inert = $('[data-redo]').inert = true
    $('.wf-board').inert = true
    runView.start(steps)
    for (const { node } of steps) {
      const original = element(node.id).querySelector('[data-original]')
      if (original) {
        original.hidden = true
        original.removeAttribute('href')
        release(node.id)
      }
      if (node.type === 'videoOutput' || node.type === 'audioOutput') {
        const row = element(node.id)
        const video = row.querySelector('video, audio')
        video.pause()
        video.removeAttribute('src')
        video.load()
        video.hidden = row.querySelector('a').hidden = true
        row.querySelector('a').removeAttribute('href')
        row.querySelector('span').hidden = false
        release(node.id)
      }
      if (node.type === 'output') {
        const row = element(node.id)
        const keep = row.querySelector('[data-keep]')
        delete keep.dataset.asset
        keep.textContent = 'Keep in Assets'
        keep.hidden = row.querySelector('a').hidden = row.querySelector('[data-edit]').hidden = true
        row.querySelector('span').hidden = false
        row.querySelector('img').removeAttribute('src')
      }
    }
    try {
      if (!changes) requests.clear()
      let keeping = await memory.replace(graph, reusable(steps))
      if (keeping) $('[data-clear-progress]').hidden = false
      let warning = ''
      const { results, errors } = await execute(steps, cache, registry, {
        requests,
        checkpoint: async (id) => {
          if (!keeping) return
          try {
            await memory.checkpoint(id)
          } catch {
            keeping = false
            warning = ' · Progress could not be saved. Keep this tab open and save a ZIP.'
          }
        },
        stopped: () => stopped,
        signal: controller.signal,
        report: (node, state, phase) => {
          runView.report(node, state, phase)
          note(kinds[node.type].title + ' · ' + state)
        },
      })
      completed = { graph, results }
      replay.textContent = errors.length ? 'Retry failed steps' : stopped ? 'Resume' : 'Run changes'
      showOutputs(steps, results)
      if (inSteps() && results.length && !stopped)
        element(results[0].node.id).scrollIntoView({ block: 'center' })
      const count = results.length
      note(
        (stopped ? 'Stopped' : errors.length ? 'Finished with errors' : 'Completed') +
          ' · ' +
          count +
          ' output' +
          (count === 1 ? '' : 's') +
          ' · ' +
          (steps.length - work.length) +
          ' reused' +
          (errors.length ? ' · ' + errors.map((e) => e.error).join(' · ') : '') + warning,
      )
    } finally {
      runView.finish(steps, stopped)
      stop.hidden = true
      run.disabled =
        replay.disabled =
        saved.disabled =
        title.disabled =
        $('[data-hosted]').disabled =
        $('[data-versions]').disabled =
        $('[data-save]').disabled =
        $('[data-import]').disabled =
        $('[data-pack]').disabled =
        $('[data-export]').disabled =
          false
      $('[data-clear-progress]').disabled = false
      $('[data-undo]').inert = $('[data-redo]').inert = false
      $('.wf-board').inert = false
    }
  }
  $('[data-hosted]').onclick = guard(async () => {
    const { hosted } = await import('./hosted.js')
    if (!root.hidden && !run.disabled && !root.querySelector('.wf-versions'))
      hosted(root, { runner, modules, snapshot })
  })
  $('[data-versions]').onclick = guard(async () => {
    const { versions } = await import('./versions.js')
    if (!root.hidden && !run.disabled && !root.querySelector('.wf-versions'))
      versions(root, { snapshot, runner, registry, load, start: guard(() => start(false)) })
  })
  run.onclick = guard(() => start(false))
  replay.onclick = guard(() => start(true))
  load(starter())
  edits = workflowEdits(root, editor, snapshot, (graph) => load(graph, true))
  refresh()
  new ResizeObserver(fit).observe(canvas)
  return (id) => {
    root.querySelector('.wf-versions')?.close()
    if (run.disabled) {
      stop.onclick()
      return
    }
    if (id?.startsWith('saved-')) {
      try {
        const name = decodeURIComponent(id.slice(6))
        const copy = savedWorkflows().find((item) => item.name === name)
        if (!copy) return note('This workflow is missing in this browser. Open a template to get started.')
        reopen(copy).catch((e) => note(e.message))
        refresh()
      } catch {
        note('Cannot open this copy. Choose another workflow.')
      }
      return
    }
    if (Object.hasOwn(mediaTemplates, id) || ['browser', 'comfyui', 'variants', 'photo'].includes(id))
      load(template(id))
  }
}
