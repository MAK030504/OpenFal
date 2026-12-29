import { kinds, inputType } from './graph.js'

// Both layouts operate on the same controls and Drawflow connections. Switching views
// keeps the original node positions, render cache, unsaved inputs and download URLs.
export function mountSteps({ root, editor, getNodes, element, fit, onMode }) {
  const toolbar = root.querySelector('.wf-toolbar')
  const board = root.querySelector('.wf-board')
  const toggle = document.createElement('button')
  const small = matchMedia('(max-width: 650px)')
  toolbar.insertBefore(toggle, toolbar.querySelector('[data-save]'))
  const inSteps = () => board.classList.contains('wf-steps')
  function refresh() {
    if (!inSteps()) return
    const nodes = getNodes()
    nodes.forEach((node, index) => {
      const el = element(node.id)
      const kind = kinds[node.name]
      el.querySelector('.wf-head').dataset.index = index + 1
      el.querySelector('.wf-links')?.remove()
      if (!kind.in) return
      const links = document.createElement('div')
      links.className = 'wf-links'
      for (const [port, input] of Object.entries(node.inputs)) {
        const primary = port === 'input_1'
        const medium = inputType(kind, Number(port.slice(6)))
        const label = document.createElement('label')
        label.textContent =
          node.name === 'pair'
            ? primary
              ? 'Left picture from'
              : 'Right picture from'
            : primary
              ? { text: 'Text from', image: 'Image from', video: 'Video from', audio: 'Audio from' }[medium]
              : kind.narration
                ? medium === 'audio'
                  ? 'Speech from'
                  : 'Picture from'
                : port === 'input_2'
                  ? kind.required
                    ? 'Reference image from'
                    : 'First frame from'
                  : 'Last frame from'
        const choice = document.createElement('select')
        choice.dataset.wire = port
        choice.add(
          new Option(!primary && !kind.required && medium !== 'audio' ? 'Optional' : 'Choose a step', ''),
        )
        nodes.forEach((candidate, i) => {
          if (candidate.id !== node.id && kinds[candidate.name].out === medium)
            choice.add(new Option(i + 1 + ' · ' + kinds[candidate.name].title, String(candidate.id)))
        })
        const current = input.connections
        if (current.length > 1) choice.add(new Option('Multiple wires · choose one', 'duplicate'))
        choice.value = current.length > 1 ? 'duplicate' : String(current[0]?.node ?? '')
        choice.onchange = () => {
          if (choice.value === 'duplicate') return
          for (const c of current)
            editor.removeSingleConnection(String(c.node), String(node.id), c.input, port)
          if (choice.value) editor.addConnection(choice.value, String(node.id), 'output_1', port)
        }
        label.append(choice)
        links.append(label)
      }
      el.querySelector('.drawflow_content_node').append(links)
    })
  }
  let queued = false
  function queue() {
    if (queued || !inSteps()) return
    queued = true
    queueMicrotask(() => {
      queued = false
      refresh()
    })
  }
  for (const event of ['nodeCreated', 'nodeRemoved', 'connectionCreated', 'connectionRemoved'])
    editor.on(event, queue)
  // Native form selection and touch scrolling must not start a drag or zoom the board.
  for (const event of [
    'mousedown',
    'touchstart',
    'touchmove',
    'touchend',
    'wheel',
    'pointerdown',
    'pointermove',
    'keydown',
    'dblclick',
  ]) {
    editor.precanvas.addEventListener(event, (e) => {
      if (inSteps()) e.stopPropagation()
    })
  }
  function setMode(active) {
    board.classList.toggle('wf-steps', active)
    onMode?.(active)
    toggle.textContent = active ? 'Show graph' : 'Edit steps'
    if (active) refresh()
    else {
      board.querySelectorAll('.wf-links').forEach((el) => el.remove())
      fit()
    }
  }
  toggle.onclick = () => setMode(!inSteps())
  small.addEventListener('change', () => setMode(small.matches))
  setMode(small.matches)
  inSteps.setMode = setMode
  return inSteps
}
