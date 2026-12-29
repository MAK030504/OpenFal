import { html, nothing } from 'lit-html'
import { wanModel } from '../tools/wan.js'

// An explicit check retrieves an existing clip from the connected launcher.
// The MP4 lives in this dialog only, never in the request log.
export function videoReview({ runner, signal }, redraw) {
  let revision = 0, busy = false, message = '', clip
  function clear() {
    revision++
    busy = false
    clip = undefined
    message = ''
  }
  signal.addEventListener('abort', clear, { once: true })
  async function check(row, action) {
    if (busy) return
    if (!runner.status?.comfy) return runner.open()
    const cancel = action === 'cancel'
    if (cancel && !confirm('Stop this video on your connected computer?')) return
    const ticket = ++revision
    busy = true
    message = cancel ? 'Stopping this video…' : 'Checking this video…'
    redraw()
    try {
      const result = await runner.localVideo({
        action, id: row.external, ...(row.localVideo === wanModel && { model: wanModel }),
      })
      if (ticket !== revision) return
      if (result.state === 'completed') {
        if (!/^data:video\/mp4;base64,[a-z0-9+/]+=*$/i.test(result.video))
          throw Error('The video could not be opened. Check your local output folder.')
        clip = result.video
        message = 'Video ready.'
      } else if (result.state === 'cancelled') message = 'Video cancelled.'
      else if (cancel) message = 'Stop not confirmed. Check the video again.'
      else if (result.state === 'pending') message = 'The clip is still in the queue. Check again later.'
      else message = result.reason || 'Check this clip in the local app.'
    } catch (error) {
      if (ticket === revision) message = error.message
    } finally {
      if (ticket === revision) {
        busy = false
        redraw()
      }
    }
  }
  function details(row, pending) {
    const available = row.external && (pending || row.state === 'completed')
    return html`
      <p>${row.input.seconds}s · ${row.input.ratio} · ${row.input.usedReference ? 'With pictures' : 'From text'}</p>
      ${available && !clip ? html`
        <p>Use the same local app session to retrieve the MP4. Checking does not start a new clip.</p>
        <div class="oc-actions">
          ${runner.status?.comfy ? html`
            <button ?disabled=${busy} @click=${() => check(row, 'status')}>Check video</button>
            ${pending ? html`<button ?disabled=${busy} @click=${() => check(row, 'cancel')}>Cancel video</button>` : nothing}
          ` : html`<button @click=${() => runner.open()}>Connect to check video</button>`}
        </div>` : nothing}
      <p role="status">${message}</p>
      ${clip ? html`
        <video style="width:100%;max-height:40vh" controls playsinline src=${clip}></video>
        <a href=${clip} download="openfal-video.mp4">Download video</a>` : nothing}
      <a href="#tools/ai-video-generator">Open video tools →</a>
    `
  }
  return { clear, details }
}
