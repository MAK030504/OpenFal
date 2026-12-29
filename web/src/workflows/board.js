import { Graph, layout } from '@dagrejs/dagre'

// Layout and viewport changes never recreate a node. Drawflow's backing coordinates
// and DOM must move together for dragging, exporting and port hit testing.
export function boardControls({ editor, canvas, element, getNodes, tools, scale }) {
  function setView(nodes, x, y, width, height, focus) {
    if (!canvas.clientWidth || !canvas.clientHeight) return
    const top = tools.offsetTop + tools.offsetHeight + 18
    const bottom = Math.max(16, canvas.clientHeight - scale.offsetTop + 12)
    const available = Math.max(50, canvas.clientHeight - top - bottom)
    const z = Math.max(0.01, Math.min(1, (canvas.clientWidth - 40) / width, available / height))
    editor.zoom = editor.zoom_last_value = z
    editor.zoom_min = Math.min(0.3, z)
    editor.canvas_x = (canvas.clientWidth - width * z) / 2 - x * z
    editor.canvas_y = top + (available - height * z) / 2 - y * z
    editor.precanvas.style.transform =
      'translate(' + editor.canvas_x + 'px,' + editor.canvas_y + 'px) scale(' + z + ')'
    for (const n of nodes) editor.updateConnectionNodes('node-' + n.id)
    if (focus) canvas.scrollIntoView({ block: 'nearest' })
  }
  function fit(id) {
    if (canvas.closest('.wf-steps')) return
    const nodes = getNodes()
    const shown = id ? nodes.filter((n) => String(n.id) === String(id)) : nodes
    if (!shown.length) return setView(nodes, 0, 0, 300, 300)
    const x = Math.min(...shown.map((n) => n.pos_x))
    const y = Math.min(...shown.map((n) => n.pos_y))
    const width = Math.max(...shown.map((n) => n.pos_x + element(n.id).offsetWidth)) - x
    const height = Math.max(...shown.map((n) => n.pos_y + element(n.id).offsetHeight)) - y
    setView(nodes, x, y, width, height, !!id)
  }
  const positions = () => getNodes().map(({ id, pos_x: x, pos_y: y }) => ({ id, x, y }))
  let previous
  const undo = scale.querySelector('[data-undo-layout]')
  const clear = () => {
    previous = null
    undo.hidden = true
  }
  function move(rows) {
    const data = editor.drawflow.drawflow[editor.module].data
    for (const { id, x, y } of rows) {
      const n = data[id]
      if (!n) continue
      n.pos_x = x
      n.pos_y = y
      element(id).style.left = x + 'px'
      element(id).style.top = y + 'px'
    }
    fit()
  }
  function arrange() {
    const nodes = getNodes()
    if (!nodes.length) return
    const g = new Graph()
      .setGraph({ rankdir: 'LR', nodesep: 50, ranksep: 70, marginx: 24, marginy: 24 })
      .setDefaultEdgeLabel(() => ({}))
    for (const { id } of nodes)
      g.setNode(String(id), { width: element(id).offsetWidth, height: element(id).offsetHeight })
    for (const n of nodes) {
      for (const { node } of n.outputs.output_1?.connections || []) g.setEdge(String(n.id), String(node))
    }
    layout(g)
    previous = positions()
    move(
      nodes.map(({ id }) => {
        const { x, y, width, height } = g.node(String(id))
        return { id, x: Math.round(x - width / 2), y: Math.round(y - height / 2) }
      }),
    )
    undo.hidden = false
  }
  undo.onclick = () => {
    if (previous) move(previous)
    clear()
  }
  for (const event of ['nodeRemoved', 'nodeCreated', 'nodeMoved']) editor.on(event, clear)
  return { arrange, clear, fit: () => fit(), focus: (id) => fit(id) }
}
