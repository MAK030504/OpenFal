import { html } from 'lit-html'
import 'img-comparison-slider'
import 'img-comparison-slider/dist/styles.css'
import { guides } from './photo-guides.js'
import { block, orderedTools } from './directory.js'

const base = (id) => './studio-art/' + id + '.jpg'

function example(slug, [key, tag, title, detail, backdrop], open) {
  const resize = slug === 'resize-image'
  const before = slug === 'image-upscaler' ? './edits/' + key + '.webp' : base(key)
  const after =
    slug === 'background-remover' ? './example-cuts/' + key + '.png' : './edits/' + slug + '-' + key + '.webp'
  return html`<article class="ft-example">
    <div class="ft-compare">
      ${
        resize
          ? html`<img loading="lazy" src=${before} alt="" class="ft-framing" /><img
                loading="lazy"
                src=${after}
                alt=${title}
                class="ft-crop"
              />`
          : html`<img-comparison-slider aria-label=${title} value="50">
              <img loading="lazy" slot="first" style=${backdrop ? 'background:#fdd2ab' : ''} src=${backdrop ? after : before} alt=${'Before · ' + tag} />
              <img loading="lazy" slot="second" style=${backdrop ? 'background:#d3e8fa' : ''} src=${after} alt=${'After · ' + title} />
              <span slot="handle">‹　›</span>
            </img-comparison-slider>`
      }
      <button @click=${() => open(before)}>Use this photo ↗</button>
    </div>
    <div class="ft-example-copy">
      <span>${tag}</span>
      <h3>${title}</h3>
      <p>${detail}</p>
    </div>
  </article>`
}

export function relatedTools(slug, tools) {
  const items = orderedTools(tools)
  return html`<section class="ft-related">
    <span>More tools</span>
    <h2>
      Choose the next step<br />
      for your project.
    </h2>
    <p>
      Take an image into another editor, use it as a reference or turn it into a video. Download your result
      first so you can use the same file again.
    </p>
    ${block(
      'Browser tools and quick starts',
      'Work in this tab or review a model and its requirements before running.',
      items.slice(0, 8).filter((t) => t.slug !== slug),
    )}
    ${block(
      'Model and video tools',
      'Choose a connected provider or use your own hardware when the tool supports it. Provider charges can apply.',
      items.slice(8).filter((t) => t.slug !== slug),
    )}
    <a class="ft-all-link" href="#tools">All tools ↗</a>
  </section>`
}

export function photoPage(tool, tools, open) {
  const guide = guides[tool.slug],
    resize = tool.slug === 'resize-image'
  const faq = [
    ...guide.faq,
    [
      'Can I use my own photos privately?',
      'Browser editing keeps your picture on this device. A model may download first. Local AI sends the picture to your paired computer. Opening a provider page does not submit an image.',
    ],
    [
      'What can I upload and save?',
      'Choose PNG, JPEG or WebP up to 30 MB and under 24 megapixels. Individual edits have smaller limits. Download a PNG or save to Assets in this browser.',
    ],
  ]
  const instructions = [
    'Choose a PNG, JPEG or WebP from your device. Drop it on the upload area or try one of the four pictures above. The original file stays unchanged.',
    guide.action,
    'Move the divider across the preview to compare the result. Save a PNG to your device, or choose Save to Assets to use the picture in another project.',
  ]
  return html`<div class="ft-directory ft-photo-guide" data-edit=${tool.slug}>
    <section class="ft-examples">
      <span>${guide.label}</span>
      <h2>${guide.heading}</h2>
      ${guide.examples.map((e) => example(tool.slug, e, open))}
    </section>
    <section class="ft-steps">
      <span>How to use it</span>
      <h2>Three quick steps.</h2>
      <p>
        Start with a picture. Choose the settings that fit your project, compare both versions and save a new
        file.
      </p>
      <div>
        ${guide.steps.map(
          (title, i) =>
            html`<article>
              <span>Step 0${i + 1}</span>
              <h3>${title}</h3>
              <p>${instructions[i]}</p>
            </article>`,
        )}
      </div>
    </section>
    <section class="ft-tips">
      <span>Practical tips</span>
      <h2>${guide.tipsTitle}</h2>
      <p>
        Take a moment to inspect the version you plan to use. A small change can help keep important details
        visible.
      </p>
      <div>
        ${guide.tips.map(
          ([title, body], i) =>
            html`<article>
              <span>Tip 0${i + 1}</span>
              <h3>${title}</h3>
              <p>${body}</p>
            </article>`,
        )}
      </div>
    </section>
    <section class="ft-development">
      <div>
        <span>For developers</span>
        <h2>${resize ? 'Prepare a whole series of pictures.' : 'Automate the edit.'}</h2>
        <p>
          Connect this edit to an image source and an output in Workflows. Save the graph and reuse the same
          steps on another project.
        </p>
        <div class="ft-links">
          <a href="#workflows">Open workflows ↗</a
          ><a href=${tool.model ? '#detail/' + encodeURIComponent(tool.model) : '#models'}
            >${tool.model ? 'Paid API ↗' : 'API catalog ↗'}</a
          >
        </div>
      </div>
    </section>
    <section class="ft-faq">
      <span>FAQ</span>
      <h2>Common questions</h2>
      ${faq.map(
        ([q, a]) =>
          html`<details>
            <summary>${q}</summary>
            <p>${a}</p>
          </details>`,
      )}
    </section>
    ${relatedTools(tool.slug, tools)}
  </div>`
}
