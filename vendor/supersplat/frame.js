import { MemoryFileSystem } from '@playcanvas/splat-transform'
import inter from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'
import styles from './src/ui/scss/style.scss?inline'
import { main } from './src/main.ts'

for (const name of ['dragover', 'drop']) {
  window.addEventListener(name, (e) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })
}

// Keep PCUI's dark canvas chrome, with OpenFal's type and active controls.
const sheet = document.createElement('style')
sheet.id = 'openfal-theme'
sheet.textContent = styles
  .replace(/#f60\b|#ff6600\b/gi, '#783afb')
  .replace(/#ffaf50\b/gi, '#c4acff')
  .replace(/#ff9900|#f90\b/gi, '#c4acff')
  .replace(/font-family:\s*[^;}]*Helvetica Neue[^;}]*/gi, 'font-family: Inter, system-ui, sans-serif')
  .replaceAll('255 102 0', '120 58 251') + `
  @font-face { font-family: Inter; src: url("${inter}") format("woff2"); font-weight: 100 900; }
  body {
    font-family: Inter, system-ui, sans-serif;
    letter-spacing: -.015em;
  }
  #main-container, #canvas-container, #editor-container { min-width: 0; min-height: 0 }
  #document-file-selector { display:none }
  #menu-bar .menu-option { padding-inline: 11px }
  #menu-bar, #bottom-toolbar, #mode-toolbar, #right-toolbar {
    border-radius: 6px; box-shadow: 0 1px 4px #14112740;
  }
  #popup #popup-dialog, #shortcuts-popup #dialog, .settings-dialog #dialog, #export-popup #dialog {
    min-width: 0;
    max-width: calc(100vw - 20px);
    max-height: calc(100dvh - 20px);
  }
  .settings-dialog #dialog #content, #export-popup #dialog #content {
    overflow: auto;
  }
  .options-panel {
    max-height: calc(100dvh - 24px);
    overflow-y: auto;
  }
  .options-panel > * { flex-shrink: 0 }
  .menu-panel {
    max-width: calc(100vw - 12px);
    max-height: calc(100dvh - 12px);
    overflow: auto;
  }
  .menu-panel > * { flex-shrink: 0 }
  #top-container, #tooltips-container { z-index: 20 }
  #status-bar, #timeline-panel > #controls-wrap { overflow-x: auto }
  #status-bar > * { flex-shrink: 0 }
  #data-panel { max-height: 46dvh }
  .select-toolbar { max-width: calc(100vw - 56px); overflow-x: auto }
  .select-toolbar > * { flex-shrink: 0 }
  @media (max-width: 770px) {
    #menu-bar .menu-option { padding-inline: 6px }
    #menu-bar { z-index: 10 }
    #menu .menu-panel { z-index: 11 }
    #bottom-toolbar {
      max-width: calc(100vw - 34px);
      width: max-content;
      flex-wrap: wrap;
      justify-content: center;
      padding-block: 5px;
      gap: 3px 0;
      height: auto;
    }
    #bottom-toolbar .toolbar-separator { display: none }
    #bottom-toolbar button { width: 30px; height: 32px }
    #bottom-toolbar > * { flex-shrink: 0 }
    .select-toolbar { bottom: calc(var(--tools-height, 54px) + 20px) }
    #timeline-panel > #controls-wrap { justify-content: flex-start }
    #timeline-panel > #controls-wrap > .spacer { flex: none }
    #mode-toolbar { right: 110px }
  }
  @media (max-width: 600px) {
    #mode-toolbar { top: 72px; left: 12px; right: auto }
    #scene-panel { top: 132px; max-height: calc(100dvh - 210px) }
  }
  @media (max-width: 460px) {
    #scene-panel, .options-panel { width: calc(100vw - 24px) }
    .options-panel { right: 12px }
    #menu-bar-options { max-width: calc(100vw - 24px); overflow-x: auto }
    #menu-bar-options > * { flex-shrink: 0 }
    #mode-toolbar .mode-toolbar-menu .menu-row { min-width: 0 }
    #mode-toolbar .mode-toolbar-menu .mode-toolbar-menu-slider { flex-basis: 40vw; width: 40vw }
    #data-controls-container { width: 45vw }
  }
`
document.head.append(sheet)

// The host reads this Promise from its own same-origin frame on load. No
// postMessage commands, injected URLs, PWA handlers or site-wide cache changes.
window.openfalReady = main().then(() => {
  const toolbar = document.querySelector('#bottom-toolbar')
  new ResizeObserver(() => {
    document.body.style.setProperty('--tools-height', toolbar.offsetHeight + 'px')
  }).observe(toolbar)
  return { editor: window.editor, scene: window.scene, MemoryFileSystem }
})
