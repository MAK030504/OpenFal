import EmblaCarousel from 'embla-carousel'
import snapshot from './catalog.json'
import './landing.css'
import './hero-art.css'

const repo = 'https://github.com/imagine-art/OpenFal'
const docs = repo + '#quick-start'
const products = [
  ['Model APIs','One catalog for all your media','Find a model by task, inspect its schema and test an input in the playground.', 'Explore models', '#explore', ['Search the catalog','Compare model inputs','Copy an API request']],
  ['Serverless','Run hosted inference','Compare deployment options and review what each provider handles before running a model.', 'Open serverless','#infrastructure',['Submit a request','Track its progress','Cancel pending work']],
  ['Compute','Use your own GPU','Connect your ComfyUI installation and check memory and disk space before downloading weights.', 'Check hardware','#playground/comfyui',['Choose a checkpoint','Verify the download','Generate locally']],
]
const groups = [
  ['Image & video', /^(text-to-image|image-to-video|text-to-video)$/],
  ['Audio & voice', /audio|speech/],
  ['3D', /3d/],
  ['World models', /world|3d/],
  ['Editing & transformation', /^(image-to-image|video-to-video)$/],
  ['Model APIs', /./],
]
export function mountLanding({samples,connect,models=snapshot,carousel=EmblaCarousel}) {
const page = document.createElement('div')
page.className='fal-front'
page.innerHTML=`
  <div class="fal-nav">
    <a class="fal-wordmark" href="#home"><img src="./logo-on-light.svg" alt="OpenFal"></a>
    <button class="fal-menu" aria-expanded="false" aria-controls="fal-links" aria-label="Toggle navigation">■</button>
    <div id="fal-links">
      <details><summary>Products</summary><div><a href="#explore">Model APIs</a><a href="#infrastructure">Serverless</a><a href="#compute">Compute</a><a href="#dashboard">Dashboard</a><a href="#agent">Agent</a><a href="#models">All models</a><a href="#tools">Free tools</a><a href="#speech">Text to speech</a><a href="#audio">Audio editor</a><a href="#mesh">3D viewer</a><a href="#colab">Google Colab</a><a href="#workflows">Workflows</a><a href="#sandbox">Sandbox</a><a href="#jobs">Queue</a><a href="#worlds">Worlds</a><a href="#training">Training</a></div></details>
      <a href="${docs}">Docs</a><a href="#rates">Pricing</a><a href="#enterprise-hub">Enterprise</a>
      <details><summary>Resources</summary><div><a href="https://fal.ai/blog">Blog ↗</a><a href="#connectors">MCP</a><a href="#playground">Playground</a><a href="#history">History</a><a href="#catalog-guide">Learn</a><a href="https://fal.ai/events">Events ↗</a><a href="https://fal.ai/grants">Grants ↗</a><a href="https://fal.ai/careers">Careers ↗</a><a href="#release-notes">Changelog</a><a href="https://fal.ai/gen-media-report-volume-2">GenMedia Report ↗</a><a href="${repo}">GitHub</a><a href="${repo}/issues">Support</a></div></details>
    </div>
    <div class="fal-actions"><button type="button">Choose model</button><a href="#dashboard">Get Started</a></div>
  </div>
  <section class="fal-band"><div>${[0,1].map(i=>['OpenFal','ComfyUI','fal','Replicate','ImagineArt','Hugging Face','ONNX Runtime','MediaPipe'].map(label=>'<span'+(i?' aria-hidden="true"':'')+'>'+label+'</span>').join('')).join('')}</div>
    <p>Connect your own GPU or bring an API key to the open-source playground.</p></section>
  <section class="fal-inset fal-products">
    <h2>Compare models for <br>your next project.</h2>
    <div class="fal-switch" role="group" aria-label="How to run"></div>
    <div class="fal-panel" role="region" aria-live="polite"><h3></h3><p></p><div>Use it to</div><div class="fal-uses"></div><a></a></div>
  </section>
  <section class="fal-inset fal-discover">
    <h2>Find the right model for<br>your image or video</h2>
    <div class="fal-pick"><div class="fal-groups" role="group" aria-label="Model categories"></div><p>Browse the local catalog of ${models.length} image, video, audio and 3D endpoints.</p></div>
    <div class="fal-rail-title"><a href="#explore">Explore all models　↗</a>
      <button aria-label="Previous models">←</button><button aria-label="Next models">→</button>
    </div>
    <div class="fal-window"><div class="fal-cards"></div></div>
  </section>
  <section class="fal-inset fal-reasons">
    <h2>Why OpenFal?</h2>
    <div class="fal-benefits">
      <article><h3>Compare inference results</h3><p>Send the same prompt to connected engines and inspect their output side by side.</p><a href="#sandbox">Open Sandbox</a><div class="fal-graphic">One prompt.<br>Two engines.</div></article>
      <article><h3>On-demand inference and deployments</h3><p>Choose a custom endpoint or review available options for running your model.</p><a href="#infrastructure">Serverless</a><div class="fal-graphic"><img src="./mark.svg" alt=""></div></article>
      <article><h3>Built for developers</h3><p>Inspect model inputs, then try this local runner command with your own token.</p><a href="${docs}">Documentation</a><div class="fal-graphic"><pre></pre><button type="button">Copy request</button></div></article>
      <article class="fal-costs"><h3>Compare GPU and API costs</h3><p>Browser previews run locally. Weigh the cost of your own GPU against hosted inference before submitting a job.</p><a href="#rates">See pricing</a><div class="fal-graphic">Per image<br>or per second?</div></article>
    </div>
  </section>
  <section class="fal-inset fal-business">
    <h2>OpenFal for enterprise</h2>
    <p>Plan where your models run and which data your team sends to a provider.</p>
    <div class="fal-pair"><div>Explore<div class="fal-uses"><span>●　Data handling</span><span>●　Endpoints</span><span>●　Usage</span></div></div><a href="#enterprise-hub">Explore enterprise ↗</a></div>
    <a href="#enterprise-hub"><h3>Deployment and security requirements</h3><span>Review infrastructure choices with your team before connecting a model.</span></a>
    <a href="#rates"><h3>Usage and compute costs</h3><span>Compare billing units across model families.</span></a>
    <a href="#workflows"><h3>Reusable media workflows</h3><span>Connect steps on a canvas and save a workflow to use again.</span></a>
    <a href="#deployments"><h3>Model endpoints</h3><span>Manage how the runner connects to your deployment.</span></a>
  </section>
  <section class="fal-inset fal-stories">
    <div class="fal-display"><span>Built</span> <span>with</span> <span>OpenFal</span></div>
    <div class="fal-cases">
      <a href="#playground/browser"><b>Landscape Studio</b><p>Start with an idea, change the seed and compare a series of landscapes directly in your browser.</p><strong>Try a preview ↗</strong></a>
      <a href="#worlds"><b>Worlds</b><p>Explore spatial media and the tools available for building 3D scenes.</p><strong>Explore Worlds ↗</strong></a>
      <a href="#agent"><b>Agent</b><p>Describe what you want to make and turn your idea into a request you can inspect.</p><strong>Open Agent ↗</strong></a>
    </div>
    <div class="fal-display"><span>on your terms.</span></div>
    <div class="fal-final"><h2>Build and create with OpenFal.</h2><p>Start with a browser preview, connect a local GPU or run a hosted model with your own key.</p><a href="#explore">Get Started</a> <a href="#playground">Open playground</a></div>
  </section>
  <footer class="fal-directory">
    <div><strong>Learn more</strong><a href="#tools">Free tools</a><a href="#speech">Text to speech</a><a href="#audio">Audio editor</a><a href="#mesh">3D viewer</a><a href="#tools/ai-image-generator">Image generator</a><a href="#tools/ai-video-generator">Video generator</a><a href="${docs}">Documentation</a><a href="#rates">Pricing</a><a href="#infrastructure">Serverless</a><a href="#enterprise-hub">Enterprise</a><a href="#worlds">Worlds</a><a href="${repo}/issues">Support</a><a href="${repo}">GitHub</a></div>
    <div><strong>Workspace</strong><a href="#dashboard">Dashboard</a><a href="#agent">Agent</a><a href="#sandbox">Sandbox</a><a href="#workflows">Workflows</a><a href="#training">Training</a><a href="#compute">Compute</a><a href="#jobs">Queue</a></div>
    <div class="fal-notes"><a href="${repo}/blob/main/LICENSE">License</a> <a href="#setup">Local setup</a> <a href="${repo}/issues">Report a problem ↗</a></div>
    <img src="./logo-on-light.svg" alt="OpenFal">
  </footer>`
document.querySelector('#home').after(page)
const $=s=>page.querySelector(s)
const menu=$('.fal-menu')
function close(){
  menu.setAttribute('aria-expanded','false')
  page.querySelectorAll('.fal-nav details').forEach(item=>item.open=false)
}
menu.onclick=()=>menu.setAttribute('aria-expanded',String(menu.getAttribute('aria-expanded')!=='true'))
const events=new AbortController()
const options={signal:events.signal}
document.addEventListener('click',e=>{
  if(!e.target.closest('.fal-nav') || e.target.closest('a'))close()
  else if(e.target.closest('summary'))page.querySelectorAll('.fal-nav details').forEach(d=>{if(!d.contains(e.target))d.open=false})
},options)
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return
  const expanded = $('.fal-nav details[open] summary')
  if (menu.getAttribute('aria-expanded') === 'true') menu.focus()
  else expanded?.focus()
  close()
}, options)
$('.fal-actions button').onclick=connect
function scrollCost(){
  if(location.hash==='#costs') requestAnimationFrame(()=>$('.fal-costs').scrollIntoView())
}
window.addEventListener('hashchange',scrollCost,options)
page.querySelector('[href="#costs"]')?.addEventListener('click',scrollCost)
scrollCost()
function switches(selector, rows, select){
  const el=$(selector)
  for(const [name] of rows){
    const b=document.createElement('button')
    b.textContent=name
    b.onclick=()=>{
      for(const item of el.children)item.setAttribute('aria-pressed',String(item===b))
      select([...el.children].indexOf(b))
    }
    el.append(b)
  }
  el.addEventListener('keydown', (event) => {
    const index = [...el.children].indexOf(event.target)
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const count = el.children.length
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count-1 :
      (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count
    el.children[next].focus()
    el.children[next].click()
  }, options)
  el.firstElementChild.click()
}
switches('.fal-switch',products,i=>{
  const [title,line,copy,action,href,tags]=products[i]
  const panel=$('.fal-panel')
  panel.dataset.index=i
  panel.querySelector('h3').innerText=title+'\n'+line
  panel.setAttribute('aria-label',title)
  panel.querySelector('p').textContent=copy
  panel.querySelector('a').href=href
  panel.querySelector('a').textContent=action+' ↗'
  $('.fal-panel .fal-uses').innerHTML=tags.map(t=>'<span>●　'+t+'</span>').join('')
})
const cardLink=id=>'#detail/'+encodeURIComponent(id)
const rail=carousel($('.fal-window'),{align:'start',dragFree:true,loop:true})
$('.fal-window').setAttribute('aria-roledescription','carousel')
$('.fal-window').setAttribute('aria-label','Model previews')
$('.fal-window').setAttribute('role','region')
switches('.fal-groups',groups,i=>{
  const cards=$('.fal-cards')
  cards.replaceChildren()
  const featured=['minimax/h3-max/image-to-video','bytedance/seedance-2.5/reference-to-video','blackforestlabs/flux-3.1/edit-image','openai/gpt-image-2.6/sunburst/text-to-image']
  const rank=m=>featured.includes(m[0])?featured.indexOf(m[0]):featured.length
  const worlds=groups[i][0]==='World models'
  const explore=$('.fal-rail-title a')
  explore.href=worlds?'#worlds':'#models'
  explore.textContent=worlds?'Explore Worlds ↗':'Explore all models ↗'
  $('.fal-pick p').textContent=worlds?'Start with a 3D asset, or open Worlds to explore a scene.':'Browse the local catalog of '+models.length+' image, video, audio and 3D endpoints.'
  const list=models.filter(m=>groups[i][1].test(m[1]))
  if(!i)list.sort((a,b)=>rank(a)-rank(b))
  for(const [id,category,name,url] of list.slice(0,14)){
    const a=document.createElement('a')
    a.href=cardLink(id)
    const img=new Image()
    img.alt=''
    img.loading='lazy'
    img.src=url||samples[cards.children.length%samples.length]
    img.onerror=()=>{img.onerror=null;img.src=samples[0]||'./mark.svg'}
    const label=document.createElement('strong')
    label.textContent=name
    const tag=document.createElement('small')
    tag.textContent=category.replaceAll('-',' ')
    const info=document.createElement('p')
    info.textContent='Inspect the input schema, example requests and supported settings for '+id+'.'
    a.append(img,label,tag,info)
    cards.append(a)
  }
  rail.reInit({startIndex:0})
})
$('.fal-rail-title button').onclick=()=>rail.scrollPrev()
$('.fal-rail-title button:last-child').onclick=()=>rail.scrollNext()
for(const [title,pattern] of [['Image models',/text-to-image/],['Video models',/to-video/]]){

  const col=document.createElement('div')
  const heading=document.createElement('strong')
  heading.textContent=title
  col.append(heading)
  for(const [id,,name] of models.filter(m=>pattern.test(m[1])).slice(0,6)){
    const a=document.createElement('a')
    a.textContent=name
    a.href=cardLink(id)
    col.append(a)
  }
  $('.fal-directory .fal-notes').before(col)
}

const footerGroups = [
  ['Labs', [['Google', 'google'], ['Meta','meta'], ['OpenAI','openai'], ['Kling','kling'], ['Black Forest Labs','black-forest-labs'],['MiniMax','minimax']].map(([name, slug])=>[name,'#models/lab='+slug])],
  ['Community', [['Source code', repo], ['Releases',repo+'/releases'], ['Contribute',repo+'/issues'], ['Changelog','#release-notes'],['Learn','#catalog-guide'], ['API examples','#connectors']]],
]
for(const [heading, links] of footerGroups){
  const column = document.createElement('div')
  const label = document.createElement('strong')
  label.textContent = heading
  column.append(label)
  for (const [name, href] of links) {
    const link = document.createElement('a')
    link.href=href
    link.textContent=name
    column.append(link)
  }
  $('.fal-directory .fal-notes').before(column)
}
const snippet=$('.fal-benefits pre')
snippet.textContent=`curl http://127.0.0.1:8789/generate -H "Authorization: Bearer $STUDIO_TOKEN" -H "Content-Type: application/json" -d '{ "provider": "comfyui", "model": "Z-Image Turbo", "prompt": "Morning haze above an alpine lake" }'`
$('.fal-benefits button').onclick=async e=>{
  const button=e.currentTarget
  try{await navigator.clipboard.writeText(snippet.textContent);button.textContent='Copied'}
  catch{button.textContent='Select the command above'}
}
let seed=47
const random=()=> (seed=(1664525*seed+1013904223)>>>0)/4294967296
const ctx = document.querySelector('#home canvas').getContext('2d')
for (let i = 0; i < 185; i++) {
  ctx.fillStyle = ['#acff00', '#fff', '#fff'][i % 3]
  const w = i % 13 ? 10 : 27
  ctx.fillRect(random() * 950, 245 - random() ** 3 * 195, w, w)
}

return ()=>{events.abort();rail.destroy();page.remove()}
}
