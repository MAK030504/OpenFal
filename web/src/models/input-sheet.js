import './input-sheet.css'

// Reuse the same live fields and file inputs when the viewport changes.
export function inputSheet(workspace, sandbox, compact) {
  const form = workspace.querySelector('.remoteForm')
  const grip = document.createElement('button')
  grip.type = 'button'
  grip.className = 'model-grip'
  const content = document.createElement('div')
  content.className = 'model-fields'
  const line = form.querySelector(':scope > .line')
  const fields = form.querySelector('#fields')
  const editor = form.querySelector(':scope > textarea')
  const tool = form.querySelector('.pg-media')
  content.append(line, fields, editor)
  for (const child of form.querySelectorAll('.input-project, .delivery-options')) content.append(child)
  if (tool) content.append(tool)
  form.prepend(grip, content)
  if (sandbox) {
    const send = sandbox.cloneNode()
    send.textContent = 'Try these inputs in Sandbox →'
    send.className = 'model-compare'
    send.onclick = sandbox.onclick
    form.append(send)
  }
  const adjust = (open) => {
    workspace.classList.toggle('inputs-open', open)
    grip.textContent = open ? 'Show result' : 'Show all inputs'
    grip.setAttribute('aria-expanded', String(open))
    if (!open) content.scrollTop = 0
  }
  grip.onclick = () => adjust(!workspace.classList.contains('inputs-open'))
  // A draft may contain private audio or a reference image. Let the user
  // inspect all inputs immediately, including JSON, before any submission.
  adjust(compact.matches && form.dataset.reviewDraft === 'true')
  const status = workspace.querySelector('#remoteStatus')
  const result = workspace.querySelector('.remoteResult')
  if (status)
    new MutationObserver(() => {
      if (compact.matches && workspace.isConnected && !workspace.closest('[hidden]')) {
        adjust(false)
        result.scrollIntoView({ block: 'nearest' })
      }
    }).observe(status, { childList: true })
  content.addEventListener('focusin', (e) => {
    if (!compact.matches || e.target === fields.querySelector('textarea')) return
    adjust(true)
  })
  form.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      adjust(false)
      grip.focus()
    }
  })
}
