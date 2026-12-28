// Convert inline attachments to native Blobs for the fal client's storage.transformInput.
export function prepareFiles(input) {
  let total = 0
  function convert(value) {
    if (typeof value !== 'string' || !value.startsWith('data:')) return value
    const match = /^data:((?:image|video|audio)\/[a-z0-9.+-]+|application\/(?:pdf|zip));base64,/i.exec(value)
    if (!match || match[1] === 'image/svg+xml') throw Error('Unsupported attachment format.')
    const bytes = Buffer.from(value.slice(match[0].length), 'base64')
    if (!bytes.length || bytes.toString('base64') !== value.slice(match[0].length))
      throw Error('Invalid attachment.')
    total += bytes.length
    if (total > 10 * 1024 * 1024) throw Error('Use up to 10 MiB of files.')
    return new Blob([bytes], { type: match[1] })
  }
  return Object.fromEntries(
    Object.entries(input).map(([name, value]) => [
      name,
      !/(^|_)urls?$/i.test(name) ? value : Array.isArray(value) ? value.map(convert) : convert(value),
    ]),
  )
}
