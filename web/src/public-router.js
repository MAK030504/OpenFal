import { generators } from './tools/generator-catalog.js'
// Isolated, lazy public screens. Ignore late imports when navigating rapidly.
export const publicScreens = Object.freeze({
  connectors: 'MCP',
  'release-notes': 'Changelog',
  rates: 'Models and rates',
  tools: 'Tools',
  templates: 'Workflow templates',
  worlds: 'Worlds',
  speech: 'Kokoro',
  audio: 'Audio',
  mesh: '3D viewer',
})

const loadPage = () => import('./public-pages.js').then((module) => module.mountPublic)
const loadMedia = () => import('./media/index.js').then((m) => m.mountMedia)
const loadWorld = () => import('./worlds.js').then((module) => module.mountWorlds)
export function publicRouter(overrides = {}, runner) {
  for (const key of Object.keys(overrides)) {
    if (!Object.hasOwn(publicScreens, key)) throw Error('Incompatible public module ' + key)
  }
  const screens = new Map(
    Object.keys(publicScreens).map((route) => {
      const screen = overrides[route] ?? {
        contract: 1,
        version: '1.0.0',
        load:
          route === 'rates'
            ? () => import('./rates/index.js').then(m => m.mountRates)
            : route === 'templates'
              ? () => import('./workflows/templates.js').then((m) => m.mountTemplates)
              : route === 'worlds'
                ? loadWorld
                : ['speech', 'audio', 'mesh'].includes(route)
                  ? loadMedia
                  : loadPage,
      }
      if (screen.contract !== 1 || !screen.version || typeof screen.load !== 'function')
        throw Error('Incompatible public module ' + route)
      return [route, screen]
    }),
  )
  let generation = 0,
    unmount,
    previous
  return function show(route, id) {
    if (generators.some((t) => t.slug === route)) {
      id = route
      route = 'tools'
    }
    const current = ++generation
    if (typeof unmount === 'function') unmount()
    unmount = undefined
    previous?.replaceChildren()
    previous = null
    const page = screens.get(route)
    document.body.classList.toggle('public-page', !!page && !['speech', 'mesh', 'audio', 'rates'].includes(route))
    if (!page) return false
    const host = document.getElementById(['worlds', 'rates'].includes(route) ? route : 'public-pages')
    previous = host
    for (const section of document.querySelectorAll('main > section')) section.hidden = section !== host
    document.title = publicScreens[route] + ' · OpenFal'
    host.setAttribute('aria-busy', 'true')
    host.textContent = 'Opening ' + publicScreens[route] + '…'
    page
      .load()
      .then((mount) => {
        if (generation !== current) return
        host.replaceChildren()
        unmount = mount(host, route, id, runner)
      })
      .catch(() => {
        if (generation !== current) return
        const back = document.createElement('a')
        back.href = '#home'
        back.textContent = 'Return to OpenFal'
        host.replaceChildren('This screen could not load. Check the connection and reload. ', back)
      })
      .finally(() => {
        if (generation === current) host.removeAttribute('aria-busy')
      })
    return true
  }
}
