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
const questions = [
  [
    'What can I make without a key?',
    'Resize, extend and upscale a photo, make a portrait cutout, render a procedural landscape or export captioned video. Model-based generation uses your GPU, interactive notebook or paid provider account.',
  ],
  [
    'Do I need an account?',
    'Browser edits require no sign-in. Pair with your own runner for local AI or to use a provider key. Nothing here grants free credits on a commercial service.',
  ],
  [
    'Can I use the result commercially?',
    'Check the terms of each model and the rights to your source files before publishing. The catalog includes license information where available.',
  ],
  [
    'What will happen to my original?',
    'The editor creates a new file. Check the dimensions in the preview and download the result. Your original stays on your device unless you explicitly send it for processing.',
  ],
  [
    'How can I automate a workflow?',
    'Start in Workflows for a visual graph. For larger runs, create an endpoint and use the queue API from a local process.',
  ],
  [
    'Which tool should I use?',
    'Resize to fit a layout, upscale to increase detail, extend to add margins or remove a portrait background. Use a generator when you need a new subject or scene.',
  ],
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
            <small>${t.endpoint || t.models ? 'GPU · Colab · Paid API' : 'Free'}</small>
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
          Drop a photo to isolate a subject, upscale a small file or expand its borders. You can download
          edits without an account. For a new image or video, review the model and its inputs before sending
          the request. Local GPU, notebook and paid API options are listed on each generator.
        </p>
        <div class="ft-links">
          <button @click=${() => root.querySelector('#ft-all').scrollIntoView()}>Browse the tools</button
          ><a href="#explore">APIs for developers</a>
        </div>
      </section>
      <section id="ft-all">
        <span>All Tools</span>
        <h2>Choose a tool for your task.</h2>
        <p>
          Start with a file or write a prompt. Browser edits stay on this device. Connected models show their
          destination before you run.
        </p>
        ${block('Free in your browser', 'Edit a photo locally, or use a quick start to configure a generator. Remote models may charge per request.', items.slice(0, 8))}
        ${block('More models and video workflows', 'Review the engine and cost before using a provider. A successful local render does not spend hosted credits.', items.slice(8))}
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
            <a href="#models">Browse the models</a><a href="#keys">Manage API keys</a>
          </div>
        </div>
      </section>
      <section class="ft-faq">
        <span>FAQ</span>
        <h2>Common questions</h2>
        ${questions.map(
          ([q, a]) =>
            html`<details>
              <summary>${q}</summary>
              <p>${a}</p>
            </details>`,
        )}
      </section>
    </div>`,
    root,
  )
}
