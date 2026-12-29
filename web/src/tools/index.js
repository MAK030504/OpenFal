import { photoPage } from './photo-page.js'
import { handOff } from '../media/bridge.js'
import { html, render, nothing } from 'lit-html'
import { imageTool } from './image.js'
import './tools.css'
import './generator.css'
import './photo-page.css'
import { generators } from './generator-catalog.js'
import { directory } from './directory.js'
import { generator } from './generator.js'
import { moviePage } from './generator-movie.js'
import './generator-video.css'
import './generator-movie.css'

const images = [
  [
    'background-remover',
    'Background Remover',
    'Remove a photo background',
    'Cut out an object or a person in this browser. Choose the automatic tool or the portrait model, adjust the edges and save the transparent result as a PNG.',
    'fal-ai/ideogram/remove-background',
  ],
  [
    'image-upscaler',
    'Image Upscaler',
    'Turn a small image into a large one',
    'Enhance fine details with a neural network in your browser or use Real-ESRGAN on your GPU. Compare the result and download a full-size PNG without a watermark.',
    'fal-ai/clarity-upscaler',
  ],
  [
    'image-extender',
    'Image Extender',
    'Expand the edges to fit a wider picture',
    'Keep the entire picture in a new frame. Choose a blur, a solid color or transparency in this tab, or generate a new background on your own computer.',
    'fal-ai/flux-2-pro/outpaint',
  ],
  [
    'resize-image',
    'Image Resizer',
    'Reframe a picture to fit',
    'Fit your photo into a square, a story or a custom frame. Choose exact pixel dimensions, move the crop to keep your subject in view and save the result as PNG, JPEG or WebP. The edit stays in this browser.',
  ],
].map(([slug, name, title, description, model]) => ({ slug, name, title, description, model }))

const textModels = [
  'fal-ai/veo3.1',
  'minimax/h3-max/text-to-video',
  'meta/muse-video-2/text-to-video',
  'blackforestlabs/flux-3-max/text-to-video',
]
const videos = [
  [
    'ugc',
    'UGC Video Generator',
    'Plan a product video',
    'Write the product brief. Add references and review the model settings in the playground.',
    ['meta/muse-video-2/reference-to-video', 'bytedance/seedance-2.5/us/reference-to-video'],
  ],
  [
    'ai-video-generator',
    'AI Video Generator',
    'Generate a video',
    'Start with a prompt. Pick an image-to-video model to add a starting frame in the playground.',
    [...textModels, 'minimax/h3-max/image-to-video', 'meta/muse-video-2/image-to-video'],
  ],
  [
    'text-to-video',
    'Text to Video',
    'Turn a script into video',
    'Write a prompt and choose a model. Review its schema before running.',
    textModels,
  ],
].map(([slug, name, title, description, models]) => ({ slug, name, title, description, models }))

export const toolsModule = { contract: 1, version: '1.0.0', mount }
function cards(items) {
  return html`<div class="ft-cards">
    ${items.map(
      (t) =>
        html`<a href=${'#tools/' + t.slug}>
          <small>${t.models ? 'Browser · Local GPU · Colab · API' : 'Browser'}</small>
          <h3>${t.name} ↗</h3>
          <p>${t.description}</p></a
        >`,
    )}
  </div>`
}
function mount(root, slug, openModel, runner, signal) {
  if (!slug) return directory(root, [...images, ...videos])
  const gen = generators.find((t) => t.slug === slug)
  if (gen) return generator(root, gen, runner, openModel, signal, [...images, ...videos])
  const t = [...images, ...videos].find((t) => t.slug === slug)
  const photo = t && !t.models
  let editor
  const openSample = async (src) => {
    const file = root.querySelector('.ft-surface')
    file.scrollIntoView({ block: 'center' })
    if (!editor || signal.aborted) return
    await editor.load(src)
  }
  if (t?.models) return moviePage(root, t, [...images, ...videos], openModel, runner, signal)
  document.title = (t?.name || 'Tools') + ' · OpenFal'
  render(
    html`<div class=${photo ? 'ft-wrap ft-picture' : 'ft-wrap'} data-tool=${slug || 'all'}>
      <div class="ft-crumb">
        <a href="#home">Home</a>　/　<a href="#tools">Tools</a>${t ? '　/　' + t.name : ''}
      </div>
      <div class="ft-intro">
        <span>${t ? (t.models ? '' : 'Free ') + t.name : 'OpenFal Tools'}</span>
        <h1>
          ${t?.title || 'Image tools and video generators'}${t && !t.models ? html` <em>free</em>` : nothing}.
        </h1>
        <p>
          ${t?.description || 'Remove backgrounds, resize and extend images in your browser. Create video with ComfyUI, a Google Colab notebook or your provider key.'}
        </p>
      </div>
      ${t ? html`<div class="ft-surface"></div>` : nothing}
      ${
        photo
          ? photoPage(t, [...images, ...videos], openSample)
          : html` <h2>Free in your browser</h2>
              ${cards(images)}
              <h2>Video generators</h2>
              ${cards(videos)}`
      }
    </div>`,
    root,
  )
  if (photo) {
    const host = root.querySelector('.ft-surface')
    editor = imageTool.mount(host, t, runner, signal)
    const form = host.querySelector('.ft-work form')
    const actions = document.createElement('small')
    const enhance = slug === 'image-upscaler'
    const route = enhance ? 'imagineart/enhance' : 'imagineart/edit'
    render(html`<a href=${'#' + route} @click=${event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      event.preventDefault()
      if (form.querySelector('.ft-go').disabled) {
        form.querySelector('[role=status]').textContent = 'Wait for your picture to finish loading or processing first.'
        return
      }
      const result = form.querySelector('a[download]')
      const image = result.hidden ? host.querySelector('.ft-photo img').src : result.href
      handOff(route, {
        image: image.startsWith('data:image/') ? image : undefined,
        prompt: form.elements.fill?.value === 'Generate' ? form.elements.prompt.value : undefined,
      })
    }}>ImagineArt · ${enhance ? 'Enhance' : 'Edit'} with a key ↗</a> · <a href="#rates">Compare rates</a>`, actions)
    form.append(actions)
  }
}
