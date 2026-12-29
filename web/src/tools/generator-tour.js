import { html } from 'lit-html'
import { createElement, Maximize2, VolumeX, Volume2 } from 'lucide'
import storyURL from '../../../docs/real-runs/story.mp4?url'
import './generator-tour.css'

const detail = (endpoint) => '#detail/' + encodeURIComponent(endpoint)
const icon = (shape) => createElement(shape, { width: 16, height: 16, 'aria-hidden': 'true' })

// One locally produced project, kept separate from the output of any selected service.
export function storyPreview() {
  function syncVolume(event) {
    const video = event.currentTarget
    const button = video.closest('.fg-film').querySelector('[data-volume]')
    button.setAttribute('aria-label', video.muted ? 'Unmute example' : 'Mute example')
    button.replaceChildren(icon(video.muted ? VolumeX : Volume2))
  }
  async function fullscreen(event) {
    const parent = event.currentTarget.closest('.fg-film')
    const video = parent.querySelector('video')
    try {
      if (video.requestFullscreen) await video.requestFullscreen()
      else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
      else throw Error()
    } catch {
      parent.querySelector('small').textContent = 'Fullscreen is unavailable. Use the player controls below.'
    }
  }
  return html`<figure class="fg-film">
    <video
      poster="./studio-art/ember-tide.jpg"
      src=${storyURL}
      playsinline
      controls
      muted
      .muted=${true}
      preload="metadata"
      aria-label="OpenFal example. A small red boat on a blue lake."
      @volumechange=${syncVolume}
    ></video>
    <figcaption>
      <small>OpenFal story · Mini Pixel Art and Kokoro</small>
      <button type="button" aria-label="Fullscreen example" @click=${fullscreen}>${icon(Maximize2)}</button>
      <button
        type="button"
        data-volume
        aria-label="Unmute example"
        @click=${(e) => {
          const video = e.currentTarget.closest('.fg-film').querySelector('video')
          video.muted = !video.muted
        }}
      >
        ${icon(VolumeX)}
      </button>
    </figcaption>
  </figure>`
}

export function launchFilm(tool) {
  return html`<div class="fg-tour">
    ${storyPreview()}
    <div class="fg-launch">
      <a href=${detail(tool.endpoint)}>Open model settings</a>
      <a href=${detail(tool.reference)}>Edit an image</a>
      <a href=${detail(tool.endpoint) + '/api'}>API guide</a>
    </div>
  </div>`
}

const ideas = [
  [
    'relight',
    'Light direction',
    'Shape a portrait with two colors',
    'Give the light a source, such as a bright window or a softbox. Describe where the highlights should land, then add a second color for the shadows.',
    'A clay portrait with round glasses and a knitted cap. Warm light brushes the face from the left. A blue rim of light separates the figure from the wall.',
  ],
  [
    'product-shot',
    'Reference edit',
    'Keep the product and change its surroundings',
    'Begin with a reference you can share. Identify the object to preserve, describe the new surface or setting and check the result against the source.',
    'Keep the bottle and its label fixed. Put it on a sandstone cylinder against a dark teal wall, with a single shadow angled to the right.',
  ],
  [
    'seamless',
    'Composition',
    'Turn a landscape into a cover',
    'Decide on a frame and a focal point before writing the rest of the scene. Leave clear space for the title if the picture will become a cover.',
    'A striped lighthouse rises from a tiny rocky island at sea. Keep the top left open for lettering and angle a pale beam toward the horizon.',
  ],
  [
    'night-crossing',
    'Material study',
    'Describe the surface and its reflection',
    'Choose a material, then describe how it catches the light. Check that the reflected shapes line up with the main subject, especially in night scenes.',
    'A traveler walks down a wet street under neon signs. Red and violet reflections stretch along the pavement. Use a low, wide view from behind.',
  ],
  [
    'figurine',
    'Character sheet',
    'Carry a subject across a series',
    'Repeat the distinguishing details as you change the camera angle. Save a strong first version and use it as an edit reference to guide the next view.',
    'Keep the orange robot’s square head and flat black feet. Show it from the right against pale ceramic steps in a miniature studio.',
  ],
  [
    'billboard',
    'Lettering',
    'Leave room for a short headline',
    'Separate text from instructions with quotation marks. Indicate its position and size and check the spelling after generation. Set critical text separately when preparing artwork for print.',
    'Put the word “NORTH” on a single glowing sign to the right of a dark alley. Keep the lettering white against a violet background.',
  ],
]

const prompts = [
  ['Name the subject', 'Start with the object, person or setting that needs to be immediately recognizable.'],
  ['Preserve key details', 'For a reference edit, specify which parts to retain and which to replace.'],
  [
    'Set the camera',
    'Choose a close-up, a wide scene or a view from above and leave room around the subject.',
  ],
  [
    'Describe a surface',
    'Use material words such as clear glass, rough paper or brushed steel to guide the texture.',
  ],
  [
    'Choose the light',
    'Name its direction and softness. Mention a reflection or a shadow if the composition needs it.',
  ],
  [
    'Review one change',
    'Keep your last good result and vary one instruction before committing to a new direction.',
  ],
]

export function modelIdeas(tool, usePrompt) {
  const mini = tool.slug === 'minimax-h3-image'
  const items = mini ? ideas.slice(0, 3) : ideas
  return html`<section class="ft-examples fg-techniques">
    <h2>${mini ? 'Create images with MiniMax H3 Image' : tool.name + ' techniques'}</h2>
    ${items.map(
      ([image, tag, title, body, prompt]) =>
        html`<article class="ft-example">
          <img class="ft-compare" src=${'./studio-art/' + image + '.jpg'} loading="lazy" alt=${title} />
          <div class="ft-example-copy">
            <span>${tag}</span>
            <h3>${title}</h3>
            <p>${body}</p>
            <button @click=${() => usePrompt(prompt)}>Use the prompt ↑</button>
          </div>
        </article>`,
    )}
  </section>`
}

export function promptTips(tool) {
  return html`<section class="ft-tips fg-advice">
    <span>Prompt guide</span>
    <h2>Write a prompt for ${tool.name}</h2>
    <p>
      Use only the details that matter to your picture. Try a change in one of these areas if your first
      version misses the mark.
    </p>
    <div>
      ${prompts.map(
        ([title, copy], i) =>
          html`<article>
            <span>0${i + 1}</span>
            <h3>${title}</h3>
            <p>${copy}</p>
          </article>`,
      )}
    </div>
  </section>`
}

export function imageSpecifications(tool) {
  const specs = [
    ['Starting point', 'Text or a single reference photo in this editor'],
    ['Prompt length', 'Up to 2,000 characters in this editor'],
    ['Reference formats', 'PNG, JPEG and WebP'],
    ['Reference size', 'Up to 8 MiB and 24 megapixels'],
    ['Composition', 'Square, wide and tall'],
    ['Resolution', 'The quick form requests 2K where supported'],
    ['Output', 'One image, with PNG requested where available'],
    ['Alternative mode', 'Highspeed through the model catalog'],
    ['Data transfer', 'Provider requests need confirmation'],
    ['Price', 'Choose Estimate cost before submitting'],
    ['Save', 'Download or save to Assets'],
  ]
  return html`<section class="fg-specs">
    <span>Editor specifications</span>
    <h2>${tool.name} settings in OpenFal</h2>
    <p>
      Check the model information for the full set of provider limits. The quick form shows a smaller set of
      choices. Open <a href=${detail(tool.endpoint)}>text generation</a> or
      <a href=${detail(tool.reference)}>image editing</a> to adjust the request.
    </p>
    <div class="fg-table" tabindex="0">
      <table>
        <tbody>
          ${specs.map(
            ([key, value]) =>
              html`<tr>
                <th scope="row">${key}</th>
                <td>${value}</td>
              </tr>`,
          )}
        </tbody>
      </table>
    </div>
  </section>`
}
