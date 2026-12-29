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
    progress = () => {},
    allowInstall = () => false,
    pause = delay,
    resume,
    onId = () => {},
  } = {},
) {
  let id = resume
  if (!id) {
    if (!params.prompt?.trim() || params.prompt.length > 2000)
      throw Error('Describe the video in 1 to 2,000 characters.')
    if (
      params.images?.length > 1 ||
      params.images?.some((img) => !/^data:image\/(png|jpeg|webp);base64,/.test(img) || img.length > 5592440)
    )
      throw Error('Choose one PNG, JPEG or WebP reference up to 4 MiB.')
    progress('Checking this computer…')
    const checkPicture = (info) => {
      if (params.images?.length && info.supportsReference === false)
        throw Error('Update ComfyUI to use a starting picture, or remove the picture and try again.')
    }
    let info = await wanRequest(runner, 'inspect')
    checkPicture(info)
    if (stopped()) return
    if (!info.ready) {
      const installing = runner.status?.installing && runner.status.installingModel === wanModel
      if (!installing) {
        if (!info.canInstall || info.license !== 'Apache-2.0' || !Number.isFinite(info.gb))
          throw Error(info.reason || 'Open the latest local app and check again.')
        if (!allowInstall(info)) throw Error('Download skipped. You can start it again any time.')
        await wanRequest(runner, 'install')
      }
      while (!stopped()) {
        const state = await runner.deviceStatus()
        if (!state.installing) {
          if (state.error) throw Error(state.error)
          break
        }
        if (state.installingModel !== wanModel) throw Error('Wait for the other model to finish downloading.')
        progress('Downloading Wan · ' + Math.round(state.progress || 0) + '%', state.progress || 0)
        await pause(1500)
      }
      if (stopped()) return
      info = await wanRequest(runner, 'inspect')
      checkPicture(info)
      if (!info.ready) throw Error(info.reason || 'Reopen the local app and try again.')
    }
    if (stopped()) return
    progress('Starting video…')
    const result = await wanRequest(runner, 'submit', params)
    if (!result.id) throw Error('No clip was started. Check the local app and retry.')
    id = result.id
    onId(id)
  }
  for (let i = 0; i < 1800; i++) {
    if (stopped()) {
      await wanRequest(runner, 'cancel', { id })
      onId()
      return
    }
    progress('Making your clip · ' + Math.floor((i * 2) / 60) + ' min')
    const job = await wanRequest(runner, 'status', { id })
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
    if (!stopped()) await pause(2000)
  }
  throw Error('This is taking a while. Check the local queue before retrying.')
}
