import { directoryFooter } from './directory-footer.js'
import { mountLibrary } from './models/guide.js'
import catalog from './catalog.json'
import './public-pages.css'
import { mountGuide, guideQuestions } from './connectors/index.js'

const repo = 'https://github.com/imagine-art/OpenFal',
  docs = repo + '#quick-start'
const button = (name, href) => `<a class="fp-btn" href="${href}">${name}</a>`
const group = (links) => links.map(([name, to]) => `<a href="${to}">${name}</a>`).join('')
const products = [
  ['Model APIs', '#explore'],
  ['Serverless', '#infrastructure'],
  ['Compute', '#compute'],
  ['Deployments', '#deployments'],
  ['Workflows', '#workflows'],
]
const resources = [
  ['Blog ↗', 'https://fal.ai/blog'],
  ['Free tools', '#tools'],
  ['Dashboard', '#dashboard'],
  ['API keys', '#keys'],
  ['MCP', '#connectors'],
  ['Learn', '#catalog-guide'],
  ['Events ↗', 'https://fal.ai/events'],
  ['Grants ↗', 'https://fal.ai/grants'],
  ['Careers ↗', 'https://fal.ai/careers'],
  ['Changelog', '#release-notes'],
  ['GenMedia Report ↗', 'https://fal.ai/gen-media-report-volume-2'],
  ['GitHub', repo],
  ['Support', repo + '/issues'],
]
const menu = (name, links) => `<details><summary>${name}</summary><div>${group(links)}</div></details>`
const nav = `<div class="fp-nav">
<a href="#home"><img width="120" src="./logo-on-light.svg" alt="OpenFal"></a>
<button aria-label="Toggle navigation" aria-expanded="false" aria-controls="fp-links">■</button>
<div id="fp-links">${menu('Products', products)}${group([
  ['Docs', docs],
  ['Pricing', '#rates'],
  ['Enterprise', '#enterprise-hub'],
])}${menu('Resources', resources)}</div>
<div class="fp-actions">${group([
  ['Dashboard', '#dashboard'],
  ['Get Started', '#explore'],
])}</div>
</div>`
const finish = `<div class="fp-bottom"><h2>Build your next media workflow</h2>${button('Get Started', '#explore')} ${button('Documentation', docs)}</div><div class="fp-end"><a href="#home"><img width="136" src="./logo-on-light.svg" alt="OpenFal"></a><div>${group(products)}</div><div>${group(resources)}</div></div>`
const pixels = Array.from(
  { length: 106 },
  (_, i) =>
    `<i style="left:${(i * 37.7) % 100}%;top:${(i * i) % 101}%;width:${i % 11 ? 5 + (i % 4) : 15}px"></i>`,
).join('')
const band = `<div class="fp-band"><div>${group([
  ['ComfyUI', '#compute'],
  ['fal', '#serverless'],
  ['Replicate', '#playground/replicate'],
  ['Hugging Face', '#explore'],
  ['ImagineArt', '#playground/imagineart'],
  ['OpenFal', repo],
])}</div>Explore ${catalog.length.toLocaleString()} model endpoints and bring your own provider keys.</div>`
function hero(enterprise) {
  return `<div class="fp-hero ${enterprise ? 'fp-violet' : 'fp-pink'}">
 ${enterprise ? '<div class="fp-bars"><i></i><i></i><i></i></div><div class="fp-pixels">' + pixels + '</div>' : '<div class="fp-art"></div>'}
 <div class="fp-copy"><span>${enterprise ? 'Enterprise Hub' : 'Pricing'}</span>
 <h1>${enterprise ? 'Generative media for enterprise.' : 'Fast, reliable, and cost-efficient.'}</h1>
 <p>${enterprise ? 'Connect your own infrastructure to generative media models. Manage access, track requests and review spending in one workspace.' : 'Compare GPU and model rates, then estimate the cost of your workload. Your provider bills you directly for the compute you use.'}</p>
 ${enterprise ? button('Deployments', '#deployments') + button('Documentation', docs) : ''}</div></div>${band}`
}
const usd = (n) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 6 })
const machines = [
  ['B300', 288, 12.99, 5.99],
  ['GB200', 192, 9.99, 5.89],
  ['B200', 192, 7.99, 5.49],
  ['H200', 141, 6, 2.99],
  ['H100', 80, 4.5, 2.49],
  ['RTX PRO 6000', 96, 4, 1.99],
]
const rates = {
  Video: [
    ['FLUX 3 Max · 720p', 0.17, 'second'],
    ['H3 Max · 768p', 0.08, 'second'],
    ['H3 Max Turbo · 768p', 0.04, 'second'],
    ['Kling Video', 0.07, 'second'],
  ],
  Image: [
    ['Nano Banana 2 · 1K', 0.08, 'image', 'fal-ai/nano-banana-2'],
    ['Flux 3 Image · 1K', 0.048, 'image'],
    ['GPT Image 2', 0.14, 'image', 'openai/gpt-image-2'],
    ['Nano Banana Pro · 1K', 0.15, 'image', 'fal-ai/nano-banana-pro'],
  ],
  Audio: [
    ['Seed Audio 1.5', 0.0025, 'second'],
    ['MiniMax Speech 2.8 HD', 0.0001, 'character'],
    ['MiniMax Speech 2.8 Turbo', 0.00006, 'character'],
  ],
  '3D': [['Trellis', 0.02, 'generation', 'fal-ai/trellis']],
}
function pricing() {
  return (
    hero(false) +
    `<div class="fp-block"><h2>Serverless &amp; Compute Pricing</h2><h3>Estimate your deployment costs.</h3>
 <p><a href="https://fal.ai/pricing">fal published rates ↗</a> · December 28, 2026. Examples in USD. Verify rates and discounts with your provider.</p>
 <label>Hours <input type="number" min="0" step="0.25" value="1" id="fp-hours"></label>
 <div class="fp-scroll"><table><thead><tr><th>GPU</th><th>VRAM</th><th>List price</th><th>As low as</th><th>List total</th></tr></thead><tbody>${machines.map(([name, vram, list, low]) => `<tr><td>${name}</td><td>${vram} GB</td><td>${usd(list)}/h</td><td>${usd(low)}/h</td><td><output data-rate="${list}">${usd(list)}</output></td></tr>`).join('')}</tbody></table></div>
 ${button('Check compute', '#compute')} ${button('Open estimator', '#pricing')}</div>
 <div class="fp-block"><h2>Model APIs Pricing</h2><p>Selected example rates · December 28, 2026. <a href="https://fal.ai/pricing"><u>View full fal pricing ↗</u></a></p><label>Output units <input id="fp-units" type="number" min="0" value="1"></label>
 ${Object.entries(rates)
   .map(
     ([type, rows]) =>
       `<h3>${type} Models</h3><div class="fp-scroll"><table><thead><tr><th>Model</th><th>Unit price</th><th>Estimate</th></tr></thead><tbody>${rows.map(([name, price, unit, id]) => `<tr><td><a href="${id ? (catalog.some(([key]) => key === id) ? '#detail/' + encodeURIComponent(id) : 'https://fal.ai/models/' + id) : '#explore'}">${name} ↗</a></td><td>${usd(price)} / ${unit}</td><td><output data-unit="${price}">${usd(price)}</output></td></tr>`).join('')}</tbody></table></div>`,
   )
   .join('')}</div>`
  )
}
const cases = [
  [
    'Models',
    'Generative media APIs',
    'Explore the catalog. Inspect inputs, edit an example request and copy the API call.',
    '#explore',
  ],
  [
    'Deployments',
    'Manage endpoints',
    'Identify the endpoint your application needs and check its status.',
    '#deployments',
  ],
  ['Compute', 'Your own compute', 'Inspect available hardware and connect a local GPU.', '#compute'],
  [
    'Analytics',
    'Usage analytics',
    'Review requests, latency and estimated spending recorded in this browser.',
    '#usage',
  ],
]
function enterprise() {
  return (
    hero(true) +
    `<div class="fp-block"><div class="fp-label">Workspace highlights</div><div class="fp-tabs">${cases.map(([label], i) => `<button data-index="${i}" aria-pressed="${!i}">${label}</button>`).join('')}</div>
 <div class="fp-feature"></div></div><div class="fp-block"><h2>Enterprise Solutions</h2><div class="fp-cards">${cases.map(([, title, text, to]) => `<a href="${to}"><strong>${title} ↗</strong><p>${text}</p></a>`).join('')}</div></div>`
  )
}
function chart() {
  // Endpoint counts are derived from the bundled catalog in its source order.
  const categories = [/video/, /image$/, /speech|audio/, /3d/]
  const bins = catalog.map((entry, index) => {
    const counts = [0, 0, 0, 0, 0]
    for (const [, task] of catalog.slice(Math.max(0, index - 6), index + 7)) {
      const n = categories.findIndex((re) => re.test(task))
      counts[n < 0 ? 4 : n]++
    }
    return counts
  })
  const points = bins.map(() => 0),
    max = 15
  return ['#4b9f52', '#86cd77', '#ac88dd', '#60448d', '#358293']
    .map((color, j) => {
      const lower = points.map((v, i) => [i * 10, 150 - (v * 145) / max])
      const upper = bins.map((b, i) => [i * 10, 150 - ((points[i] += b[j]) * 145) / max])
      return `<polygon fill="${color}" points="${[...lower, ...upper.reverse()].join(' ')}"/>`
    })
    .join('')
}
function server() {
  return `<div class="fp-sky"><div class="fp-pixels">${pixels}</div>
 <h1>The inference platform for genmedia</h1>
 <p>Run generative media models through the OpenFal console. Connect a provider, submit your workload and track each request from the queue to the finished result.</p>
 ${button('Explore Demo', '#serverless')}${button('Documentation', docs)}
 <div class="fp-blue"><div class="fp-demo"><div>Model catalog by task <span>${catalog.length} endpoints</span><svg viewBox="0 0 ${(catalog.length - 1) * 10} 150" preserveAspectRatio="none" aria-label="Distribution across catalog entries" role="img">${chart()}</svg><small>Video · Image · Audio · 3D · Other · Rolling 13 entries</small></div>
 ${['Video', 'Image', 'Audio'].map((title, i) => `<a href="#explore">${title} models ↗<b>${catalog.filter(([, c]) => [/video/, /image$/, /audio|speech/][i].test(c)).length}</b></a>`).join('')}</div></div></div>
 <div class="fp-block"><h2>Everything you need to run inference</h2><div class="fp-cards">${cases.map(([label, title, text, to]) => `<a href="${to}">${label} ↗<strong>${title}</strong><p>${text}</p></a>`).join('')}</div></div>
 <div class="fp-block"><h2>Pay for what runs</h2>${button('View pricing', '#rates')} ${button('Spending controls', '#spending')}</div>`
}
export function mountPublic(host, route, id, runner) {
  const pages = {
    tools: () => '<div id="free-tools"></div>',
    infrastructure: server,
    'catalog-guide': () => '<div id="pg-library"></div>',
    'release-notes': () => '<div id="pg-library"></div>',
    connectors: () => '<div id="mc-guide"></div>',
    rates: pricing,
    'enterprise-hub': enterprise,
  }
  host.innerHTML =
    (route === 'tools' &&
    (!id || !['image-upscaler', 'image-extender', 'background-remover', 'resize-image'].includes(id))
      ? '<div class="ft-news"><a href="#tools/ai-image-generator">Create with FLUX 3 Klein <span>Explore</span></a><button aria-label="Dismiss announcement">×</button></div>'
      : '') +
    nav +
    pages[route]() +
    `<div class="fp-block"><h2>FAQ</h2>${(route === 'connectors'
      ? guideQuestions
      : [
          [
            'Where are my workloads hosted?',
            'OpenFal connects to your provider or local hardware. Hosting and service guarantees depend on your own infrastructure agreement.',
          ],
          [
            'How am I billed?',
            'Your provider sets its rates. OpenFal estimates costs in the browser. Check your provider invoice for actual charges.',
          ],
          [
            'How do I get started?',
            'Open the dashboard and connect your runner. Choose a model in Explore and review its inputs before submitting.',
          ],
        ]
    )
      .map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`)
      .join('')}</div>` +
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
        target.textContent = e.message
      })
  }
  const toggle = host.querySelector('.fp-nav button')
  function close() {
    toggle.setAttribute('aria-expanded', 'false')
    host.querySelectorAll('details[open]').forEach((d) => {
      if (d.closest('.fp-nav')) d.open = false
    })
  }
  const select = (i) => {
    const [, title, text, to] = cases[i]
    host.querySelectorAll('[data-index]').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)))
    host.querySelector('.fp-feature').innerHTML =
      `<div><h2>${title}</h2><p>${text}</p>${button('Open ' + cases[i][0], to)}</div><img alt="" src="${catalog[i][3]}">`
  }
  if (route === 'enterprise-hub') select(0)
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
      if (host.contains(e.target) && e.target.hasAttribute('data-index'))
        select(Number(e.target.dataset.index))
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
  host.addEventListener(
    'input',
    ({ target: t }) => {
      const key = t.id === 'fp-hours' ? 'rate' : 'unit'
      host
        .querySelectorAll(`[data-${key}]`)
        .forEach(
          (o) =>
            (o.value = t.value && t.valueAsNumber >= 0 ? usd(t.valueAsNumber * Number(o.dataset[key])) : '—'),
        )
    },
    opts,
  )
  return () => controller.abort()
}
