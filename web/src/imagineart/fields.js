import { html, nothing, render } from 'lit-html'
import { handOff } from '../media/bridge.js'
import { editHistory } from '../media/history.js'
import { projectShelf } from '../media/projects.js'
import { fileSource, referenceField } from './references.js'

const titles = {
  prompt: 'Prompt', duration: 'Length in seconds', aspect_ratio: 'Aspect ratio', generate_audio: 'Generate sound',
  draft_id: 'Finished draft ID', image_url: 'Image', image_urls: 'Images to edit', end_image_url: 'Last frame',
  video_url: 'Source video', audio_url: 'Speech recording', reference_image_urls: 'Reference images',
  reference_video_urls: 'Reference videos', reference_audio_urls: 'Reference audio',
}
const title = name => titles[name] || name.charAt(0).toUpperCase() + name.slice(1).replaceAll('_', ' ')
const isMedia = field => ['url_list', 'url'].includes(field.kind)
const withPhotos = field => ['image_urls', 'reference_image_urls'].includes(field.name)

// Adapt only primitive constraints, never arbitrary schema extensions from the network.
export function schemaFor(fields, factors) {
  const schema = {
    type: 'object', title: 'Settings', options: { titleHidden: true },
    properties: {}, required: [], additionalProperties: false,
  }
  for (const field of fields) {
    const { name, kind, values, required, min, max, min_length, max_length } = field
    if (!/^[a-z][a-z0-9_]*$/i.test(name) || name in Object.prototype)
      throw Error('This model has an unsupported field name. Choose another model.')
    if (isMedia(field)) continue
    const spec = { title: title(name) }
    const base = factors?.[name]?.default
    if (required || base != null) schema.required.push(name)
    if (kind === 'enum' && values?.length && values.every(v => typeof v === 'string')) {
      spec.type = 'string'
      spec.enum = values
      if (values.includes(String(base))) spec.default = String(base)
    } else if (kind === 'bool') {
      spec.type = 'boolean'
      spec.format = 'checkbox'
      spec.default = base === true
    } else if (kind === 'int') {
      spec.type = 'integer'
      spec.format = 'number'
      if (min != null) spec.minimum = min
      if (max != null) spec.maximum = max
      if (base != null || min != null) spec.default = Number(base ?? min)
    } else if (kind === 'string' || kind === 'draft') {
      spec.type = 'string'
      if (name === 'prompt') spec.format = 'textarea'
      if (min_length != null && required) spec.minLength = min_length
      if (max_length != null) spec.maxLength = max_length
    } else throw Error('The model has a new setting. Update the app to use it.')
    schema.properties[name] = spec
  }
  return schema
}

export async function buildFields(host, { catalog, model, initial, saved, sample, change, reset, signal }) {
  const inputs = model.inputs
  const factors = catalog.costs[model.type + '/generate']?.[model.id]?.factors
  const schema = schemaFor(inputs, factors)
  for (const field of inputs) {
    if (field.kind === 'enum' && !field.required && !factors?.[field.name] && field.values.length > 1) {
      Object.assign(schema.properties[field.name], {
        enum: ['', ...field.values], default: '', options: { enum_titles: ['Model default', ...field.values] },
      })
    }
  }
  const draft = inputs.find(field => field.kind === 'draft')
  const prompt = inputs.find(field => field.name === 'prompt')
  const media = new Map()
  let editor, history, restoring = false
  const $ = selector => host.querySelector(selector)
  const changed = () => {
    if (restoring || signal.aborted) return
    history?.capture()
    change()
  }
  render(html`
    <div class="ia-settings"></div>
    ${prompt ? html`<button class="ia-example" type="button" @click=${() => {
      editor.getEditor('root.prompt').setValue(sample)
      changed()
    }}>Use example · ${sample}</button>` : nothing}
    ${draft ? html`<div>
      <label>Draft length in seconds
        <input data-draft-length type="number" min=${draft.measure.min} max=${draft.measure.max} step="any"
          @input=${changed} />
      </label>
      <small>Choose a completed ${draft.from?.input?.resolution || ''} draft from
        ${(draft.from?.models || []).map(id => catalog.models.find(m => m.id === id)?.name || id).join(' or ')}.
        Enter the exact length to see the price.</small>
      <div class="ia-actions">
        ${catalog.models.filter(m => draft.from?.models?.includes(m.id)).map(m => html`
          <button type="button" @click=${() => handOff('imagineart/' + encodeURIComponent(m.id), { ...draft.from.input })}>
            Make a draft with ${m.name}
          </button>`)}
      </div>
    </div>` : nothing}
    <div class="ia-references"></div>
    <div class="ia-actions">
      <button type="button" data-undo>Undo</button><button type="button" data-redo>Redo</button>
      <button type="button" @click=${() => { reset(); restore(defaults); history.capture() }}>Reset inputs</button>
    </div>
    <details>
      <summary>Save or reopen inputs</summary>
      <small>Saved on this device with your files. Public links and selected elements are left out.</small>
      <div class="ia-projects"></div>
      <small class="ia-project-status" role="status"></small>
    </details>`, host)
  signal.addEventListener('abort', () => {
    for (const field of media.values()) field.destroy()
    editor?.destroy()
  }, { once: true })
  if (Object.keys(schema.properties).length) {
    const module = await import('@json-editor/json-editor')
    signal.throwIfAborted()
    const Editor = module.JSONEditor || module.default.JSONEditor
    const box = $('.ia-settings')
    editor = new Editor(box, {
      schema, ajax: false, disable_edit_json: true, disable_properties: true,
      disable_collapse: true, show_errors: 'never',
    })
    await editor.promise
    signal.throwIfAborted()
    editor.on('change', changed)
    for (const { name, kind, min, max } of inputs.filter(field => !isMedia(field))) {
      const el = editor.getEditor('root.' + name).input
      if (kind === 'int') {
        if (min != null) el.min = min
        if (max != null) el.max = max
        el.step = '1'
      }
      if (name === 'prompt') el.placeholder = sample
      el.addEventListener('input', changed)
    }
  }
  for (const field of inputs.filter(isMedia)) {
    const box = document.createElement('div')
    $('.ia-references').append(box)
    media.set(field.name, referenceField(box, field, title(field.name), changed))
  }
  function snapshot() {
    const values = {}
    for (const { name, kind } of inputs) {
      if (media.has(name)) continue
      const field = editor.getEditor('root.' + name)
      const raw = field.input.value
      if (kind === 'bool') values[name] = field.input.checked
      else if (kind === 'int') values[name] = raw === '' ? '' : Number(raw)
      else if (kind === 'enum') values[name] = raw === 'undefined' ? undefined : raw
      else values[name] = raw
    }
    const files = Object.fromEntries([...media].map(([key, field]) => [key, field.snapshot()]))
    return { values, files, draftLength: $('[data-draft-length]')?.value }
  }
  function restore(data) {
    restoring = true
    try {
      editor?.setValue({ ...defaults.values, ...data.values })
      for (const [key, field] of media) field.restore(data.files[key] || [])
      if (draft) $('[data-draft-length]').value = data.draftLength ?? ''
    } finally {
      restoring = false
    }
    change()
  }
  const defaults = snapshot()
  const seed = snapshot()
  const previous = saved?.values || initial
  for (const { name, kind, values, min, max, max_items } of inputs) {
    const value = previous[name]
    if (kind === 'enum' && values.includes(String(value))) seed.values[name] = String(value)
    if (kind === 'int' && value != null && Number.isSafeInteger(Number(value)) &&
        value >= (min ?? -Infinity) && value <= (max ?? Infinity)) seed.values[name] = Number(value)
    if (kind === 'bool' && typeof value === 'boolean') seed.values[name] = value
    if (kind === 'string' && typeof value === 'string') seed.values[name] = value
    if (kind === 'draft' && value) {
      seed.values[name] = value
      seed.draftLength = saved?.draftLength ?? initial.draftLength
    }
    if (saved?.files[name]?.length <= (max_items ?? Infinity)) seed.files[name] = saved.files[name]
  }
  const firstImage = inputs.find(field => isMedia(field) && field.name.includes('image'))
  if (initial.image && firstImage) seed.files[firstImage.name] = [{ source: fileSource(initial.image) }]
  restore(seed)
  history = editHistory(host, snapshot, restore, 24, {
    signal,
    equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) &&
      Object.keys(a.files).every(k => a.files[k].every(({ source }, i) => source === b.files[k][i]?.source)),
  })
  const message = text => { $('.ia-project-status').textContent = text }
  projectShelf($('.ia-projects'), 'imagineart/' + model.id, {
    snapshot() {
      const data = snapshot()
      for (const [key, entries] of Object.entries(data.files))
        data.files[key] = entries.filter(({ source }) => source instanceof Blob)
      return data
    },
    restore(data) { reset(); restore(data); history.capture(); message('Reopened. Review your inputs before running.') },
    async action(fn) {
      try { await fn(signal) } catch (error) { if (!signal.aborted) message(error.message) }
    },
    status: message,
  })
  return {
    read(elements = [], strict = false) {
      const { values, draftLength } = snapshot()
      const input = {}, measures = {}
      for (const field of inputs) {
        const { name, kind, required, measure } = field
        if (media.has(name)) {
          media.get(name).read(input, measures, withPhotos(field) ? elements.length : 0, strict)
          if (measure && required && !input[name]) throw Error('Add ' + title(name).toLowerCase() + ' to see the price.')
        } else {
          const value = typeof values[name] === 'string' ? values[name].trim() : values[name]
          if (value == null || value === '') {
            if ((strict || measure) && required) throw Error('Enter ' + title(name).toLowerCase() + '.')
            if (factors?.[name]) throw Error('Choose ' + title(name).toLowerCase() + ' to see the price.')
            continue
          }
          if (kind === 'int' && (!Number.isSafeInteger(value) || value < (field.min ?? -Infinity) || value > (field.max ?? Infinity)))
            throw Error(title(name) + ' must be a whole number from ' + field.min + ' to ' + field.max + '.')
          if (kind === 'draft') measures[name] = Number(draftLength)
          if (strict && kind === 'string' && ([...value].length > (field.max_length ?? Infinity) ||
              [...value].length < (field.min_length ?? 0)))
            throw Error('Check the length of ' + title(name).toLowerCase() + '.')
          input[name] = value
        }
        if (measure && input[name] && !(measures[name] >= measure.min && measures[name] <= measure.max))
          throw Error(title(name) + ' must be ' + measure.min + '–' + measure.max + ' seconds.')
      }
      return { input, measures }
    },
    useElement(handle, remove = false) {
      const field = editor.getEditor('root.prompt')
      const prompt = field.input.value
      if (remove) field.setValue(prompt.replace(/@[\w-]+/g, token => token.toLowerCase() === '@' + handle ? '' : token).trim())
      else if (!prompt.toLowerCase().split(/[^\w@-]+/).includes('@' + handle))
        field.setValue((prompt + ' @' + handle).trim())
      changed()
    },
    useDraft(id, duration) {
      editor.getEditor('root.' + draft.name).setValue(id)
      $('[data-draft-length]').value = duration ?? ''
      changed()
    },
    snapshot,
  }
}
