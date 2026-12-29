(() => {
  // Import and filter progress may supply a live node instead of text.
  const notify = (kind) => (content, seconds = 5) => {
    const node = document.createElement('span')
    function setContent(value) {
      if (value instanceof Node) {
        node.replaceChildren(value)
      } else {
        // The editor escapes file names and wraps translated strings in spans.
        // Keep text only, even when a message includes a user-provided name.
        const template = document.createElement('template')
        template.innerHTML = String(value)
        node.textContent = template.content.textContent
      }
    }

    setContent(content)
    const toast = Toastify({
      node,
      className: 'editor-' + kind,
      duration: seconds * 1000,
      close: seconds > 0,
      gravity: 'bottom',
      position: 'right',
      ariaLive: kind === 'error' ? 'assertive' : 'polite',
    }).showToast()
    return { setContent, dismiss: () => toast.hideToast() }
  }
  window.editorMessages = {
    error: notify('error'),
    warning: notify('warning'),
    success: notify('success'),
    message: notify('message'),
  }

  // Preserve the upstream popup events without allowing inline scripts.
  for (const type of ['change', 'click']) {
    document.addEventListener(type, ({ target }) => {
      if (target.hasAttribute('data-editor-' + type)) window.POP.onChangeEvent()
    }, true)
  }
  document.addEventListener('input', ({ target }) => {
    const id = target.getAttribute('data-editor-preview')
    if (!id) return
    const label = document.getElementById(id)
    if (label) label.textContent = Math.round(target.value * 100) / 100
    window.POP.preview_handler()
  }, true)
})()
