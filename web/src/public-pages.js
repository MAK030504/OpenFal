import { directoryFooter } from './directory-footer.js'
import { mountLibrary } from './models/guide.js'
import './public-pages.css'
import { mountGuide } from './connectors/index.js'

const repo = 'https://github.com/imagine-art/OpenFal',
  docs = repo + '#quick-start'
const button = (name, href) => `<a class="fp-btn" href="${href}">${name}</a>`
const group = (links) => links.map(([name, to]) => `<a href="${to}">${name}</a>`).join('')
const products = [
  ['ImagineArt', '#imagineart'],
  ['Models and rates', '#rates'],
  ['Model APIs', '#explore'],
  ['Serverless', '#serverless'],
  ['Compute', '#compute'],
  ['Deployments', '#deployments'],
  ['Workflows', '#workflows'],
]
const resources = [
  ['Free tools', '#tools'],
  ['Dashboard', '#dashboard'],
  ['Usage', '#usage'],
  ['API keys', '#keys'],
  ['MCP', '#connectors'],
  ['Changelog', '#release-notes'],
  ['GitHub', repo],
  ['Support', repo + '/issues'],
]
const menu = (name, links) => `<details><summary>${name}</summary><div>${group(links)}</div></details>`
const nav = `<div class="fp-nav">
<a href="#home"><img width="120" src="./logo-on-light.svg" alt="OpenFal"></a>
<button aria-label="Toggle navigation" aria-expanded="false" aria-controls="fp-links">■</button>
<div id="fp-links">${menu('Products', products)}${group([
  ['Docs', docs],
  ['Assets', '#assets'],
  ['Sandbox', '#sandbox'],
])}${menu('Resources', resources)}</div>
<div class="fp-actions">${group([
  ['Dashboard', '#dashboard'],
  ['Find models', '#explore'],
])}</div>
</div>`
const finish = `<div class="fp-bottom"><h2>Build your next media workflow</h2>${button('Find models', '#explore')} ${button('Documentation', docs)}</div><div class="fp-end"><a href="#home"><img width="136" src="./logo-on-light.svg" alt="OpenFal"></a><div>${group(products)}</div><div>${group(resources)}</div></div>`
export function mountPublic(host, route, id, runner) {
  const pages = {
    tools: () => '<div id="free-tools"></div>',
    'release-notes': () => '<div id="pg-library"></div>',
    connectors: () => '<div id="mc-guide"></div>',
  }
  host.innerHTML =
    (route === 'tools' &&
    (!id || !['image-upscaler', 'image-extender', 'background-remover', 'resize-image'].includes(id))
      ? '<div class="ft-news"><a href="#tools/ai-image-generator">Try an image model <span>See options</span></a><button aria-label="Dismiss announcement">×</button></div>'
      : '') +
    nav +
    pages[route]() +
    finish
  const announcement = host.querySelector('.ft-news')
  if (announcement) announcement.querySelector('button').onclick = () => announcement.remove()
  if (route === 'tools') {
    host.querySelector('.fp-end').replaceWith(directoryFooter())
    if (!id || ['image-upscaler','background-remover','image-extender','resize-image'].includes(id)) {
      host.querySelector('.fp-block')?.remove()
      host.querySelector('.fp-bottom')?.remove()
    }
  }
  const controller = new AbortController(),
    opts = { signal: controller.signal }
  if (host.querySelector('#pg-library')) mountLibrary(host.querySelector('#pg-library'), route)
  if (route === 'connectors') mountGuide(host.querySelector('#mc-guide'))
  if (route === 'tools') {
    const target = host.querySelector('#free-tools')
    Promise.all([import('./tools/index.js'), import('./gallery.js')])
      .then(([{ toolsModule }, { openModel }]) => {
        if (!controller.signal.aborted) toolsModule.mount(target, id, openModel, runner, controller.signal)
      })
      .catch((e) => {
        if (!controller.signal.aborted) target.textContent = 'This tool could not open. Reload and try again. ' + e.message
      })
  }
  const toggle = host.querySelector('.fp-nav button')
  function close() {
    toggle.setAttribute('aria-expanded', 'false')
    host.querySelectorAll('details[open]').forEach((d) => {
      if (d.closest('.fp-nav')) d.open = false
    })
  }
  document.addEventListener(
    'click',
    (e) => {
      if (e.target === toggle)
        toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'))
      else if (!e.target.closest('.fp-nav') || e.target.closest('a')) close()
      else
        host.querySelectorAll('.fp-nav details').forEach((d) => {
          if (!d.contains(e.target)) d.open = false
        })
    },
    opts,
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') close()
    },
    opts,
  )
  return () => controller.abort()
}
