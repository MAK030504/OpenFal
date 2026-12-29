export function grade(canvas, img, style) {
  const ctx = canvas.getContext('2d')
  const rgb = {
    Monochrome: [1, 1, 1],
    Warm: [1.1, 1, 0.86],
    Cool: [0.85, 1, 1.13],
    'High contrast': [1, 1, 1],
    Vintage: [1.06, 0.95, 0.78],
  }[style]
  ctx.drawImage(img, 0, 0)
  const pixels = ctx.getImageData(0, 0, img.width, img.height)
  const p = pixels.data
  for (let i = 0; i < p.length; i += 4) {
    const gray = 0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]
    for (let c = 0; c < 3; c++) {
      const v = p[i + c]
      p[i + c] =
        style === 'Monochrome'
          ? gray
          : style === 'High contrast'
            ? 128 + (v - 128) * 1.38
            : style === 'Vintage'
              ? rgb[c] * (0.55 * v + 0.35 * gray + 24)
              : v * rgb[c]
    }
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL()
}
