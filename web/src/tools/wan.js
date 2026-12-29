// The same interface is used from the generator, legacy video tools and the graph.
// The native runner owns model files, the ComfyUI graph and job identifiers.
export const wanModel = 'wan-t2v'
export function wanRequest(runner, action, params = {}) {
  return runner.localVideo({ ...params, action, model: wanModel })
}
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
export async function runWan(
  runner,
  params,
  {
    stopped = () => false,
    detached = () => false,
    progress = () => {},
    allowInstall = () => false,
    pause = delay,
    resume,
    onId = () => {},
  } = {},
) {
  let id = resume
  if (!id) {
    if (typeof params.prompt !== 'string' || !params.prompt.trim() || params.prompt.length > 2000)
      throw Error('Describe the video in 1 to 2,000 characters.')
    if (!['16:9', '9:16', '1:1'].includes(params.ratio) || ![3, 4, 5].includes(params.seconds))
      throw Error('Choose a shape and a length of 3 to 5 seconds.')
    if (!Number.isInteger(params.seed) || params.seed < 0 || params.seed > 2147483647)
      throw Error('Choose a whole seed number from 0 to 2147483647.')
    if (
      (params.images !== undefined && !Array.isArray(params.images)) ||
      params.images?.length > 1 ||
      params.images?.some(
        (img) => typeof img !== 'string' || img.length > 5592440 ||
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(img),
      )
    )
      throw Error('Choose one PNG, JPEG or WebP reference up to 4 MiB.')
    progress('Checking this computer…')
    const checkPicture = (info) => {
      if (params.images?.length && info.supportsReference === false)
        throw Error('Update ComfyUI to use a starting picture, or remove the picture and try again.')
    }
    let info = await wanRequest(runner, 'inspect')
    checkPicture(info)
    if (stopped() || detached()) return
    if (!info.ready) {
      const installing = runner.status?.installing && runner.status.installingModel === wanModel
      let transfer
      if (!installing) {
        if (!info.canInstall || info.license !== 'Apache-2.0' || !Number.isFinite(info.gb))
          throw Error(info.reason || 'Open the latest local app and check again.')
        if (!allowInstall(info)) throw Error('Download skipped. You can start it again any time.')
        const install = await wanRequest(runner, 'install', { variant: info.variant || 'standard' })
        transfer = install.id
      }
      progress('Downloading Wan…', null)
      while (!stopped() && !detached()) {
        const state = await runner.deviceStatus()
        if (!state.installing) {
          transfer = undefined
          if (state.error) throw Error(state.error)
          break
        }
        if (state.installingModel !== wanModel) throw Error('Wait for the other model to finish downloading.')
        const value = state.progress
        if (Number.isFinite(value) && value >= 0 && value <= 100)
          progress('Downloading Wan · ' + Math.round(value) + '%', value)
        else progress('Downloading Wan…', null)
        await pause(1500)
      }
      if (stopped()) {
        if (transfer) {
          await wanRequest(runner, 'pause-install', { id: transfer })
          throw Error('Pausing download. Choose Make video again to resume.')
        }
        return
      }
      if (detached()) return
      info = await wanRequest(runner, 'inspect')
      checkPicture(info)
      if (!info.ready) throw Error(info.reason || 'Reopen the local app and try again.')
    }
    if (stopped() || detached()) return
    progress('Starting video…')
    const result = await wanRequest(runner, 'submit', params)
    if (!result.id) throw Error('No clip was started. Check the local app and retry.')
    id = result.id
    onId(id)
  }
  const start = performance.now()
  while (performance.now() - start < 3600000) {
    if (stopped()) {
      const result = await wanRequest(runner, 'cancel', { id })
      if (result.state !== 'cancelled') throw Error('Could not confirm the stop. Check the local queue.')
      onId()
      return
    }
    if (detached()) return
    const job = await wanRequest(runner, 'status', { id })
    if (detached() && !stopped()) return
    if (job.state === 'completed') {
      if (!/^data:video\/mp4;base64,[a-z0-9+/]+=*$/i.test(job.video))
        throw Error('The clip could not be read.')
      onId()
      return job.video
    }
    if (job.state !== 'pending') {
      onId()
      throw Error(job.reason || 'Video failed. Try a shorter clip.')
    }
    const elapsed = Math.floor((performance.now() - start) / 1000)
    const phase = job.phase === 'queued' ? 'Waiting in queue' :
      job.phase === 'checking' ? 'Checking the saved clip' : 'Making your clip'
    if (!stopped()) progress(phase + ' · ' + elapsed + 's elapsed')
    if (!stopped()) await pause(2000)
  }
  throw Error('This is taking a while. Check the local queue before retrying.')
}
