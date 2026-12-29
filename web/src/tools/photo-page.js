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
      <p>${slug === 'image-upscaler' && key === 'headshot'
        ? 'Download the enlarged image and check the eyes, hair and mouth at full size. A model can change small features.'
        : detail}</p>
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

// These shortcuts use the same control values and undo history as the editor.
// Only Apply runs a model or sends a photo to the connected computer.
const adjustments = {
  'image-upscaler': [
    ['Double the size', 'A 600 × 400 photo becomes 1200 × 800. Browser resize keeps the existing colors and works without a model.', 'Set 2× resize', { factor: '2' }],
    ['Compare fine lines', 'Use a threefold resize as a starting point. Download it before trying the browser model at the same size.', 'Set 3× resize', { factor: '3' }],
    ['Enlarge a small logo', 'Four times the width and height makes sixteen times as many pixels. Keep the output within 20 megapixels and 8192 pixels per side.', 'Set 4× resize', { factor: '4' }],
    ['Enhance texture', 'The browser model enlarges each side threefold. Choose a source up to 2.2 megapixels and 2730 pixels per side. Check text carefully after applying.', 'Select browser AI', { factor: 'AI 3×' }],
    ['Use a connected computer', 'Real-ESRGAN doubles each side. Setup may need a 67 MB download. Applying sends your photo to that computer. Use up to 8 MB, 2.5 megapixels and 4096 pixels per side.', 'Select local 2×', { factor: 'GPU 2×' }],
  ],
  'background-remover': [
    ['Isolate an object', 'Start with a single clear subject. The browser downloads a 4.6 MB model on first use. Apply to see the cutout against a checkerboard.', 'Select people and objects', { subject: 'auto', trim: '0' }],
    ['Cut out a portrait', 'The portrait model downloads from Google and runs in this browser. It selects people automatically. Edge trim is available in People & objects.', 'Select portrait mode', { subject: 'portrait' }],
    ['Keep soft edges', 'Try a little less trim around hair or soft fabric. This selects People & objects and keeps more of the partly transparent edge.', 'Set trim to −12', { subject: 'auto', trim: '-12' }],
    ['Reduce a pale rim', 'Try a tighter edge if the old background shows around the subject. This selects People & objects. Apply and compare fine strands before exporting.', 'Set trim to 12', { subject: 'auto', trim: '12' }],
    ['Practice on a product', 'Open the bottle example. Choose People & objects and apply the cutout to check the outline against the checkerboard.', 'Load bottle example', 'bottle'],
  ],
  'image-extender': [
    ['Fit a wide header', 'A 1500 × 500 frame gives a portrait room on both sides. Start with blurred margins, then adjust the horizontal position.', 'Set wide header', { preset: '1500×500', fill: 'Blur' }],
    ['Frame a vertical story', 'Fit the whole photo into 1080 × 1920. Move the picture toward the bottom to leave space above it.', 'Set story size', { preset: '1080×1920' }],
    ['Make a square', 'Keep the full photo inside a 1080 × 1080 square. A square source already fills the frame.', 'Set square frame', { preset: '1080×1080' }],
    ['Center the picture', 'A position slider works along an axis with empty space. Set both to the middle to balance the margins.', 'Center in frame', { x: '50', y: '50' }],
    ['Soften the margins', 'A blurred copy of the photo fills the extra space. Apply to compare the colors along each edge.', 'Choose blur', { fill: 'Blur' }],
    ['Choose a solid color', 'Open the Background swatch to choose the margin color. A frame with different proportions from the source makes the margins visible.', 'Show color controls', { fill: 'Color' }],
    ['Keep blank space clear', 'Transparent fill and PNG preserve clear margins. A checkerboard marks the transparent areas in the preview.', 'Set transparent PNG', { fill: 'Transparent', format: 'png' }],
    ['Generate new scenery', 'Use a frame between 1:2 and 2:1. Describe the surroundings and light. Applying sends a smaller picture and the description to the local model on your computer.', 'Select local generation', { fill: 'Generate' }],
  ],
  'resize-image': [
    ['Crop a square', 'Set a 1080 × 1080 crop. Drag the crop over the subject or move the position sliders.', 'Set square crop', { preset: '1080×1080' }],
    ['Frame a portrait', 'A 1080 × 1350 crop gives a vertical 4:5 picture. Leave a little room above the head.', 'Set portrait crop', { preset: '1080×1350' }],
    ['Make a video thumbnail', 'Use 1280 × 720 and check the top and bottom of the frame. The part outside the crop will be removed.', 'Set thumbnail size', { preset: '1280×720' }],
    ['Set an exact size', 'Enter 16 to 8192 pixels per side and keep the total within 20 megapixels. Match the original proportions to keep the full photo at 100% zoom.', 'Use custom size', { preset: 'Custom', zoom: '100' }],
    ['Zoom into the subject', 'A smaller crop fills the same output size. Drag the crop to position the subject, then apply.', 'Set zoom to 150%', { zoom: '150' }],
    ['Make a smaller JPEG', 'Start with quality 85. Apply and check the file size below the settings. JPEG turns transparent areas white.', 'Set JPEG quality to 85', { format: 'jpeg', quality: '85' }],
    ['Keep transparent edges', 'Choose PNG for cutouts or logos. The quality slider is available for JPEG and WebP.', 'Select PNG', { format: 'png' }],
  ],
}

function useAdjustment(button, choice, open) {
  const work = button.closest('.ft-picture').querySelector('.ft-work')
  const form = work.querySelector('form')
  const feedback = button.nextElementSibling
  feedback.textContent = ''
  if (form.inert || form.querySelector('.ft-go').disabled) {
    feedback.textContent = 'Finish the current action or cancel it before changing settings.'
    return
  }
  if (choice === 'bottle') return open(base('product-shot'))
  if (choice === 'file') {
    form.querySelector('.ft-pick').click()
    work.scrollIntoView({ block: 'center' })
    return
  }
  if (choice === 'projects') {
    const projects = work.querySelector('.ft-projects')
    if (projects.hidden) form.querySelector('[data-projects]').click()
    projects.querySelector('input').focus()
    projects.scrollIntoView({ block: 'center' })
    return
  }
  if (form.querySelector('.ft-settings').hidden) form.querySelector('.ft-adjust').click()
  // Dispatch one change for the group so one Undo restores the previous settings.
  const first = form.elements.namedItem(Object.keys(choice)[0])
  for (const [key, value] of Object.entries(choice)) form.elements.namedItem(key).value = value
  first.dispatchEvent(new Event('input', { bubbles: true }))
  first.dispatchEvent(new Event('change', { bubbles: true }))
  const focus = choice.fill === 'Color' ? 'color' : choice.fill === 'Generate' ? 'prompt' :
    choice.preset === 'Custom' ? 'width' : null
  const target = focus ? form.elements.namedItem(focus) : first.disabled ? form.querySelector('.ft-go') : first
  target.focus({ preventScroll: true })
  target.scrollIntoView({ block: 'center' })
}

export function photoPage(tool, tools, open) {
  const guide = guides[tool.slug],
    resize = tool.slug === 'resize-image'
  const shortcuts = [
    ['Start from your own file', 'Choose one PNG, JPEG or WebP up to 30 MB and 24 megapixels. Some edits require a smaller source. Your original file stays unchanged.', 'Choose a photo', 'file'],
    ...adjustments[tool.slug],
    ['Keep an editable version', 'Save edit keeps one quick copy for this tool. Use Projects to name several versions and reopen their settings and undo history in this browser.', 'Show saved projects', 'projects'],
  ]
  const instructions = [
    'Choose a PNG, JPEG or WebP from your device. Drop it on the upload area or try one of the four pictures above. The original file stays unchanged.',
    guide.action,
    'Choose Apply, then move the divider to compare both versions. Download the result or choose Save to Assets to keep a copy in this browser.',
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
              <h3>${title === 'Leave room for alpha' ? 'Keep clear edges' : title}</h3>
              <p>${body}</p>
            </article>`,
        )}
      </div>
    </section>
    <section class="ft-development">
      <div>
        <span>Workflows</span>
        <h2>${resize ? 'Reuse a crop.' : 'Repeat an edit.'}</h2>
        <p>
          In Workflows, choose
          ${({ 'resize-image': 'Crop', 'image-extender': 'Extend', 'image-upscaler': 'Upscale', 'background-remover': 'Subject cutout' })[tool.slug]}
          and connect a saved picture to that step. Choose your settings and save the workflow to reuse it.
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
      <span>Editing guide</span>
      <h2>Tools and settings</h2>
      ${shortcuts.map(
        ([title, hint, label, choice]) =>
          html`<details>
            <summary>${title}</summary>
            <p>${hint}</p>
            <button type="button" @click=${(event) => useAdjustment(event.currentTarget, choice, open)}>${label}</button>
            <span aria-live="polite"></span>
          </details>`,
      )}
    </section>
    ${relatedTools(tool.slug, tools)}
  </div>`
}
