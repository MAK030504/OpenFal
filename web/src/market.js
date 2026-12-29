import { createElement, Menu, X, Search, Copy, FileJson, ChevronDown, Ellipsis, Box } from 'lucide'
import './market.css'

function navigation(header) {
  const nav = header.querySelector('nav')
  const products = nav.querySelector('details')
  const menus = [...nav.querySelectorAll('details')]
  for (const menu of menus) {
    const summary = menu.querySelector('summary')
    summary.replaceChildren(menu === products ? 'Products' : 'Resources', createElement(ChevronDown))
    menu.addEventListener('toggle', () => {
      if (menu.open) for (const other of menus) if (menu !== other) other.open = false
    })
  }
  const toggle = document.createElement('button')
  toggle.type = 'button'
  toggle.className = 'market-menu'
  nav.id = 'market-links'
  toggle.setAttribute('aria-controls', nav.id)
  header.querySelector('.wrap').append(toggle)

  function expand(open) {
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation')
    toggle.setAttribute('aria-expanded', String(open))
    toggle.replaceChildren(createElement(open ? X : Menu))
    nav.classList.toggle('expanded', open)
    if (!open) for (const menu of menus) menu.open = false
  }
  expand(false)
  toggle.onclick = () => expand(!nav.classList.contains('expanded'))
  document.addEventListener('click', (e) => {
    if (!e.composedPath().includes(header) || e.target.closest('a, #connect')) expand(false)
  })
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    const active = menus.find((menu) => menu.open)
    if (active) {
      active.open = false
      active.querySelector('summary').focus()
    } else if (nav.classList.contains('expanded')) {
      expand(false)
      toggle.focus()
    }
  })
  window.addEventListener('hashchange', () => expand(false))
}

navigation(document.querySelector('body > header'))
document.querySelector('.finder i')?.replaceWith(createElement(Search))

const compact = matchMedia('(max-width: 730px)')
function resizeSearch() {
  document.querySelector('#search').placeholder = compact.matches
    ? 'Search models...'
    : 'Search by model, task, category and more'
  document.querySelector('#all').textContent = compact.matches ? 'View all' : 'View all models'
}
compact.addEventListener('change', resizeSearch)
resizeSearch()

function enhanceDetail(root) {
  const title = root.querySelector('.endpoint h1')
  if (!title || title.dataset.enhanced) return
  title.dataset.enhanced = 'true'
  const id = title.textContent
  const [provider, ...model] = id.split('/')
  const name = document.createElement('strong')
  name.textContent = model.join('/')
  title.replaceChildren(createElement(Box), provider + '/', name)
  const copy = root.querySelector('#endpointCopy')
  copy.setAttribute('aria-label', 'Copy endpoint')
  copy.replaceChildren(createElement(Copy))
  const more = document.createElement('button')
  more.className = 'model-more'
  more.setAttribute('aria-label', 'Model details and tabs')
  more.append(createElement(Ellipsis))
  const toggleDetails = (show) => {
    root.classList.toggle('show-more', show)
    more.setAttribute('aria-expanded', String(show))
  }
  toggleDetails(!root.querySelector('.workspace, .tabs a.current[href$="/api"]'))
  more.onclick = () => toggleDetails(!root.classList.contains('show-more'))
  copy.after(more)
  const schema = root.querySelector('#schema')
  schema.replaceChildren(createElement(FileJson), 'Schema')
  const mcp = root.querySelector('.tabs a[href$="/mcp"]')
  if (mcp) {
    const link = mcp.cloneNode()
    link.className = 'button onboard'
    link.textContent = 'Onboard your agent'
    schema.after(link)
  }

  const workspace = root.querySelector('.workspace')
  if (!workspace) return
  const panels = document.createElement('div')
  panels.className = 'market-panels seg'
  workspace.before(panels)
  for (const label of ['Input', 'Result']) {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => {
      workspace.dataset.panel = label
      for (const tab of panels.children) tab.setAttribute('aria-pressed', String(tab === button))
    }
    panels.append(button)
  }
  panels.firstChild.click()
  const status = workspace.querySelector('#remoteStatus')
  if (status)
    new MutationObserver(() => {
      if (compact.matches) panels.lastChild.click()
    }).observe(status, { childList: true })
}
const detail = document.querySelector('#detail')
new MutationObserver(() => enhanceDetail(detail)).observe(detail, { childList: true })
