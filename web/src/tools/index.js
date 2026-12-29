import { photoPage } from './photo-page.js'
import { mountClip } from './clip.js'
import { html, render, nothing } from 'lit-html'
import { mountWan } from './wan-panel.js'
import { mountVideo } from './video.js'
import { imageTool } from './image.js'
import './tools.css'
import './generator.css'
import './photo-page.css'
import { generators } from './generator-catalog.js'
import { directory } from './directory.js'
import { generator } from './generator.js'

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
    'Crop and resize any image',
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
  const start = (e) => {
    e.preventDefault()
    const data = new FormData(e.target)
    openModel(data.get('model'), { prompt: data.get('prompt') })
  }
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
      ${
        t?.models
          ? html`<form class="ft-video" @submit=${start}>
                <textarea
                  required
                  rows="4"
                  name="prompt"
                  aria-label="Video prompt"
                  placeholder=${t.slug === 'ugc' ? 'What should the creator say?' : 'Describe your video'}
                ></textarea>
                <select name="model" aria-label="Video model">
                  ${t.models.map((id) => html`<option>${id}</option>`)}
                </select>
                <button class="ft-go">Review in Playground →</button>
                <p>Playground uses a paired provider key and incurs charges after confirmation.</p>
                <a
                  href="#colab"
                  @click=${(e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
                    document.getElementById('colab').job = {
                      prompt: root.querySelector('[name=prompt]').value,
                      kind: 'video',
                      start: !!root.querySelector('.ft-local-video input[type=file]')?.files.length,
                    }
                  }}
                  ><u>Prepare Google Colab notebook ↗</u></a
                >
              </form>
              <div class="ft-wan"></div>
              <div class="ft-clip"></div>
              <div class="ft-local-video"></div>`
          : t
            ? html`<div class="ft-surface"></div>`
            : nothing
      }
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
  if (t?.models) {
    mountClip(root, signal)
    mountVideo(root, runner)
    mountWan(root, runner, signal)
  }
  if (photo) editor = imageTool.mount(root.querySelector('.ft-surface'), t, runner, signal)
}
