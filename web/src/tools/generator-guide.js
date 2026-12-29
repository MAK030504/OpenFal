import { html, nothing } from 'lit-html'
import EmblaCarousel from 'embla-carousel'
import { download } from '../console/store.js'
import { falCatalog, falReference } from '../models/fal.js'
import { publicArtwork } from '../models/api-examples.js'
import { copy, copyText } from '../models/reference-copy.js'
import { relatedTools } from './photo-page.js'
import { generators } from './generator-catalog.js'
import { launchFilm, modelIdeas, promptTips, imageSpecifications } from './generator-tour.js'

const detail = (id) => '#detail/' + encodeURIComponent(id)
const picture = (id) => './studio-art/' + id + '.avif'
const topics = [
  'Vehicle study',
  'Studio lighting',
  'Architecture',
  'Interior',
  'Pattern',
  'Glass',
  'Colored light',
  'Seascape',
  'Poster idea',
  'Landscape',
]
const cards = [
  [
    'after-hours',
    'Knitted convertible',
    'A vintage convertible knitted from thick orange wool, with knitted tires and mirrors. Use a low side view and leave one loose thread.',
  ],
  [
    'product-shot',
    'Moss runners',
    'Running shoes grown from moss, clover and small white flowers. Put them on an olive green block. Add a hard diagonal shadow and laces made of roots.',
  ],
  [
    'violet-gate',
    'Velvet staircase',
    'A stage set of arches and stairs, upholstered in buttoned violet velvet. Seat a small white dog on the top step and use one hard light.',
  ],
  [
    'interior',
    'Carpet room',
    'A living room where the walls, sofa, lamp and plant wear the same pink carpet. Leave one lime green chair bare. Keep the room otherwise empty.',
  ],
  [
    'sticker',
    'Enamel beetles',
    'Rows of enamel beetles in jewel colors with fine metal lines, pinned on cream linen. Let a single beetle crawl away from its place.',
  ],
  [
    'cover',
    'Goldfish solo',
    'A saxophone of clear blue glass filled with water. Two goldfish swim through its curve. Keep the backdrop a flat tomato red.',
  ],
  [
    'relight',
    'Three flashes',
    'A white plaster elephant on a white floor, lit by a pink, a yellow and a blue flash. Let the three colored shadows cross behind it.',
  ],
  [
    'ember-tide',
    'Silk wave',
    'A breaking ocean wave sewn from layers of red and orange silk. Set a folded white paper boat on the crest against a pale pink wall.',
  ],
  [
    'poster',
    'Tulip matches',
    'A giant open matchbox whose matches carry red tulips instead of heads. Let one tulip burn with a small flame. Leave space for a title above it.',
  ],
  [
    'amber-dunes',
    'Spice caravan',
    'A desert of turmeric, paprika and cinnamon powder, seen from low down. Send a caravan of tiny brass camels along a ridge under a blue sky.',
  ],
]

export function imageHeader(tool) {
  const main = tool.slug === 'ai-image-generator'
  return html`<div class="ft-crumb">
      <a href="#home">Home</a> / <a href="#tools">Tools</a> / ${tool.title}
    </div>
    <div class="fg-heading">
      <span>${main ? 'Model · ' + tool.name : 'AI image studio'}</span>
      <h1>${tool.title}</h1>
      ${main ? html`<h2>Make a new picture or edit a photo</h2>` : nothing}
      <p>
        ${
          main
            ? html`Describe a scene for <a href=${detail(tool.endpoint)}>${tool.name}</a> or add a photo and
                explain what to change. Try a sketch, a product shot or a landscape. Pick your own model to
                work locally, or review provider charges before sending a request. See the
                <a href=${detail(tool.endpoint) + '/api'}>image API guide</a>.`
            : tool.description + ' Select a shape and check your engine before you run.'
        }
      </p>
    </div>`
}

export function gallery() {
  return html`<div
    class="fg-gallery"
    role="region"
    aria-label="Illustrated prompt ideas"
    aria-roledescription="carousel"
  >
    <div class="fg-viewport">
      <div class="fg-track">
        ${cards.map(([id, title]) => html`<img src=${picture(id)} alt=${title} draggable="false" />`)}
      </div>
    </div>
    <div class="fg-caption">
      <div aria-live="polite">
        <strong></strong>
        <p></p>
      </div>
      <div class="fg-pager">
        <button type="button" class="fg-use">Use this prompt</button>
        <span class="fg-index"></span>
        <div class="fg-dots">
          ${cards.map(([, title]) => html`<button type="button" aria-label=${'Show ' + title}></button>`)}
        </div>
        <button type="button" aria-label="Previous idea">←</button>
        <button type="button" aria-label="Next idea">→</button>
      </div>
      <small>OpenFal illustrations for inspiration. Your result will vary.</small>
    </div>
    <div class="fg-strip">One picture per request · Format depends on the engine</div>
  </div>`
}

export function initGallery(root, signal, usePrompt) {
  const host = root.querySelector('.fg-gallery')
  const carousel = EmblaCarousel(host.querySelector('.fg-viewport'), { loop: true })
  const dots = [...host.querySelectorAll('.fg-dots button')]
  const jump = () => matchMedia('(prefers-reduced-motion: reduce)').matches
  const update = () => {
    const index = carousel.selectedScrollSnap()
    host.querySelector('strong').textContent = cards[index][1]
    host.querySelector('p').textContent = cards[index][2]
    host.querySelector('.fg-index').textContent = index + 1 + ' / ' + cards.length
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)))
    host.querySelectorAll('img').forEach((img, i) => img.setAttribute('aria-hidden', String(i !== index)))
  }
  carousel.on('select', update).on('reInit', update)
  dots.forEach((dot, i) => (dot.onclick = () => carousel.scrollTo(i, jump())))
  host.querySelector('[aria-label="Previous idea"]').onclick = () => carousel.scrollPrev(jump())
  host.querySelector('[aria-label="Next idea"]').onclick = () => carousel.scrollNext(jump())
  host.querySelector('.fg-use').onclick = () => usePrompt(cards[carousel.selectedScrollSnap()][2])
  host.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return
    e.preventDefault()
    if (e.key === 'ArrowRight') carousel.scrollNext(jump())
    else carousel.scrollPrev(jump())
  }
  update()
  const dispose = () => {
    signal.removeEventListener('abort', dispose)
    carousel.destroy()
    host.remove()
  }
  signal.addEventListener('abort', dispose, { once: true })
  return () => {
    if (host.isConnected) dispose()
  }
}

const features = [
  [
    'night-crossing',
    'Describe the picture in layers',
    'Begin with a subject and a setting. Follow with the time of day, the direction of the light and what should be in focus.',
    'A zebra walks over a crossing on an empty street at night. Its black stripes slide off and lie down on the wet asphalt.',
  ],
  [
    'packshots',
    'Change a detail in a reference',
    'Add your own picture above and specify what should stay fixed. The reference changes the provider route to an image edit. Check the destination before sharing a private photo.',
    'Keep the shape of every bottle and the strict grid. Replace the surface with a warm ochre table and cast long shadows to the left.',
  ],
  [
    'figurine',
    'Explore an illustration style',
    'Use concrete materials to set a visual direction. Keep your composition and change one detail at a time to compare the results.',
    'Make the porcelain astronaut out of matte clay. Arrange white ceramic tiles in a semicircle behind it. Place its shadow directly to the right.',
  ],
  [
    'billboard',
    'Plan the type and layout',
    'Give short lettering in quotes and place it on a simple surface. Inspect every word at full size before you publish, or add final type separately in your design tool.',
    'Hang a small flag reading “OPEN” below the basket of a knitted balloon. Leave the upper left empty for a headline.',
  ],
]
const steps = [
  [
    'Describe the scene',
    'Use a starting prompt or write your own. For an edit, drop a picture into the reference area and say what to keep.',
  ],
  [
    'Choose the engine',
    'Select a frame shape. Use an installed model on your computer or review the price of a provider request.',
  ],
  [
    'Keep the result',
    'Download your image, or save it to Assets in this browser. You can use the download as a new reference.',
  ],
]
const useCases = [
  [
    'Product studies',
    'Test a single object against different surfaces. Keep the light source and camera position fixed.',
  ],
  [
    'Social graphics',
    'Frame a square picture with a clear edge around the subject. Check the composition at thumbnail size.',
  ],
  [
    'Campaign drafts',
    'Build a family of pictures around one color palette, then compare the strongest variations.',
  ],
  ['Storyboards', 'Describe a wide establishing shot first and use it as a reference for the close-up.'],
  ['Cover art', 'Choose a tall frame and leave clear space for a title, a byline and any publisher marks.'],
  [
    'Visual prototypes',
    'Save the image in Assets or download it for a mockup. Check the model terms before publication.',
  ],
]
const imageTasks = [
  [
    'Frame a product photo',
    'Try the example in a square frame. Swap the cup for your product and describe its surface. Review the selected engine before you generate.',
    'A speckled clay cup on a linen cloth. Show the curved handle in profile, with a soft shadow to the right.',
  ],
  [
    'Change the light in a photo',
    'Attach one photo and describe what to keep. Check the model link above the prompt to see the edit operation. Remove the image to return to text alone.',
    'Keep the subject and camera angle. Change the light to late afternoon and add a soft golden reflection on the left.',
  ],
  [
    'Make a landscape without a key',
    'Remove any reference image. Select Browser under Run with, choose a wide frame and generate. This draws a landscape in your browser using shapes and colors.',
  ],
  [
    'Run a model on this computer',
    html`<a href="#compute">Check your computer</a> and connect a local image model. Return here, choose My ComfyUI checkpoint and select the installed model before generating.`,
  ],
  [
    'Check where your photo goes',
    'Read the destination in Run with before confirming. A provider receives your attached image. A local edit may leave a copy in the input folder on your computer.',
  ],
  [
    'Prepare a reference image',
    'Choose a PNG, JPEG or WebP up to 8 MiB and 24 megapixels. Crop out private details and leave room around the area you want to change.',
  ],
  [
    'Leave space for a title',
    'Choose the tall 3:4 frame for a cover. Check the output size supported by your model before running the example.',
    'A small white fishing boat sits near the bottom of the frame. Leave the upper half clear, with a pale sky above the horizon.',
  ],
  [
    'Get an estimate before a run',
    'Select fal and choose Estimate cost. Confirm only if you want to send the inputs for a quote. Generating the picture requires a separate confirmation.',
  ],
  [
    'Adjust model settings',
    'Select fal, then choose Review in Playground. Check the available controls for that model and change one setting before running your draft.',
  ],
  [
    'Compare two image models',
    html`Take the same description and reference into <a href="#sandbox">Sandbox</a>. Choose compatible models and check each cost before comparing the results.`,
  ],
  [
    'Recover an interrupted image',
    html`Find the request number in <a href="#jobs">Queue</a> before trying again. Stopping updates in this tab can leave the provider job running.`,
  ],
  [
    'Keep the original and an edit',
    'Choose Download to keep the first picture on your device. Use Edit to adjust a copy, or Save to Assets to keep the picture in this browser.',
  ],
  [
    'Use a picture as a first frame',
    html`Download the picture and open the <a href="#tools/ai-video-generator">video tool</a>. Choose a model that accepts a starting image and describe one movement.`,
  ],
  [
    'Prepare a picture for sharing',
    'Review the image at full size. Check the terms for the model you used and confirm you have permission to share the reference material.',
  ],
]

export function quickStarts(title, tasks, usePrompt) {
  return html`<section class="ft-faq">
    <span>Quick starts</span>
    <h2>${title}</h2>
    ${tasks.map(([task, steps, draft]) => html`<details>
      <summary>${task}</summary>
      <p>${steps}</p>
      ${draft ? html`<blockquote>${draft}</blockquote>
        ${usePrompt ? html`<button type="button" @click=${e => {
          const note = e.currentTarget.nextElementSibling
          note.textContent = usePrompt(draft) === false ? 'Finish your current request before loading this draft.' : ''
        }}>Load this draft ↑</button><small role="status"></small>` : copy(draft, 'Copy this draft')}` : nothing}
    </details>`)}
  </section>`
}

const models = falCatalog()
  .initial.filter(({ category }) => category === 'text-to-image')
  .slice(0, 16)

export function exampleCode(tool, operations) {
  let language = 'JavaScript',
    operation = 0,
    edit = false
  const endpoint = () => operations ? operations[operation][1] : edit ? tool.reference : tool.endpoint
  function snippet() {
    if (operations) {
      const [, id, input] = operations[operation]
      const options = id.startsWith('minimax/h3-max/') ? { prompt_expansion_mode: 'balanced' } : {}
      return falReference.snippet(id, { ...options, ...input }, language)
    }
    const body = edit ? { prompt: features[1][3], image_urls: [publicArtwork('product-shot')] } : { prompt: cards[0][2] }
    if (tool.slug === 'kling-image-4' && !edit) {
      body.result_type = 'series'
      body.prompt =
        'A visual series of the same knitted orange convertible. Start with the headlights and finish with a wide view of the car and its ball of wool.'
    }
    if (edit && ['kling-image-4', 'mai-image-2.7'].includes(tool.slug)) {
      body.image_urls.push(publicArtwork('interior'))
      body.prompt =
        'Keep the shoes from the first image. Use the surface, lighting and color palette from the second image.'
    }
    return falReference.snippet(endpoint(), body, language)
  }
  function pick(e) {
    const selected = e.currentTarget,
      host = selected.closest('.fg-code')
    if (selected.dataset.lang) language = selected.dataset.lang
    else if (operations) operation = Number(selected.dataset.mode)
    else edit = selected.dataset.mode === 'edit'
    for (const button of selected.parentNode.children)
      button.setAttribute('aria-pressed', String(button === selected))
    host.querySelector('pre').textContent = snippet()
    host.closest('.fg-api').querySelector('.fg-doc').href = detail(endpoint()) + '/api'
    host.querySelector('.fg-copy').textContent = 'Copy'
  }
  return html`<section class="fg-api">
    <span>API guide</span>
    <h2>Use ${tool.name} in your application</h2>
    <p>
      Use your <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noreferrer">fal key</a>
      on a trusted server. Running an example may incur charges. The links use OpenFal pictures.
      Replace them with files you have permission to share.
      ${
        tool.slug === 'kling-image-4'
          ? 'The text example requests a series. The edit example combines two references.'
          : tool.slug === 'mai-image-2.7'
            ? 'The edit example uses two reference photos.'
            : ''
      }
    </p>
    <div class="fg-code">
      <div role="group" aria-label="Example language">
        ${falReference.languages.map((lang) => html`<button data-lang=${lang} aria-pressed=${String(language === lang)} @click=${pick}>${lang}</button>`)}
      </div>
      <div role="group" aria-label="Example operation">
        ${
          operations
            ? operations.map(
                ([title], i) =>
                  html`<button data-mode=${i} aria-pressed=${String(i === 0)} @click=${pick}>
                    ${title}
                  </button>`,
              )
            : html`<button data-mode="text" aria-pressed="true" @click=${pick}>From text</button>
                <button data-mode="edit" aria-pressed="false" @click=${pick}>From a picture</button>`
        }
      </div>
      <button
        class="fg-copy"
        @click=${(e) => copyText(e.currentTarget, snippet())}
      >
        Copy
      </button>
      <pre tabindex="0" aria-label="Example code">${snippet()}</pre>
    </div>
    <a class="fg-doc" href=${detail(endpoint()) + '/api'}>Read request details ↗</a>
  </section>`
}

function endpoints(tool) {
  const extra = tool.slug === 'mai-image-2.7' ? 'flash' : tool.slug === 'minimax-h3-image' ? 'highspeed' : ''
  const entries = [tool.endpoint, tool.reference]
  if (extra) entries.push(...entries.map((id) => id.replace(/\/([^/]+)$/, '/' + extra + '/$1')))
  return html`<section class="fg-endpoints">
    <span>Model operations</span>
    <h2>Choose your ${tool.name} endpoint</h2>
    <p>
      Start in Playground to inspect the input fields, supported sizes and output options before sending a
      request. Use the edit operation to supply a reference.
    </p>
    <div class="fg-grid">
      ${entries.map(
        (id, i) =>
          html`<a href=${detail(id)}>
            <img
              loading="lazy"
              src=${picture(['after-hours', 'product-shot', 'cover', 'interior'][i])}
              alt=""
            />
            <code>${id}</code>
            <strong>${i % 2 ? 'Edit a reference' : 'Create from text'}${i > 1 ? ' · ' + extra : ''}</strong>
            <p>
              ${i % 2 ? 'Add the source image and describe the change.' : 'Describe the subject, composition, surface and lighting.'}
            </p>
            <b>Try these inputs ↗</b>
          </a>`,
      )}
    </div>
  </section>`
}

function compareModels() {
  return html`<section class="fg-compare">
    <span>Compare</span>
    <h2>Find a model for your image</h2>
    <p>
      Start a draft from the catalog, check the inputs each model supports, or try the same prompt across
      engines in <a href="#sandbox">Sandbox</a>. Prices and limits may change. Review the live estimate before
      sending a request.
    </p>
    <div tabindex="0" class="fg-table">
      <table>
        <thead>
          <tr>
            <th>Image model</th>
            <th>Provider path</th>
            <th>Input</th>
            <th>Review</th>
          </tr>
        </thead>
        <tbody>
          ${models.slice(0, 11).map(
            ({ id, title }) =>
              html`<tr>
                <th scope="row"><a href=${detail(id)}>${title}</a></th>
                <td>${id}</td>
                <td>Text prompt</td>
                <td><a href=${detail(id) + '/api'}>Fields and price ↗</a></td>
              </tr>`,
          )}
        </tbody>
      </table>
    </div>
  </section>`
}

function examples(tool, usePrompt) {
  const count = tool.slug === 'ai-image-generator' ? 10 : tool.slug === 'minimax-h3-image' ? 6 : 8
  return html`<section class="fg-ideas">
    <span>Prompt library</span>
    <h2>Ideas to try with ${tool.name}</h2>
    <p>
      Use these illustrated briefs as a starting point. Send the text to the editor and choose your model, or
      copy a prompt for another tool. Illustrations belong to OpenFal.
    </p>
    <div class="fg-grid">
      ${cards.slice(0, count).map(
        ([id, title, text], i) =>
          html`<article>
            <img src=${picture(id)} loading="lazy" alt=${title} />
            <small>${topics[i]}</small>
            <h3>${title}</h3>
            <p>${text}</p>
            <div>
              <button @click=${() => usePrompt(text)}>Try this idea ↑</button>
              <button @click=${(e) => copyText(e.currentTarget, text)}>Copy prompt</button>
            </div>
          </article>`,
      )}
    </div>
  </section>`
}

function capabilities(tool, usePrompt) {
  return html`<section class="ft-examples">
    <h2>Four ways to create with ${tool.name}</h2>
    <p>
      Choose an illustrated prompt to try in the editor. For a reference edit, attach your own photo and check
      the edit settings before you generate. The local and provider options can produce different results.
    </p>
    ${features.map(
      ([id, title, body, text], i) =>
        html`<article class="ft-example">
          <img class="ft-compare" loading="lazy" src=${picture(id)} alt=${title} />
          <div class="ft-example-copy">
            <span>${['Scene direction', 'Reference edit', 'Art direction', 'Typography'][i]}</span>
            <h3>${title}</h3>
            <p>${body}</p>
            <p>${text}</p>
            <button @click=${() => usePrompt(text)}>Use the prompt ↑</button>
          </div>
        </article>`,
    )}
  </section>`
}

export function brief(tool) {
  function save(e) {
    e.preventDefault()
    const text = [
      'OpenFal · ' + tool.title,
      ...Array.from(new FormData(e.currentTarget), ([key, value]) =>
        value.trim() ? key + ' · ' + value.trim() : '',
      ).filter(Boolean),
    ].join('\n')
    download(new Blob([text], { type: 'text/plain' }), tool.video ? 'video-project.txt' : 'image-project.txt')
  }
  return html`<section class="fg-brief">
    <div>
      <h2>Plan ${tool.video ? 'a video' : 'an image'} project with your team</h2>
      <p>
        Download a short brief to share with your team or a provider. This form saves a text file on your
        computer. It never sends your contact details.
      </p>
      <a href="https://github.com/imagine-art/OpenFal/issues" target="_blank" rel="noopener noreferrer"
        >OpenFal support ↗</a
      >
    </div>
    <form @submit=${save}>
      <h3>Project brief</h3>
      <div>
        <input name="First name" aria-label="First name" placeholder="First name" autocomplete="given-name" />
        <input name="Last name" aria-label="Last name" placeholder="Last name" autocomplete="family-name" />
      </div>
      <input name="Email" type="email" aria-label="Email" placeholder="Contact email" autocomplete="email" />
      <input
        name="Organization"
        aria-label="Organization"
        placeholder="Organization"
        autocomplete="organization"
      />
      <input name="Phone" type="tel" aria-label="Phone" placeholder="Telephone" autocomplete="tel" />
      <input
        name="Country"
        aria-label="Country"
        placeholder="Country or region"
        autocomplete="country-name"
      />
      <select name="Team" aria-label="Team size">
        <option value="">Team size</option>
        ${['Solo', '2–10', '11–50', '51–200', '201+'].map((entry) => html`<option>${entry}</option>`)}
      </select>
      <textarea
        name="Project"
        aria-label="Project description"
        required
        placeholder="Describe your project and target outputs"
      ></textarea>
      <button type="submit">Download brief</button>
    </form>
  </section>`
}

export function imageGuide(tool, tools, usePrompt) {
  const main = tool.slug === 'ai-image-generator'
  const mini = tool.slug === 'minimax-h3-image'
  const tasks = main ? imageTasks : imageTasks.slice(0, tool.slug === 'mai-image-2.7' ? 11 : 13)
  return html`${main ? nothing : launchFilm(tool)}
    <div class="ft-directory ft-photo-guide fg-guide">
      ${
        main
          ? html`${capabilities(tool, usePrompt)}
              <section class="ft-steps">
                <span>Getting started</span>
                <h2>From a first idea to a finished image</h2>
                <div>
                  ${steps.map(
                    ([title, body], i) =>
                      html`<article>
                        <span>Step ${i + 1}</span>
                        <h3>${title}</h3>
                        <p>${body}</p>
                      </article>`,
                  )}
                </div>
              </section>`
          : html`${modelIdeas(tool, usePrompt)}
            ${mini ? html`${imageSpecifications(tool)}${endpoints(tool)}` : promptTips(tool)} `
      }
      ${examples(tool, usePrompt)}
      ${
        main
          ? html`${compareModels()}
              <section class="ft-tips">
                <span>Use cases</span>
                <h2>Make images for your next project</h2>
                <p>
                  Build a consistent visual direction for a series, use a single picture as a starting frame
                  in the <a href="#tools/ai-video-generator">video tool</a>, or take a small draft into the
                  <a href="#tools/image-upscaler">upscaler</a>.
                </p>
                <div>
                  ${useCases.map(
                    ([title, body], i) =>
                      html`<article>
                        <span>0${i + 1}</span>
                        <h3>${title}</h3>
                        <p>${body}</p>
                      </article>`,
                  )}
                </div>
              </section>`
          : nothing
      }
      ${mini ? promptTips(tool) : nothing} ${exampleCode(tool)} ${mini ? nothing : endpoints(tool)}
      ${quickStarts(main ? 'Image projects' : 'A quick guide to ' + tool.name, tasks, usePrompt)}
      <section class="fg-other">
        <h2>Try another model</h2>
        <div>
          ${[
            ...generators
              .filter((g) => !g.video && g !== tool)
              .map((g) => ({ url: '#tools/' + g.slug, title: g.name })),
            ...models.slice(0, 13).map((m) => ({ url: detail(m.id), title: m.title })),
          ].map(({ url, title }) => html`<a href=${url}>${title}</a>`)}
        </div>
      </section>
      ${main ? relatedTools(tool.slug, tools) : nothing} ${brief(tool)}
    </div>`
}
