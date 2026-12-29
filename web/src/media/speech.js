export const voices = {
  american:
    'af_heart af_alloy af_aoede af_bella af_jessica af_kore af_nicole af_nova af_river af_sarah af_sky am_adam am_echo am_eric am_fenrir am_liam am_michael am_onyx am_puck am_santa'.split(
      ' ',
    ),
  british: 'bf_alice bf_emma bf_isabella bf_lily bm_daniel bm_fable bm_george bm_lewis'.split(' '),
}
export function speechEngine() {
  let worker
  return {
    contract: 1,
    version: '1.0.0',
    run({ prompt, voice, speed }, signal, progress) {
      if (!prompt?.trim() || prompt.length > 350) throw Error('Use a script of 1 to 350 characters.')
      if (!(speed >= 0.5 && speed <= 2) || !Object.values(voices).flat().includes(voice))
        throw Error('Choose a voice and a speed between 0.5 and 2.')
      return new Promise((resolve, reject) => {
        worker ??= new Worker(new URL('./speech-worker.js', import.meta.url), { type: 'module' })
        const abort = () => {
          this.dispose()
          reject(Error('Stopped.'))
        }
        if (signal.aborted) return abort()
        signal.addEventListener('abort', abort, { once: true })
        const finish = (error, blob) => {
          signal.removeEventListener('abort', abort)
          if (error || !blob?.size) {
            this.dispose()
            reject(Error(error || 'Empty speech output.'))
          } else resolve(blob)
        }
        worker.onerror = (e) => finish(e.message || 'The speech worker failed to load.')
        worker.onmessage = ({ data }) => {
          if (data.message) progress(data.message)
          else finish(data.error, data.blob)
        }
        worker.postMessage({
          prompt,
          voice,
          speed,
          localFiles: !!document.querySelector('script[src="/.studio.js"]'),
        })
      })
    },
    dispose() {
      worker?.terminate()
      worker = null
    },
  }
}
