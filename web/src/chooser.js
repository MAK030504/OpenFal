import './chooser.css'

const release = 'https://github.com/imagine-art/OpenFal/releases/latest'
const displayName = (name) =>
  ({
    'sd_xl_base_1.0.safetensors': 'Stable Diffusion XL',
    'v1-5-pruned-emaonly.safetensors': 'Stable Diffusion 1.5',
  })[name] ?? name.replace(/\.safetensors$/i, '').replaceAll('_', ' ')

async function downloadLink(link) {
  const os = navigator.userAgentData?.platform || navigator.platform
  const info = await navigator.userAgentData
    ?.getHighEntropyValues?.(['architecture', 'bitness'])
    .catch(() => null)
  const mac = /Mac/i.test(os) && navigator.maxTouchPoints < 2
  const win = /Win/i.test(os)
  const linux = /Linux/i.test(os) && !/Android/.test(navigator.userAgent)
  const arch =
    info?.architecture === 'arm'
      ? 'arm64'
      : (info?.architecture === 'x86' && info?.bitness === '64') ||
          (/x86_64|Win64/.test(navigator.userAgent) && !mac && !info?.architecture)
        ? 'x64'
        : ''
  const target =
    mac && arch
      ? 'mac-' + arch
      : arch === 'x64' && win
        ? 'windows-x64'
        : arch === 'x64' && linux
          ? 'linux-x64'
          : ''
  if (!target) return
  link.href = release + '/download/OpenFal-' + target + '.zip'
  link.textContent = 'Download for ' + (mac ? 'Mac' : win ? 'Windows' : 'Linux')
  document.querySelector('#openHint').textContent =
    'Unzip, then open Start OpenFal.' +
    (mac ? 'command' : win ? 'cmd' : 'sh') +
    '. Your models connect automatically.'
}

export function setupChooser($) {
  const dialog = $('body > dialog')
  const options = [$('#automaticChoice'), $('#manualChoice')]
  let status,
    manual = false
  const go = (hash) => {
    dialog.close()
    location.hash = hash
  }
  function render() {
    options.forEach((el, i) => el.setAttribute('aria-pressed', String(i === Number(manual))))
    $('#autoModels').hidden = manual
    $('#ownModels').hidden = !manual
    const r = status?.recommendation
    const ready = status?.comfy && r?.installed && status.models.includes(r.name)
    const installed = status?.comfy ? status.models : []
    $('#availableModels').replaceChildren(
      ...installed.map((name) => {
        const b = document.createElement('button')
        b.textContent = displayName(name)
        b.onclick = () => {
          $('#checkpoint').value = name
          $('#checkpoint').dispatchEvent(new Event('input', { bubbles: true }))
          go('playground/comfyui')
        }
        return b
      }),
    )
    $('#getApp').hidden = !!status
    $('#readyInfo').hidden = !status
    $('#tryLocal').hidden = !ready && !installed.length
    $('#getComfy').hidden = !status || !!status.comfy
    $('#reviewModel').hidden =
      !status?.comfy || !r || ready || status.installing || status.diskGB == null || !!installed.length
    $('#reviewModel').textContent = 'Review download'
    $('#modelSummary').textContent = ready
      ? displayName(r.name) + ' is ready on this computer.'
      : !status
        ? 'Open the local app to find an image model that fits your computer.'
        : !status.comfy
          ? 'Open ComfyUI on this computer, then check again.'
          : installed.length
            ? 'Choose from the models already on this computer.'
            : status.installing
              ? 'Downloading your model…'
              : !$('#reviewModel').hidden
                ? (r.id === 'sdxl' ? 'Stable Diffusion XL' : 'Stable Diffusion 1.5') +
                  ' fits your computer. Download size is ' +
                  r.gb +
                  ' GB.'
                : 'No suitable image model found. Try a browser tool or choose a model.'
    $('#tryLocal').textContent = ready ? 'Create an image' : 'See installed models'
    $('#tryLocal').onclick = () => {
      if (!ready) return select(true)
      $('#checkpoint').value = r.name
      $('#checkpoint').dispatchEvent(new Event('input', { bubbles: true }))
      go('playground/comfyui')
    }
    if (status?.installing) $('#installReview').open = true
    $('#installReview').hidden =
      !status || (!status.installing && (ready || !r || !status.comfy || status.diskGB == null))
  }
  function select(choice) {
    manual = choice
    render()
  }
  options.forEach((el, i) => (el.onclick = () => select(!!i)))
  $('#reviewModel').onclick = () => {
    $('#installReview').open = true
    $('#recommend').scrollIntoView({ block: 'nearest' })
  }
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('a[href^="#"]')) dialog.close()
  })
  dialog.addEventListener('close', () => {
    if (/^#setup(\/|$)/.test(location.hash)) history.replaceState(null, '', '#home')
  })
  downloadLink($('#getApp a'))
  select(location.hash === '#setup/manual')
  return {
    select,
    update(value) {
      status = value
      render()
    },
  }
}
