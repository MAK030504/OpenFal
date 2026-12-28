import Drawflow from 'drawflow'
import { createNodes } from './nodes.js'
import { schedule, execute } from './execute.js'
import { list, saveAsset } from '../console/store.js'
import { kinds, starter, template, presets, readGraph, plan } from './graph.js'
import './workflows.css'

export function mountWorkflows(root, { runner, modules, overrides }) {
  const registry = createNodes({ runner, modules, overrides })
  const cache = new Map()
  root.innerHTML = `
  <div class="wf-toolbar"><h2>Workflows</h2>
    <input aria-label="Workflow name" maxlength="80">
    <select aria-label="Open workflow"></select>
    <button data-save>Save</button><button data-import>Import</button><input type="file" accept=".json" hidden>
    <button data-export>Export</button><button data-replay title="Keep completed nodes whose inputs have not changed">Run changes</button><button data-stop hidden>Stop</button><button class="primary" data-run>▶ Run workflow</button>
  </div>
  <div class="wf-board"><div class="wf-canvas" aria-label="Workflow canvas"></div>
    <div class="wf-tools"><b>Add node</b><select aria-label="More node types"><option value="">More nodes ＋</option></select></div>
    <div class="wf-scale"><button aria-label="Zoom out">−</button><button>Fit</button><button aria-label="Zoom in">+</button></div>
  </div>
  <div class="wf-note" role="status"></div><div class="wf-trace"></div>`
  const $ = (s) => root.querySelector(s)
  const canvas = $('.wf-canvas'),
    editor = new Drawflow(canvas),
    title = $('input'),
    saved = $('select')
  const note = (message) => ($('.wf-note').textContent = message)
  const help =
    'Drag between ports to connect. Select a wire and press Delete to disconnect. Drag the canvas to pan.'
  editor.start()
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
  function add({ type, x, y, prompt = '', seed = 42, model = '' }) {
    const kind = kinds[type]
    const label = kind.title
    const seedControl = '<label>Seed<input type="number" min="0" max="2147483647"></label>'
    const selector = (name) => '<select aria-label="' + name + '"></select>'
    let fields
    if (type === 'prompt' || type === 'suffix')
      fields = '<textarea aria-label="' + label + '" maxlength="2000" rows="4"></textarea>'
    else if (type === 'output')
      fields =
        '<a download="workflow.png" hidden><img alt="Workflow result">Download image ↓</a><span>Run to preview</span><button data-edit hidden>Edit result</button>'
    else if (presets[type]) fields = selector(label + ' preset')
    else if (type === 'cutout') fields = '<small>MediaPipe · On-device portrait mask</small>'
    else if (type === 'asset') fields = selector('Saved asset') + '<a href="#assets">Open Assets ↗</a>'
    else if (type === 'fal')
      fields = '<small>Paid · Schema-based prompt</small>' + selector('fal endpoint') + seedControl
    else if (type === 'deployment')
      fields = selector('Local endpoint') + '<a href="#deployments">Deployments ↗</a>' + seedControl
    else if (type === 'comfyui')
      fields = '<small>Local GPU · Paired runner</small>' + selector('Checkpoint') + seedControl
    else if (kind.paid)
      fields = '<small>Paid · ' + (type === 'replicate' ? 'FLUX.1 Schnell' : 'ImagineArt 1.5') + '</small>'
    else fields = '<small>Browser · Procedural</small>' + seedControl
    const id = editor.addNode(
      type,
      +!!kind.in,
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
    node.querySelector('button').onclick = () => editor.removeNodeId('node-' + id)
    if (type === 'prompt' || type === 'suffix') node.querySelector('textarea').value = prompt
    if (type === 'output') {
      const edit = node.querySelector('[data-edit]')
      edit.onclick = async () => {
        try {
          const key = await saveAsset(node.querySelector('img').src, title.value, 'Workflows')
          location.hash = 'editor/' + key
        } catch (e) {
          note(e.message)
        }
      }
    }
    if (presets[type]) {
      const select = node.querySelector('select')
      for (const option of presets[type])
        select.add(new Option(option + (type === 'upscale' ? '×' : ''), option))
      if (model) select.value = model
    }
    if (['asset', 'deployment', 'fal'].includes(type)) {
      const select = node.querySelector('select')
      const fallback = type === 'fal' ? 'fal-ai/flux/schnell' : ''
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
          if (type === 'fal')
            update(
              (await modules.catalog.index())
                .filter((x) => x.category === 'text-to-image' && x.kind !== 'training')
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
    }
    if (node.querySelector('input')) node.querySelector('input').value = seed
    if (type === 'comfyui') {
      const select = node.querySelector('select')
      const options = () => {
        const current = select.value || model
        const choices = runner.status?.models || []
        select.replaceChildren(new Option('Select checkpoint', ''))
        for (const m of new Set([...choices, ...(current ? [current] : [])])) select.add(new Option(m, m))
        select.value = current
      }
      options()
      select.onfocus = options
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
          model: node.querySelector('select')?.value,
        }
      }),
      edges: nodes.flatMap((n) =>
        (n.outputs.output_1?.connections || []).map((c) => [Number(n.id), Number(c.node)]),
      ),
    })
  }
  function fit() {
    if (!canvas.clientWidth) return
    const nodes = getNodes()
    const x = Math.min(...nodes.map((n) => n.pos_x), 0),
      y = Math.min(...nodes.map((n) => n.pos_y), 0)
    const width = Math.max(300, ...nodes.map((n) => n.pos_x + 288)) - x
    const height = Math.max(300, ...nodes.map((n) => n.pos_y + 300)) - y
    const z = Math.max(0.3, Math.min(1, canvas.clientWidth / width, (canvas.clientHeight - 64) / height))
    editor.zoom = z
    editor.zoom_last_value = z
    editor.canvas_x = (canvas.clientWidth - width * z) / 2 - x * z
    editor.canvas_y = 52 - y * z
    editor.precanvas.style.transform =
      'translate(' + editor.canvas_x + 'px,' + editor.canvas_y + 'px) scale(' + z + ')'
    for (const n of nodes) editor.updateConnectionNodes('node-' + n.id)
  }
  function load(raw) {
    const graph = readGraph(raw)
    cache.clear()
    $('.wf-trace').replaceChildren()
    editor.clear()
    title.value = graph.name
    const ids = new Map(graph.nodes.map((n) => [n.id, add(n)]))
    for (const [a, b] of graph.edges) editor.addConnection(ids.get(a), ids.get(b), 'output_1', 'input_1')
    fit()
    note(help)
  }
  const extra = $('.wf-tools select')
  const addToCanvas = (type) => {
    const count = getNodes().length
    if (count >= 32) return note('This workflow already has 32 nodes.')
    add({
      type,
      x: (canvas.clientWidth / 2 - editor.canvas_x) / editor.zoom - 120 + (count % 4) * 20,
      y: (canvas.clientHeight * 0.58 - editor.canvas_y) / editor.zoom,
    })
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
  saved.onchange = guard(() => {
    const value = saved.value
    saved.value = ''
    if (value) load(/^\d+$/.test(value) ? savedWorkflows()[Number(value)] : template(value))
  })
  $('[data-save]').onclick = guard(() => {
    const graph = snapshot()
    const all = savedWorkflows().filter((g) => g.name !== graph.name)
    localStorage.setItem(storageKey, JSON.stringify([graph, ...all]))
    refresh()
    note('Saved in this browser · ' + graph.name)
  })
  const file = $('[type=file]')
  $('[data-import]').onclick = () => file.click()
  file.onchange = guard(async () => {
    const source = file.files[0]
    file.value = ''
    if (!source) return
    if (source.size > 512000) throw Error('Workflow exceeds 500 KB.')
    const graph = readGraph(JSON.parse(await source.text()))
    plan(graph)
    load(graph)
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
  const run = $('[data-run]')
  const replay = $('[data-replay]'),
    stop = $('[data-stop]')
  let stopped = false
  stop.onclick = () => {
    stopped = true
    note('Stopping after the current operation. Check Queue for submitted work.')
  }
  async function start(changes) {
    const steps = schedule(snapshot(), cache, changes)
    const work = steps.filter((s) => !s.reuse)
    const paid = work.filter(({ node }) => kinds[node.type].paid)
    for (const { node } of work) {
      if (
        ((node.type === 'comfyui' || (node.type === 'upscale' && node.model === 'GPU 2×')) &&
          !runner.status?.comfy) ||
        (node.type === 'deployment' && !runner.status) ||
        (kinds[node.type].paid && !runner.status?.providers.includes(node.type))
      ) {
        runner.open()
        return note('Connect your runner for ' + kinds[node.type].title + '.')
      }
      if (node.type === 'comfyui' && !runner.status.models.includes(node.model))
        throw Error('Select an installed checkpoint.')
      if (['deployment', 'asset', 'fal'].includes(node.type) && !node.model)
        throw Error('Choose ' + kinds[node.type].title + '.')
    }
    if (
      paid.length &&
      !confirm(
        'Run ' +
          paid.length +
          ' paid requests? Prompts will be sent to ' +
          paid.map(({ node }) => (node.type === 'fal' ? node.model : node.type)).join(', ') +
          '.',
      )
    )
      return
    stopped = false
    stop.hidden = false
    run.disabled =
      replay.disabled =
      saved.disabled =
      title.disabled =
      $('[data-save]').disabled =
      $('[data-import]').disabled =
      $('[data-export]').disabled =
        true
    $('.wf-board').inert = true
    const trace = $('.wf-trace')
    trace.replaceChildren()
    const log = new Map()
    for (const { node } of steps) {
      const entry = document.createElement('span')
      entry.textContent = kinds[node.type].title + ' · Waiting'
      log.set(node.id, entry)
      trace.append(entry)
      if (node.type === 'output') {
        const row = element(node.id)
        row.querySelector('a').hidden = row.querySelector('[data-edit]').hidden = true
        row.querySelector('span').hidden = false
        row.querySelector('img').removeAttribute('src')
      }
    }
    try {
      const { results, errors } = await execute(steps, cache, registry, {
        stopped: () => stopped,
        report: (node, state) => {
          log.get(node.id).textContent = kinds[node.type].title + ' · ' + state
          log.get(node.id).dataset.state = state
          note(kinds[node.type].title + ' · ' + state)
        },
      })
      for (const { node, image } of results) {
        const row = element(node.id)
        row.querySelector('a').href = row.querySelector('img').src = image
        row.querySelector('a').download =
          'workflow.' +
          (image.startsWith('data:image/jpeg') ? 'jpg' : image.startsWith('data:image/webp') ? 'webp' : 'png')
        row.querySelector('a').hidden = row.querySelector('[data-edit]').hidden = false
        row.querySelector('span').hidden = true
        editor.updateConnectionNodes('node-' + node.id)
      }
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
          (errors.length ? ' · ' + errors.map((e) => e.error).join(' · ') : ''),
      )
    } finally {
      stop.hidden = true
      run.disabled =
        replay.disabled =
        saved.disabled =
        title.disabled =
        $('[data-save]').disabled =
        $('[data-import]').disabled =
        $('[data-export]').disabled =
          false
      $('.wf-board').inert = false
    }
  }
  run.onclick = guard(() => start(false))
  replay.onclick = guard(() => start(true))
  load(starter())
  refresh()
  new ResizeObserver(fit).observe(canvas)
}
