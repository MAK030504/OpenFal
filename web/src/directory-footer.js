import catalog from './catalog.json'
const repo = 'https://github.com/imagine-art/OpenFal'
const docs = repo + '#quick-start'
export function directoryFooter(models = catalog) {
  const shell = document.createElement('template')
  shell.innerHTML = `  <footer class="fal-directory">
    <div><strong>Learn more</strong><a href="#tools">Free tools</a><a href="#speech">Text to speech</a><a href="#audio">Audio editor</a><a href="#mesh">3D viewer</a><a href="#tools/ai-image-generator">Image generator</a><a href="#tools/ai-video-generator">Video generator</a><a href="${docs}">Documentation</a><a href="#usage">Usage</a><a href="#serverless">Serverless</a><a href="#deployments">Deployments</a><a href="#spending">Spending controls</a><a href="#worlds">Worlds</a><a href="${repo}/issues">Support</a><a href="${repo}">GitHub</a></div>
    <div><strong>Workspace</strong><a href="#dashboard">Dashboard</a><a href="#agent">Agent</a><a href="#sandbox">Sandbox</a><a href="#workflows">Workflows</a><a href="#training">Training</a><a href="#compute">Compute</a><a href="#jobs">Queue</a></div>
    <div class="fal-notes"><a href="${repo}/blob/main/LICENSE">License</a> <a href="#setup">Local setup</a> <a href="${repo}/issues">Report a problem ↗</a></div>
    <img src="./logo-on-light.svg" alt="OpenFal">
  </footer>`
  const footer = shell.content.firstElementChild
  const target = footer.querySelector('.fal-notes')
  const cardLink = (id) => '#detail/' + encodeURIComponent(id)
  for (const [title, pattern] of [
    ['Image models', /text-to-image/],
    ['Video models', /to-video/],
  ]) {
    const col = document.createElement('div')
    const heading = document.createElement('strong')
    heading.textContent = title
    col.append(heading)
    for (const [id, , name] of models.filter((m) => pattern.test(m[1])).slice(0, 6)) {
      const a = document.createElement('a')
      a.textContent = name
      a.href = cardLink(id)
      col.append(a)
    }
    target.before(col)
  }

  const footerGroups = [
    [
      'Labs',
      [
        ['Google', 'google'],
        ['Meta', 'meta'],
        ['OpenAI', 'openai'],
        ['Kling', 'kling'],
        ['Black Forest Labs', 'black-forest-labs'],
        ['MiniMax', 'minimax'],
      ].map(([name, slug]) => [name, '#models/team=' + slug]),
    ],
    [
      'Community',
      [
        ['Source code', repo],
        ['Releases', repo + '/releases'],
        ['Contribute', repo + '/issues'],
        ['Changelog', '#release-notes'],
        ['Browse models', '#models'],
        ['Connect your assistant', '#connectors'],
        ['API examples', '#detail/fal-ai%2Fflux%2Fschnell/api'],
      ],
    ],
  ]
  for (const [heading, links] of footerGroups) {
    const column = document.createElement('div')
    const label = document.createElement('strong')
    label.textContent = heading
    column.append(label)
    for (const [name, href] of links) {
      const link = document.createElement('a')
      link.href = href
      link.textContent = name
      column.append(link)
    }
    target.before(column)
  }

  return footer
}
