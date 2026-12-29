import { html, render } from 'lit-html'

// A prompt strips newlines. Use a selectable, read-only field when clipboard
// access is unavailable, including on insecure local-network origins.
export async function copyText(button, value) {
  try {
    await navigator.clipboard.writeText(value)
  } catch {
    if (!button.isConnected) return
    const modal = document.createElement('dialog')
    modal.setAttribute('aria-label', 'Copy manually')
    render(html`<form method="dialog"><p>Clipboard access is blocked. Copy the selected text below.</p>
      <textarea aria-label="Text to copy" rows="10" readonly .value=${value}></textarea>
      <button type="submit">Close</button></form>`, modal)
    modal.onclose = () => modal.remove()
    document.body.append(modal)
    modal.showModal()
    modal.querySelector('textarea').select()
    return
  }
  if (!button.isConnected || button.dataset.copied) return
  button.dataset.copied = 'true'
  const saved = [...button.childNodes]
  button.textContent = 'Copied'
  setTimeout(() => {
    if (button.textContent === 'Copied') button.replaceChildren(...saved)
    delete button.dataset.copied
  }, 1600)
}

export function copy(value, label = 'Copy', className = '') {
  return html`<button type="button" class=${className} @click=${(e) => copyText(e.currentTarget, value)}>
    ${label}
  </button>`
}
