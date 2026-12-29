// The automatic route has a narrow allowlist. Old runners returning SD as
// their "recommendation" still require a deliberate user selection.
export function automatic(status) {
  const model = status?.recommendation
  return model?.id === 'z-image' && model.license === 'Apache-2.0' ? model : null
}

export function readyName(status) {
  const model = automatic(status)
  return status?.comfy && model?.installed && status.models.includes(model.name) ? model.name : ''
}

export function displayName(name) {
  return ({
    'sd_xl_base_1.0.safetensors': 'Stable Diffusion XL',
    'v1-5-pruned-emaonly.safetensors': 'Stable Diffusion 1.5',
  })[name] ?? name.split(/[\\/]/).pop().replace(/\.safetensors$/i, '').replaceAll('_', ' ')
}

export function optionalDownloads(status) {
  if (!status?.comfy || status.diskGB == null || status.installing) return []
  return (status.manualOptions ?? [status.recommendation]).filter(
    (m) => m && ['sdxl', 'sd15'].includes(m.id) && !m.installed && /^https:\/\//.test(m.url),
  )
}
