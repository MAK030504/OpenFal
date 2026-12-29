import Dexie from 'dexie'
import { html, render, nothing } from 'lit-html'
import { saveAsset, download } from './console/store.js'
import { fileData } from './console/file-data.js'
import { readMovie } from './tools/movie-reader.js'

// Keep one player in memory. Lists read only metadata, even for long libraries.
const library = new Dexie('openfal-notebook-results')
library.version(1).stores({ clips: 'id,at', files: '' })
const MB = 1024 * 1024

async function saveClip(file) {
  if (file.size > 64 * MB) throw Error('Choose an MP4 up to 64 MiB.')
  const reader = await readMovie(file, new AbortController().signal)
  const row = {
    id: crypto.randomUUID(),
    at: Date.now(),
    name: file.name,
    seconds: reader.duration,
    width: reader.video.videoWidth,
    height: reader.video.videoHeight,
  }
  reader.close()
  await library.transaction('rw', library.clips, library.files, async () => {
    await library.files.add(file, row.id)
    await library.clips.add(row)
  })
  return row
}

export function installLibrary(host, root) {
  let rows = [],
    current,
    url,
    message = '',
    busy = false,
    removing
  function close() {
    if (url) URL.revokeObjectURL(url)
    current = url = removing = undefined
  }
  async function open(row) {
    const file = await library.files.get(row.id)
    if (!file) throw Error('This video is no longer in this browser. Import the original again.')
    close()
    url = URL.createObjectURL(file)
    current = row
  }
  async function update(action) {
    if (busy) return
    busy = true
    message = ''
    view()
    try {
      await action()
    } catch (e) {
      message = /quota|storage|indexeddb/i.test(e.name + ' ' + e.message)
        ? 'Storage unavailable. Keep the original file, free up space or allow site storage, then try again.'
        : e.message
    } finally {
      busy = false
      view()
    }
  }
  async function imported(file) {
    if (!file) return
    if (file.type !== 'video/mp4') {
      const data = await fileData(file, 32)
      const id = await saveAsset(data, file.name, 'Colab')
      if (!root.hidden) location.hash = 'assets/' + id
      message = 'Image saved in Assets.'
      return
    }
    const row = await saveClip(file)
    rows.unshift(row)
    await open(row)
    message = 'Video saved in this browser. Keep your original file too.'
  }
  async function remove() {
    await library.transaction('rw', library.clips, library.files, async () => {
      await library.files.delete(current.id)
      await library.clips.delete(current.id)
    })
    rows = rows.filter((r) => r.id !== current.id)
    close()
    message = 'Removed from this browser.'
  }
  async function frame() {
    const video = host.querySelector('video')
    if (video.readyState < 2 || video.seeking) throw Error('Wait for a frame to load, then try again.')
    video.pause()
    const c = document.createElement('canvas')
    c.width = video.videoWidth
    c.height = video.videoHeight
    if (c.width * c.height > 24000000) throw Error('Choose a video under 24 megapixels per frame.')
    c.getContext('2d').drawImage(video, 0, 0)
    const id = await saveAsset(
      c.toDataURL('image/png'),
      current.name + ' · ' + video.currentTime.toFixed(2) + 's.png',
      'Colab',
    )
    if (!root.hidden) location.hash = 'assets/' + id
    message = 'Frame saved in Assets.'
  }
  const view = () =>
    render(
      html`
        <label class="cb-result"
          >Choose PNG, JPEG, WebP or MP4
          <input
            aria-label="Import Colab result"
            type="file"
            accept="image/png,image/jpeg,image/webp,video/mp4"
            ?disabled=${busy}
            @change=${(e) => {
              const file = e.target.files[0]
              e.target.value = ''
              update(() => imported(file))
            }}
        /></label>
        <small>Images up to 32 MiB go to Assets. Videos up to 64 MiB stay here on this device.</small>
        <p role="status">${message}</p>
        ${
          current
            ? html`<div class="cb-player">
                <b>${current.name}</b> · ${current.width} × ${current.height}
                <video controls playsinline preload="auto" src=${url}></video>
                <button ?disabled=${busy} @click=${() => update(frame)}>Save frame to Assets</button>
                <button
                  ?disabled=${busy}
                  @click=${() =>
                    update(async () => {
                      const data = await library.files.get(current.id)
                      if (!data) throw Error('Import this video again.')
                      download(data, current.name)
                    })}
                >
                  Download MP4
                </button>
                ${
                  removing
                    ? html`<p>Remove this copy from this browser?</p>
                        <button ?disabled=${busy} @click=${() => update(remove)}>Confirm removal</button>
                        <button
                          @click=${() => {
                            removing = false
                            view()
                          }}
                        >
                          Cancel
                        </button>`
                    : html`<button
                        ?disabled=${busy}
                        @click=${() => {
                          removing = true
                          view()
                        }}
                      >
                        Remove
                      </button>`
                }
              </div>`
            : nothing
        }
        ${
          rows.length
            ? html`<h3>Saved videos</h3>
                ${rows.map(
                  (r) =>
                    html`<button
                      class="cb-clip"
                      ?disabled=${busy}
                      aria-pressed=${r.id === current?.id}
                      @click=${() => update(() => open(r))}
                    >
                      ${r.name} · ${r.seconds.toFixed(1)}s
                    </button>`,
                )}`
            : nothing
        }
      `,
      host,
    )
  window.addEventListener('hashchange', () => {
    if (location.hash !== '#colab') host.querySelector('video')?.pause()
  })
  update(async () => {
    rows = await library.clips.orderBy('at').reverse().toArray()
  })
}
