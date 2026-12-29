import { html, nothing } from 'lit-html'
import { falCatalog } from '../models/fal.js'
import { publicArtwork } from '../models/api-examples.js'
import { exampleCode, brief, quickStarts } from './generator-guide.js'
import { relatedTools } from './photo-page.js'
import { generators } from './generator-catalog.js'
import { examplePicture } from './example-picture.js'

const models = falCatalog().initial.filter(
  ({ category }) => category === 'text-to-video' || category === 'image-to-video',
)
const detail = (id) => '#detail/' + encodeURIComponent(id)
const image = (id) => './studio-art/' + id + '.avif'

export const scenes = [
  [
    'after-hours',
    'Knitted drive',
    'Track a knitted orange convertible across a teal studio. Keep the camera level with the wheels as the loose thread unrolls from its ball of wool.',
  ],
  [
    'poster',
    'Strike a match',
    'A giant matchbox stands open. Pan up slowly from the box as the red tulips sway and one of them catches fire.',
  ],
  [
    'soundscape',
    'Loud and pink',
    'Hold the camera close to a big loudspeaker. Pink powder jumps with each beat and forms a star-shaped wave in the air.',
  ],
  [
    'product-spin',
    'A new angle',
    'Make a slow half-circle around a spinning top of green onyx and brass. Keep the light still and let the reflection move across the mirror below.',
  ],
  [
    'video-clean',
    'Crown splash',
    'Watch one drop fall into bright blue ink in a locked shot. The ink rises into a crown, holds for a moment and sinks back in slow motion.',
  ],
  [
    'miniature',
    'Sugar city',
    'Follow a single ant across the main square of a city built from sugar cubes. Let the glass stand appear as the camera pulls back.',
  ],
]

const prompts = [
  [
    'Choose one action',
    'Describe what visibly changes from the first frame to the last. Start with one subject and a simple action.',
  ],
  [
    'Move the camera',
    'Pick one movement, such as tracking alongside a moving car. Say how the shot starts and where the camera stops.',
  ],
  [
    'Set the sound',
    'Describe background sound separately from dialogue. For a silent result, add a separate voice track with the caption editor.',
  ],
]

const videoTasks = [
  [
    'Direct a short camera move',
    'Start with a subject and one action. Use the example to describe the camera movement. If the model needs a picture, attach a matching first frame.',
    'Follow a cyclist along the river from the side. Keep the rider centered as a stone bridge passes in the background.',
  ],
  [
    'Make a clip in this browser',
    'Open the caption editor and choose Try two captions. Add one photo per scene, set the time for each line and choose Create clip. Download the finished video.',
  ],
  [
    'Animate a photo on this computer',
    'Choose Check this computer in the Wan panel. If pictures are supported, attach a PNG, JPEG or WebP up to 4 MiB. Describe what should move and keep the rest still.',
    'Keep the camera still. Let the leaves sway gently in the breeze and the shadows shift across the path.',
  ],
  [
    'Add your own narration',
    'Download the silent clip from Wan. In the caption editor, choose Replace a video’s soundtrack. Add the video and a WAV recording, each up to one minute, and create a new clip.',
  ],
  [
    'Keep a clip and its source files',
    'Download the result beside the player. In the caption editor, give the project a name and choose Save project. To continue here later, select the saved name and choose Open project.',
  ],
  [
    'Review the cost of a take',
    html`Check the model, size and duration before confirming a paid request. Review <a href="#spending">spending controls</a> before ordering more takes.`,
  ],
  [
    'Move your draft into Colab',
    'Write the shot description and use the Colab link beside the model settings. Review the notebook before starting a Google session. Check availability and any charges first.',
  ],
  [
    'Check a job after stopping updates',
    html`Open <a href="#jobs">Queue</a> and find the request number. Stop tracking leaves the provider job running. To ask the provider to stop it, choose Cancel request and check the final status.`,
  ],
  [
    'Export a vertical clip',
    'In the caption editor, choose 9:16 for the frame shape. Preview each scene to check the crop, then create and download the clip.',
  ],
  [
    'Hold the subject in view',
    'Choose a picture with clear space around the subject. Describe how close the camera should get, then check the edges of the final frame.',
    'Move slowly toward the vase. Keep the top of every flower and the base of the vase in view throughout the shot.',
  ],
  [
    'Protect a private reference',
    'Remove sensitive details before attaching a picture. Check where the job will run. A provider receives your inputs, and a local app may keep a copy on your computer.',
  ],
  [
    'Compare two video models',
    html`Open <a href="#sandbox">Sandbox</a> and give both models the same shot description. Check picture support and cost for each, then compare motion and framing.`,
  ],
  [
    'Check a clip before sharing',
    'Play the downloaded video with sound. Check the model terms and confirm you have permission to use the pictures, voices and recordings in the clip.',
  ],
]

export function videoOptions() {
  return html`<div class="fg-local">
    <div class="ft-wan"></div>
    <div class="ft-clip"></div>
    <div class="ft-local-video"></div>
  </div>`
}

function intro(tool) {
  return html`<section class="fg-run">
    <span>Getting started</span>
    <h2>Make a clip with ${tool.name}</h2>
    <p>
      Use the prompt above for the named provider or try it on your own computer with a different model. For a
      captioned sequence, add one line per scene and choose your pictures below.
      <a href="#setup">Set up your computer ↗</a>
    </p>
    ${videoOptions()}
    ${
      tool.slug.startsWith('seedance')
        ? html`<div class="fv-run-links">
            <a href=${detail(tool.endpoint)}>Review a text request ↗</a>
            <a href=${detail(tool.reference)}>Start from a picture ↗</a>
            <a href="#workflows/clip">Caption workflow ↗</a>
          </div>`
        : nothing
    }
  </section>`
}

export async function prepareClip(e, [id, title], usePrompt) {
  const button = e.currentTarget
  const root = button.closest('#free-tools')
  const panel = root.querySelector('.ft-clip details')
  const form = panel.querySelector('form')
  const notice = button.closest('article').querySelector('small')
  if (form.querySelector('fieldset').disabled) {
    notice.textContent = 'Wait for your current export to finish.'
    return
  }
  button.disabled = true
  try {
    const file = new File([await examplePicture(image(id))], id + '.jpg', { type: 'image/jpeg' })
    if (!root.contains(button) || form.querySelector('fieldset').disabled) return
    const data = new DataTransfer()
    data.items.add(file)
    if (form.elements.photos.files.length && !confirm('Replace the selected scene photos with this example?'))
      return
    if (panel.prepareExample(() => usePrompt(title), data.files) === false) return
    panel.open = true
    panel.scrollIntoView({ block: 'center' })
    panel.querySelector('summary').focus({ preventScroll: true })
  } catch {
    notice.textContent = 'Choose a picture in the caption editor to prepare this clip.'
  } finally {
    button.disabled = false
  }
}

function exampleGrid(tool, usePrompt) {
  const general = !!tool.models
  return html`<section class="fg-ideas fg-scenes">
    <span>Storyboards</span>
    <h2>Try a motion prompt in ${tool.name}</h2>
    <p>
      These illustrations show a starting composition. Use the prompt to describe the movement, or load the
      picture and title into the browser editor to prepare a captioned clip.
    </p>
    <div class="fg-grid">
      ${scenes.slice(0, general ? 4 : 6).map((scene) => {
        const [id, title, prompt] = scene
        return html`<article>
          <img loading="lazy" src=${image(id)} alt=${title} />
          <h3>${title}</h3>
          <p>${prompt}</p>
          <div>
            <button @click=${() => usePrompt(prompt)}>Use prompt ↑</button>
            <button @click=${(e) => prepareClip(e, scene, usePrompt)}>Prepare clip</button>
          </div>
          <small aria-live="polite"></small>
        </article>`
      })}
    </div>
  </section>`
}

function operations(tool) {
  if (tool.models) return tool.models.map((id, i) => [id, tool.labels[i]])
  if (tool.needsImage) return [[tool.reference, 'Animate an image']]
  const pairs = [
    [tool.endpoint, 'Start from text'],
    [tool.reference, 'Animate an image'],
  ]
  if (tool.slug === 'flux-video')
    pairs.push([tool.endpoint.replace('text-to-video', 'keyframes-to-video'), 'Use keyframes'])
  return pairs
}

function endpoints(tool) {
  return html`<section class="fg-endpoints">
    <span>Models and inputs</span>
    <h2>Choose the starting point for your video</h2>
    <p>
      Review the accepted inputs and pricing for the operation you need. Open Playground to inspect the
      available frame sizes, duration and optional controls.
    </p>
    <div class="fg-grid">
      ${operations(tool).map(
        ([id, title], i) =>
          html`<a href=${detail(id)}>
            <img loading="lazy" src=${image(scenes[i % scenes.length][0])} alt="" />
            <code>${id}</code><strong>${title}</strong>
            <p>
              ${/image-to-video|reference-to-video|keyframes-to-video/.test(id) ? 'Add a supporting image and describe the motion.' : 'Write the scene and camera direction as a prompt.'}
            </p>
            <b>Review model ↗</b>
          </a>`,
      )}
    </div>
  </section>`
}

function techniques(tool, usePrompt) {
  return html`<section class="ft-examples fg-techniques fg-shot-list">
    <h2>Direct the shot in ${tool.name}</h2>
    <p>
      Choose a type of movement and adjust the details in your prompt. Each illustration is a storyboard
      frame.
    </p>
    ${scenes.slice(0, tool.slug === 'minimax-h3-max' ? 6 : 3).map(
      ([id, title, text], i) =>
        html`<article class="ft-example">
          <img class="ft-compare" loading="lazy" src=${image(id)} alt=${title} />
          <div class="ft-example-copy">
            <span
              >${['Moving camera', 'Lighting', 'Point of view', 'Product shot', 'Time lapse', 'Focus'][i]}</span
            >
            <h3>${title}</h3>
            <p>${text}</p>
            <button @click=${() => usePrompt(text)}>Use this shot ↑</button>
          </div>
        </article>`,
    )}
  </section>`
}

function tips(label, title, items) {
  return html`<section class="ft-steps fg-film-steps">
    <span>${label}</span>
    <h2>${title}</h2>
    <div>
      ${items.map(
        ([heading, body], i) =>
          html`<article>
            <span>0${i + 1}</span>
            <h3>${heading}</h3>
            <p>${body}</p>
          </article>`,
      )}
    </div>
    <a href="#workflows">Link steps together ↗</a>
  </section>`
}

function budget(tool, monthly = false) {
  const calculate = (e) => {
    const form = e.currentTarget
    const price = form.elements.price.valueAsNumber
    const quantity = form.elements.count.valueAsNumber
    form.querySelector('output').textContent = form.checkValidity()
      ? new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 4,
        }).format(price * quantity)
      : 'Enter the current quote and number of clips.'
  }
  return html`<section class="fg-rate">
    <span>${monthly ? 'Monthly budget' : 'Cost planning'}</span>
    <h2>Plan your ${tool.name} usage</h2>
    <p>
      Use the quoted cost for one clip with your chosen length and resolution. Enter how many takes you expect
      to run. This calculator uses the values you enter and cannot check provider credits, taxes or
      subscriptions.
    </p>
    <form @input=${calculate} @submit=${(e) => e.preventDefault()}>
      <label
        >Quote for one clip in USD<input
          type="number"
          name="price"
          min="0"
          max="100000"
          step="any"
          required
          placeholder="0.00"
      /></label>
      <label
        >${monthly ? 'Clips per month' : 'Number of takes'}<input
          type="number"
          name="count"
          required
          min="1"
          max="100000"
          step="1"
          value="1"
      /></label>
      <output aria-live="polite">Enter your quote</output>
    </form>
    <a href="#spending">Review spending controls ↗</a>
    ${
      monthly
        ? html` <details>
              <summary>Check the quote for one clip</summary>
              <p>
                Use Estimate cost for the selected duration and output size. Enter that quote above.
                Get another estimate if you change the settings.
              </p>
            </details>
            <details>
              <summary>Include extra takes in your total</summary>
              <p>
                Include every take you expect to request. A provider may bill a completed job even when you
                stop tracking it in this tab.
              </p>
            </details>
            <details>
              <summary>Preview the sequence on this computer</summary>
              <p>
                Open the caption editor, write one line per scene and choose Create clip. Check the timing
                in the preview before sending a paid request.
              </p>
            </details>`
        : nothing
    }
  </section>`
}

function evaluateVideos(tool) {
  function compare(event) {
    const form = event.currentTarget
    const result = form.querySelector('output')
    const values = Array.from(form.querySelectorAll('input'), (el) => el.valueAsNumber)
    if (values.some((v) => !(v > 0) || !Number.isFinite(v))) {
      result.textContent = 'Enter both times to compare.'
      return
    }
    const [a, b] = values
    result.textContent =
      a === b
        ? 'Equal elapsed time.'
        : (a < b ? 'First' : 'Second') +
          ' run took ' +
          Math.abs(a - b).toFixed(2) +
          ' fewer seconds (' +
          ((100 * Math.abs(a - b)) / Math.max(a, b)).toFixed(1) +
          '% less time).'
  }
  return html`<section class="fg-evaluate">
    <span>Compare results</span>
    <h2>Assess two runs with the same brief</h2>
    <p>
      Choose the same length and shape for both runs in <a href="#sandbox">Sandbox</a>. Add each downloaded
      video here to inspect framing, motion and playback duration. The files stay in this tab.
    </p>
    <div class="fv-pair">
      ${['First', 'Second'].map(
        (name, i) =>
          html`<article>
            <h3>${name} take</h3>
            <input
              type="file"
              accept="video/mp4,video/webm"
              aria-label=${name + ' take'}
              @change=${(e) => {
                const card = e.currentTarget.closest('article')
                const file = e.currentTarget.files[0]
                const player = card.querySelector('video')
                const output = card.querySelector('output')
                player.pause()
                if (player.src.startsWith('blob:')) URL.revokeObjectURL(player.src)
                player.removeAttribute('src')
                player.hidden = true
                output.textContent = ''
                if (!file) return
                if (!['video/mp4', 'video/webm'].includes(file.type)) {
                  output.textContent = 'Choose an MP4 or WebM.'
                  return
                }
                player.src = URL.createObjectURL(file)
                player.hidden = false
              }}
            />
            <video
              controls
              playsinline
              hidden
              preload="metadata"
              @loadedmetadata=${(e) => {
                const video = e.currentTarget
                video.nextElementSibling.textContent =
                  video.videoWidth +
                  ' × ' +
                  video.videoHeight +
                  ' · ' +
                  video.duration.toFixed(2) +
                  ' seconds'
              }}
              @error=${(e) => {
                const video = e.currentTarget
                if (video.hasAttribute('src'))
                  video.nextElementSibling.textContent = 'Choose a playable MP4 or WebM.'
              }}
            ></video>
            <output aria-live="polite"></output>
          </article>`,
      )}
    </div>
    <form class="fv-elapsed" @input=${compare} @submit=${(e) => e.preventDefault()}>
      <h3>Compare recorded times</h3>
      <p>
        Time both runs from submission until the result is ready. Use matching settings and report queue time
        consistently.
      </p>
      <label>First run in seconds<input type="number" name="first" min="0.01" step="any" /></label>
      <label>Second run in seconds<input type="number" name="second" min="0.01" step="any" /></label>
      <output aria-live="polite">Enter both times to compare.</output>
    </form>
    ${tipsContent()}
  </section>`
}
function tipsContent() {
  return html`<div class="fg-table" tabindex="0">
    <table>
      <thead>
        <tr>
          <th>Check</th>
          <th>Watch for</th>
        </tr>
      </thead>
      <tbody>
        ${[
          ['Timing', 'Is the main action visible within the requested duration?'],
          ['Framing', 'Does the subject stay inside the target crop?'],
          ['Continuity', 'Do repeated objects, shapes and colors remain stable?'],
          ['Camera', 'Is the camera path smooth and consistent?'],
          ['Movement', 'Do moving objects start and stop naturally?'],
          ['Lighting', 'Do reflections and shadows follow the action?'],
          ['Audio', 'Is any dialogue clear and in sync with the picture?'],
          ['Export', 'Can you open the download in your target player?'],
        ].map(
          ([label, text]) =>
            html`<tr>
              <th scope="row">${label}</th>
              <td>${text}</td>
            </tr>`,
        )}
      </tbody>
    </table>
  </div>`
}

function compareModels(expand = false) {
  return html`<section class="fg-compare">
    <span>Compare models</span>
    <h2>Pick a starting point</h2>
    <p>
      Each named model uses a paired provider. Inspect its current fields and confirm the price before
      submitting. For processing on your computer, choose the Wan panel below.
    </p>
    <div class="fg-table" tabindex="0">
      <table>
        <thead>
          <tr>
            <th>Model</th>
            <th>Target</th>
            <th>Frame</th>
            <th>Required input</th>
          </tr>
        </thead>
        <tbody>
          ${generators
            .filter((g) => g.video)
            .map(
              (t) =>
                html`<tr>
                  <th scope="row"><a href=${'#tools/' + t.slug}>${t.name}</a></th>
                  <td>${t.seconds}s</td>
                  <td>${t.resolution}</td>
                  <td>${t.needsImage ? 'Picture and prompt' : 'Prompt'}</td>
                </tr>`,
            )}
        </tbody>
      </table>
    </div>
    ${
      expand
        ? html`<div class="fv-compare-notes">
            <article>
              <h3>Check the input</h3>
              <p>
                Make the first comparison from text. For an image-led test, use the same file on both models
                and verify the frame shape.
              </p>
            </article>
            <article>
              <h3>Review the cost</h3>
              <p>
                Request a quote for each operation before committing to a series of takes. Compare the actual
                downloads below.
              </p>
            </article>
          </div>`
        : nothing
    }
  </section>`
}

function api(tool) {
  const first = { prompt: scenes[0][2] }
  const fromImage = { prompt: scenes[2][2], image_url: publicArtwork(scenes[2][0]) }
  const ops = tool.models
    ? tool.models.slice(0, 2).map((id, i) => [tool.labels[i], id, id.endsWith('/image-to-video') ? fromImage : first])
    : tool.needsImage
      ? [['From a picture', tool.reference, fromImage]]
      : [
          ['From text', tool.endpoint, first],
          ['From a picture', tool.reference, fromImage],
        ]
  return exampleCode({ ...tool, endpoint: ops[0][1] }, ops)
}

export function videoAnswers(tool, count, usePrompt) {
  return quickStarts('Video projects with ' + tool.name, videoTasks.slice(0, count), usePrompt)
}
function moreModels() {
  return html`<section class="fg-other">
    <h2>Other ways to make a clip</h2>
    <div>
      ${models.slice(0, 16).map(({ id, title }) => html`<a href=${detail(id)}>${title.replace(/ (Text|Image|Reference) to Video$/i, '')}</a>`)}
    </div>
  </section>`
}
export function bottomHelp() {
  return html`<section class="fv-end">
    <h2>Connect your video steps</h2>
    <a href="#workflows">Open Workflows ↗</a>
  </section>`
}

const workflow = [
  [
    'Source',
    'Prepare a description and any reference images. Use only pictures and voices you have permission to share.',
  ],
  [
    'Render',
    'Choose a connected service or a local renderer. Compare the settings for length, frame shape and sound.',
  ],
  [
    'Export',
    'Play the result and download a copy. To add a voice track locally, open the browser caption editor and choose soundtrack replacement.',
  ],
]

export function videoGuide(tool, tools, usePrompt) {
  const flux = tool.slug === 'flux-video',
    mini = tool.slug === 'minimax-h3-max',
    seed = tool.slug.startsWith('seedance')
  const general = !!tool.models
  const count = general ? (tool.slug === 'text-to-video' ? 8 : 7) : flux ? 9 : mini ? 13 : seed ? 8 : 10
  return html`<div class="ft-directory ft-photo-guide fg-guide fv-guide">
    ${
      general
        ? html`${endpoints(tool)}${exampleGrid(tool, usePrompt)}${compareModels()}${intro(tool)}
          ${tool.slug === 'text-to-video' ? tips('Prompting', 'Describe movement and sound', prompts) : nothing}
          ${tips('Use cases', 'Take a first draft further', [
            ['Storyboard', 'Prepare each shot in order before joining clips.'],
            ['Presentation', 'Animate a clear explanation of a product or a process.'],
            ['Event', 'Plan a short invitation with clean framing and space for a title.'],
            ['Product', 'Show a detail from several angles using the same reference.'],
            ['Short film', 'Use a consistent direction of travel between two shots.'],
            ['Narration', 'Add your WAV recording to a clip in this browser.'],
          ])}`
        : html`${intro(tool)}
          ${mini ? html`${compareModels(true)}${evaluateVideos(tool)}${budget(tool)}${tips('Production', 'Prepare a sequence for rendering', workflow)}` : nothing}
          ${techniques(tool, usePrompt)}${endpoints(tool)}
          ${flux ? html`${budget(tool)}${tips('Prompting', 'Give your shot a direction', prompts)}` : nothing}
          ${exampleGrid(tool, usePrompt)}
          ${flux ? html`${evaluateVideos(tool)}${tips('Production', 'From a picture to a finished clip', workflow)}${videoAnswers(tool, count, usePrompt)}` : nothing}`
    }
    ${api(tool)} ${seed ? budget(tool, true) : nothing} ${flux ? nothing : videoAnswers(tool, count, usePrompt)}
    ${moreModels()} ${general ? relatedTools(tool.slug, tools) : nothing} ${flux ? bottomHelp() : brief(tool)}
  </div>`
}
