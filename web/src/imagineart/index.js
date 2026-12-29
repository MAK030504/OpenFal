import { html, nothing, render } from 'lit-html'
import { loadRates, quote, usd } from '../rates/catalog.js'
import { db, when } from '../console/store.js'
import { buildFields } from './fields.js'
import { accountList, showOutputs } from './results.js'
import { connected, runImagineArt } from './run.js'
import './style.css'

const kinds = {
  image: ['Create image', 'Describe the picture you want to create.', 'A tiny ceramic café under a pear tree, soft green morning light'],
  edit: ['Edit image', 'Add a photo and describe what to change.', 'Keep the subject and replace the background with a paper garden'],
  video: ['Create video', 'Describe a scene or choose a model that starts with your own frame.', 'A paper boat rounds a bend on a rain puddle, slow tracking shot'],
  avatar: ['Talking avatar', 'Pair a portrait with a voice recording to make a talking video.', 'Look at the camera and smile gently while speaking'],
  enhance: ['Enhance image', 'Sharpen a photo and enlarge it by the scale you choose. Try a small product photo.'],
  upscale: ['Upscale video', 'Improve the detail in a video. Try a short clip from your phone.'],
}
const route = id => '#imagineart/' + encodeURIComponent(id)
const retired = model => model.deprecated_at && Date.parse(model.deprecated_at) <= Date.now()
const connection = runner => runner.status?.imageConnection || runner.status
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value)
const author = html`<a href="https://platform.imagine.art/" target="_blank" rel="noreferrer">Get your API key ↗</a>`

export function mountImagineArt(root, { runner, downloadUrl }) {
  render(html`<div class="ia">
    <div class="ia-top">
      <h1>ImagineArt <span>Official</span></h1>
      <a href="#rates">Models and rates</a>
      <button type="button" @click=${() => runner.open(true)}>Change provider</button>
    </div>
    <div class="ia-tabs"></div>
    <div class="ia-workspace">
      <div class="ia-card">
        <div class="ia-bar"><h2>Input</h2><span data-source></span></div>
        <div class="ia-body">
          <div data-picker></div>
          <fieldset data-controls disabled>
            <div data-inputs></div>
            <div data-elements></div>
            <div data-selection></div>
          </fieldset>
          <div data-quote></div>
        </div>
      </div>
      <div class="ia-side">
        <section class="ia-card">
          <div class="ia-bar"><h2>Result</h2><a href="#assets">Assets</a></div>
          <div class="ia-body">
            <div data-progress></div>
            <div data-outputs></div>
          </div>
        </section>
        <details class="ia-card ia-body" data-recover hidden>
          <summary>Recover a request or find a draft</summary>
          <small>Check a previous job without paying for another generation.</small>
          <form class="ia-actions" @submit=${event => {
            event.preventDefault()
            execute({ id: $('[data-request]').value.trim() })
          }}>
            <input data-request aria-label="Request ID" placeholder="Request ID" required maxlength="128" autocomplete="off" />
            <button type="submit">Resume checks</button>
          </form>
          <div data-recent></div><div data-history></div>
        </details>
      </div>
    </div>
  </div>`, root)
  const $ = selector => root.querySelector(selector)
  const paint = (key, view) => render(view, $('[data-' + key + ']'))
  let catalog, model, fields, scope, account, accountScope, job, outputs, receipt, retryAt = 0
  let selected = [], busy = false, requestModel, loading
  const modelById = id => catalog.models.find(m => m.id === id)
  const name = id => modelById(id)?.name || id || 'ImagineArt'
  const replacement = id => id ? html`<a href=${route(id)}>Use ${name(id)} →</a>` : nothing
  const alert = error => html`<p role="alert">${error.message} ${replacement(error.replaced_by)}</p>`

  function show(status, error, phase) {
    paint('progress', html`
      <div role="status">${status}</div>
      ${error ? alert(error) : nothing}
      ${phase ? html`<progress aria-label=${status}></progress>
        <button type="button" @click=${() => job?.abort()}>${phase === 'upload' ? 'Cancel upload' : 'Stop checks'}</button>
        ${phase !== 'upload' ? html`<small>Stopping checks leaves the job running at ImagineArt. Charges may apply.</small>` : nothing}
      ` : nothing}
      ${receipt ? html`<small>Request ID · ${receipt}</small>
        ${!phase && !error?.failed ? html`<button type="button" @click=${() => execute({ id: receipt, model: requestModel })}>
          ${error ? 'Resume checks' : 'Refresh result links'}</button>` : nothing}` : nothing}`)
  }
  show('Run a model to see your result here.')

  function review(strict) {
    const { input, measures } = fields.read(selected, strict)
    if (strict && selected.some(item => !input.prompt?.toLowerCase().split(/[^\w@-]+/).includes('@' + item.handle)))
      throw Error('Name each selected element in your prompt using its @handle.')
    const price = quote(catalog, model, input, measures)
    const details = [input.resolution, input.duration && input.duration + ' s',
      input.scale && input.scale + '×', ...Object.entries(measures).map(([key, n]) =>
        n + ' s ' + (key.includes('reference') ? 'reference' : key.includes('draft') ? 'draft' : 'source')),
      input.generate_audio == null ? null : input.generate_audio ? 'with sound' : 'without sound']
      .filter(Boolean).join(' · ')
    const summary = usd(price.usd) + ' · ' + price.credits + ' credits'
    return { price, input, measures, elements: selected.map(item => item.id), summary, details }
  }
  function update() {
    if (!fields || !model) return
    let offer, issue
    try { offer = review(false) } catch (error) { issue = error.message }
    const ready = connected(runner)
    $('[data-controls]').disabled = !!job || busy
    $('[data-recover]').inert = !!job || busy
    paint('selection', html`${selected.map(item => html`<button type="button" @click=${() => {
      selected = selected.filter(v => v.id !== item.id)
      fields.useElement(item.handle, true)
    }}>Remove @${item.handle}</button>`)}`)
    paint('quote', html`
      <div class="ia-price" aria-live="polite">
        ${offer ? html`<b>${offer.summary}</b> ${offer.details}` : issue}
      </div>
      <div class="ia-actions">
        ${!runner.localApp ? html`<a class="button black" href=${downloadUrl}>Open the app to use your key</a>`
          : !ready ? html`<button type="button" class="black" @click=${() => runner.open(true)}>Set up ImagineArt</button>`
            : !retired(model) ? html`<button type="button" class="black"
                ?disabled=${!offer || !!job || busy || retryAt > Date.now()} @click=${() => execute()}>
                ${job ? 'Checking request…' : 'Generate' + (offer ? ' · ' + usd(offer.price.usd) : '')}</button>`
              : replacement(model.replaced_by)}
        ${author}
      </div>
      <small>${ready ? 'Your inputs go to ImagineArt when you approve the charge. Failed generations are refunded.'
        : 'Open Start with provider and choose ImagineArt to enter your key in the launcher. Your key stays on your computer.'}</small>
    `)
  }

  function refresh() {
    if (!model || !fields) return
    const next = connection(runner)
    if (account !== next || !accountScope) {
      if (account !== next) selected = []
      accountScope?.abort()
      account = next
      accountScope = new AbortController()
      for (const key of ['history', 'elements', 'recent']) paint(key, nothing)
      $('[data-recover]').hidden = !connected(runner)
      if (connected(runner)) {
        const options = { runner, signal: accountScope.signal, catalog }
        if (model.supports_elements) {
          accountList($('[data-elements]'), { ...options, action: 'elements', pick(item) {
            if (selected.some(element => element.id === item.id)) return
            if (selected.length >= 20) return show('', Error('Use at most 20 elements.'))
            selected = [...selected, item]
            fields.useElement(item.handle)
            update()
          } })
        }
        const draft = model.inputs.find(f => f.kind === 'draft')
        accountList($('[data-history]'), {
          ...options, action: 'history', pick: execute,
          useDraft: draft && { models: draft.from?.models, async pick(item) {
            try {
              const result = await runner.imagineart({ action: 'status', id: item.id }, options.signal)
              options.signal.throwIfAborted()
              if (result.status !== 'completed' || Object.entries(draft.from.input ?? {}).some(([k, v]) =>
                result.input?.[k] && result.input[k] !== v)) throw Error('Choose a completed draft at the requested resolution.')
              fields.useDraft(result.id, result.input?.duration)
              $('[data-controls]').scrollIntoView({ block: 'nearest' })
            } catch (error) { if (!options.signal.aborted) show('', error) }
          } },
        })
        recent()
      }
    }
    update()
  }

  async function recent() {
    const scope = accountScope
    const rows = await db.runs.orderBy('at').reverse()
      .filter(row => row.imagineart && row.external).limit(8).toArray().catch(() => [])
    if (scope !== accountScope || scope.signal.aborted) return
    paint('recent', html`${rows.map(row => html`
      <button type="button" @click=${() => execute({ id: row.external, model: row.input?.model })}>
        ${name(row.input?.model)} · ${row.state} · ${when(row.at)}
      </button>`)}`)
  }

  async function execute(recovery) {
    if (job || busy || !fields || !connected(runner)) return
    let options
    try {
      if (recovery) {
        if (!validId(recovery.id)) throw Error('Enter the request ID from your ImagineArt history.')
        options = { id: recovery.id, model: modelById(recovery.model) }
      } else {
        if (retired(model) || retryAt > Date.now()) return
        const offer = review(true)
        const approval = ['Generate with ' + model.name + ' on ImagineArt for ' + offer.summary + '?', offer.details,
          'Your prompt, settings and files will be sent to ImagineArt. You cannot cancel an accepted job.',
          model.kind === 'avatar' ? 'Continue only with permission to use this face and voice.' : ''].filter(Boolean)
        if (!confirm(approval.join('\n\n'))) return
        options = { model, ...offer }
      }
    } catch (error) {
      show('Review your inputs.', error)
      $('[data-progress]').scrollIntoView({ block: 'nearest' })
      return
    }
    outputs?.abort()
    outputs = new AbortController()
    paint('outputs', nothing)
    receipt = recovery?.id
    requestModel = options.model?.id
    let phase = receipt ? 'check' : 'upload'
    job = new AbortController()
    update()
    show(receipt ? 'Checking this request…' : 'Preparing files…', null, phase)
    $('[data-progress]').scrollIntoView({ block: 'nearest' })
    try {
      const result = await runImagineArt(runner, {
        ...options, signal: job.signal,
        onProgress(message, id, stage) {
          if (id) receipt = id
          phase = stage || 'check'
          show(message, null, phase)
        },
      })
      job.signal.throwIfAborted()
      requestModel = result.model || requestModel
      showOutputs($('[data-outputs]'), result, catalog, runner, outputs.signal)
      show('Completed · ' + name(requestModel) + (result.credits == null ? '' : ' · ' + result.credits + ' credits') +
        (result.storageWarning ? '. History could not be saved. Keep the request ID below.' : ''))
    } catch (error) {
      if (error.retryAfter) {
        retryAt = Date.now() + error.retryAfter * 1000
        setTimeout(update, error.retryAfter * 1000 + 100)
      }
      if (job.signal.aborted) {
        if (phase === 'upload') show('Upload stopped. No generation was sent.')
        else show('Checks stopped.', Error('ImagineArt may still finish and charge for this request. Check its history before trying again.'))
      } else show('', error)
    } finally {
      job = null
      if (accountScope && connected(runner)) recent()
      update()
    }
  }

  async function select(target = 'image', initial = {}, force = false) {
    target ||= 'image'
    const ticket = loading = {}
    if (!catalog || force) {
      busy = true
      update()
      paint('source', 'Checking rates…')
      try {
        const fresh = await loadRates({ refresh: force })
        if (ticket !== loading) return
        catalog = fresh
      } catch (error) {
        if (ticket === loading) {
          busy = false
          paint('source', html`<button type="button" @click=${() => select(target, initial, true)}>Retry</button>`)
          show('Could not load ImagineArt models.', error)
          update()
        }
        return
      }
    }
    busy = false
    if (initial.id && validId(initial.id)) {
      $('[data-request]').value = initial.id
      $('[data-recover]').open = true
    }
    const list = catalog.models.filter(m => m.kind === target && !retired(m))
    const picked = modelById(target) || (initial.image && list.find(m => m.inputs.some(f => f.name === 'image_url'))) ||
      list.find(m => m.inputs.every(field => !field.required || field.kind !== 'draft' && !field.kind.startsWith('url'))) ||
      list[0] || catalog.models.find(m => m.kind === target)
    paint('source', html`${catalog.live ? 'Live' : 'Saved'} · ${catalog.date}
      <button type="button" @click=${() => select(model?.id || target, {}, true)}>Refresh</button>`)
    render(html`${Object.entries(kinds).filter(([kind]) => catalog.models.some(m => m.kind === kind))
      .map(([kind, [label]]) => html`<a href=${route(kind)} aria-current=${picked?.kind === kind ? 'page' : 'false'}>${label}</a>`)}`,
      $('.ia-tabs'))
    if (!picked) {
      scope?.abort()
      accountScope?.abort()
      fields = model = undefined
      paint('picker', html`<p role="alert">This model is unavailable. Choose another model above.</p>`)
      $('[data-controls]').hidden = $('[data-recover]').hidden = true
      paint('quote', nothing)
      return
    }
    if (picked.id === model?.id && fields && !force && !Object.keys(initial).some(k => k !== 'id')) return refresh()
    const saved = picked.kind === model?.kind && !Object.keys(initial).length ? fields?.snapshot() : null
    if (!saved || picked.id !== model?.id || !picked.supports_elements) selected = []
    scope?.abort()
    accountScope?.abort()
    accountScope = fields = undefined
    model = picked
    const { signal } = scope = new AbortController()
    const [label, help, sample] = kinds[model.kind]
    const draft = model.inputs.some(field => field.kind === 'draft')
    paint('picker', html`
      <p>${draft ? 'Render a final video from a finished draft. Use a previous request or make a draft first.' : help}</p>
      <label>Model
        <select @change=${event => { location.hash = route(event.target.value) }}>
          ${catalog.models.filter(m => m.kind === model.kind).map(m => html`
            <option value=${m.id} ?selected=${model.id === m.id}>${m.name} · ${m.maker}${retired(m) ? ' (retired)' : ''}</option>`)}
        </select>
      </label>
      ${model.deprecated_at || model.replaced_by ? html`<p>
        ${retired(model) ? 'This model has retired.' : model.deprecated_at ? 'Retires on ' + model.deprecated_at.slice(0, 10) + '.' : ''}
        ${replacement(model.replaced_by)}</p>` : nothing}
    `)
    $('[data-controls]').hidden = false
    $('[data-controls]').disabled = true
    $('[data-recover]').hidden = true
    paint('quote', 'Opening settings…')
    const wrapper = document.createElement('div')
    $('[data-inputs]').replaceChildren(wrapper)
    try {
      const panel = await buildFields(wrapper, {
        catalog, model, initial, saved, sample, signal, change: update, reset() { selected = [] },
      })
      if (signal.aborted) return
      fields = panel
      refresh()
    } catch (error) {
      if (signal.aborted) return
      paint('quote', html`${alert(error)}<button type="button" @click=${() => select(target, {}, true)}>Reload ${label}</button>`)
    }
  }

  return { select, refresh }
}
