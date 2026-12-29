import { html } from 'lit-html'
import { createParser } from 'eventsource-parser'

export async function streamFrames(origin, token, { name, id, input, signal, receive }) {
  const path = '/local/' + encodeURIComponent(name) + (id ? '/requests/' + encodeURIComponent(id) + '/status/stream' : '/stream?chunks=1')
  const response = await fetch(origin + path, {
    method: id ? 'GET' : 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: id ? undefined : JSON.stringify(input),
    redirect: 'error',
    signal,
  })
  if (!response.ok) throw Error((await response.json()).error || 'Check the endpoint and try again.')
  let bytes = 0
  const parts = []
  const parser = createParser({
    onEvent({ data }) {
      const frame = JSON.parse(data)
      if (typeof frame.part === 'string') {
        bytes += frame.part.length
        if (bytes !== frame.offset || bytes > 48 * 1024 * 1024)
          throw Error('Incomplete transfer. Open the saved request to recover your image.')
        parts.push(frame.part)
        return receive({ received: bytes, total: frame.length })
      }
      if (parts.length && frame.status === 'COMPLETED') frame.images = [{ url: parts.join('') }]
      receive(frame)
    },
  })
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) parser.feed(chunk)
}

export function realtime(origin, token, name, receive, ended) {
  const ws = new WebSocket(origin.replace(/^http:/, 'ws:') + '/local/' + encodeURIComponent(name) + '/realtime')
  ws.onopen = () => ws.send(JSON.stringify({ token }))
  ws.onmessage = (e) => receive(JSON.parse(e.data))
  ws.onclose = ended
  return ws
}

export function livePanel({ runner, signal, note, handle }, show, refresh) {
  let ws, abort, busy, id, history = [], image, sessionName, ready, progress
  function disconnect() {
    abort?.abort()
    if (ws) {
      ws.onclose = ws.onmessage = null
      ws.close()
    }
    ws = ready = busy = progress = undefined
  }
  signal.addEventListener('abort', disconnect, { once: true })
  function receive(frame) {
    if (signal.aborted) return
    if (frame.received) {
      progress = Math.round(100 * frame.received / frame.total)
      return show()
    }
    progress = null
    if (frame.request_id) id = frame.request_id
    if (frame.status) history.push(frame.status)
    if (frame.error) note(frame.error)
    if (frame.error || !['IN_PROGRESS', 'IN_QUEUE'].includes(frame.status)) {
      busy = false
      image = frame.images?.[0]?.url
      refresh().catch((e) => note(e.message))
    }
    show()
  }
  const run = handle(async (event) => {
    const { mode, name, prompt } = Object.fromEntries(new FormData(event.currentTarget))
    if (busy) return
    if (mode !== 'realtime' || name !== sessionName) disconnect()
    history = []
    id = image = progress = undefined
    busy = true
    show()
    try {
      const input = { prompt }
      if (mode === 'realtime') {
        if (ready) return ws.send(JSON.stringify(input))
        sessionName = name
        ws = runner.realtime(name, (frame) => {
          if (frame.status !== 'READY') return receive(frame)
          ready = true
          ws.send(JSON.stringify(input))
          show()
        }, () => {
          disconnect()
          note('Session ended. Review Local requests before sending again.')
          show()
        })
        return
      }
      abort = new AbortController()
      const request = abort
      if (mode === 'status') {
        const job = await runner.control({ action: 'submit', name, input })
        if (request.signal.aborted) return
        id = job.id
        show()
      }
      await runner.streamFrames({ name, id, input, signal: request.signal, receive })
      if (busy && request === abort && !request.signal.aborted)
        throw Error('Stream ended early. Inspect the saved request before retrying.')
    } catch (error) {
      if (error.name === 'AbortError') return
      disconnect()
      show()
      throw error
    }
  })
  return (apps) => html`<section class="oc-panel" aria-label="Live requests">
      <h2>Live requests</h2>
      ${!apps.some((a) => !a.paused) ? html`<p><a href="#deployments">Deploy or resume an endpoint →</a></p>` : html`
        <p>Stream an image over HTTP, watch queue events, or keep a socket open for several prompts.
          Disconnecting leaves your job in Local requests.</p>
        <form class="oc-form" @submit=${run}>
          <div class="oc-actions">
            <label>Endpoint<select name="name" ?disabled=${busy}>
              ${apps.filter((a) => !a.paused).map((a) => html`<option>${a.name}</option>`)}
            </select></label>
            <label>Connection<select name="mode" ?disabled=${busy}>
              <option value="stream">HTTP response</option>
              <option value="status">Queue events</option>
              <option value="realtime">Realtime socket</option>
            </select></label>
          </div>
          <label>Live prompt<input name="prompt" required maxlength="1500" placeholder="Forest at dusk" /></label>
          <div class="oc-actions">
            <button class="oc-main" ?disabled=${busy}>Send prompt</button>
            ${busy || ws ? html`<button type="button" @click=${() => { disconnect(); refresh().catch((e) => note(e.message)); show() }}>Disconnect stream</button>` : ''}
            ${busy && id && history.at(-1) !== 'IN_PROGRESS' ? html`<button type="button" @click=${handle(() => runner.control({ action: 'cancel', id }))}>Cancel waiting job</button>` : ''}
          </div>
        </form>`}
      <p role="status">${ready ? 'Socket connected · ' : ''}${history.join(' → ') || (busy ? 'Connecting…' : '')}</p>
      ${progress != null ? html`<progress aria-label="Receiving image" max="100" value=${progress}></progress>` : ''}
      ${id ? html`<a href=${'#local/' + id}>Inspect request →</a>` : ''}
      ${image ? html`<a download="openfal.png" href=${image}><img src=${image} alt="Streamed result" style="object-fit:contain" />Download image</a>` : ''}
    </section>`
}
