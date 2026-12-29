import { html, render } from 'lit-html'
import { generators } from './generator-catalog.js'
export const toolOrder = [
  'background-remover',
  'image-upscaler',
  'image-extender',
  'resize-image',
  'ai-image-generator',
  'flux-video',
  'grok-imagine-free',
  'minimax-h3-max',
  'minimax-h3-image',
  'kling-image-4',
  'mai-image-2.7',
  'seedance-2.0-free',
  'seedance-2.5-free',
  'ugc',
  'ai-video-generator',
  'text-to-video',
]
const starters = [
  ['Make your first postcard', 'Pick a scene, add an optional photo and download the finished picture.', '#playground/browser/first'],
  ['Fit a photo to a frame', 'Choose a size, position your picture in the frame and save a copy.', '#tools/resize-image'],
  ['Remove a background', 'Choose a portrait or an object and download a transparent picture.', '#tools/background-remover'],
  ['Make room for a headline', 'Extend one side of your picture and soften the new background.', '#tools/image-extender'],
  ['Narrate a passage', 'Enter a few sentences and choose a voice. The first use downloads the voice model.', '#speech'],
  ['Repeat the same edits', 'Connect a few steps, add your files and save the workflow to use again.', '#workflows'],
]
export const orderedTools = (tools) =>
  toolOrder.map((slug) => [...tools, ...generators].find((t) => t.slug === slug))
export const block = (title, hint, list) =>
  html`<section class="ft-set">
    <h3>${title}</h3>
    <p>${hint}</p>
    <div class="ft-cards">
      ${list.map(
        (t) =>
          html` <a href=${'#tools/' + t.slug}>
            <small>${t.endpoint || t.models ? 'Model or paid key' : 'Free'}</small>
            <h3>${t.title}</h3>
            <p>
              ${t.slug === 'resize-image' ? 'Drag to frame a crop, pick a preset or choose an exact size. Save PNG, JPEG or WebP.' : t.slug === 'image-extender' ? 'Add space at the sides with a soft blur, transparency or a background generated on your computer.' : t.description}
            </p>
            <strong>Open ${t.name} →</strong>
          </a>`,
      )}
    </div>
  </section>`
export function directory(root, tools) {
  const items = orderedTools(tools)
  document.title = 'Image tools and video generators · OpenFal'
  render(
    html`<div class="ft-directory">
      <section class="ft-intro">
        <h1>Free photo tools &amp; AI video makers</h1>
        <h2>
          Edit photos in your browser. Generate images and video using your own models or a provider key.
        </h2>
        <p>
          Choose a tool below, then open a photo to remove its background, make it larger or add space
          around it. Download your edits without an account. For a new picture or movie, choose where
          to run the model and review the cost before you start.
        </p>
        <div class="ft-links">
          <button @click=${() => root.querySelector('#ft-all').scrollIntoView()}>Browse the tools</button
          ><a href="#editor">Edit an image with layers</a><a href="#mesh">Open a 3D model</a>
          <a href="#explore">Connect from code</a>
        </div>
      </section>
      <section id="ft-all">
        <span>All Tools</span>
        <h2>Choose a tool for your task.</h2>
        <p>
          Start with a file or write a prompt. Browser edits stay on this device. Connected models show their
          destination before you run.
        </p>
        ${block('Photo edits and quick starts', 'Edit a photo in this browser for free. For a new picture or video, choose a model and check the cost.', items.slice(0, 8))}
        ${block('More models and video workflows', 'Choose a model on your computer or use your own paid account. You can review the settings before starting.', items.slice(8))}
      </section>
      <section class="ft-development">
        <div>
          <span>For Developers</span>
          <h2>Process a whole collection of pictures or clips</h2>
          <p>
            Inspect the schema for a model, copy a sample request, and track its result in your queue. Keep
            keys in the paired runner.
          </p>
          <div class="ft-links">
            <a href="#imagineart/image">ImagineArt · Official</a><a href="#rates">Compare rates</a>
            <a href="#models">View the catalog</a><a href="#keys">Manage API keys</a>
          </div>
        </div>
      </section>
      <section class="ft-faq">
        <span>Quick starts</span>
        <h2>Pick a first project</h2>
        ${starters.map(
          ([title, steps, href]) =>
            html`<details>
              <summary>${title}</summary>
              <p>${steps} <a href=${href}>Start project →</a></p>
            </details>`,
        )}
      </section>
    </div>`,
    root,
  )
}
