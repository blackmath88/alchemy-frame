export const decorations = ['Party hat', 'Glasses', 'Moustache', 'Birthday frame', 'Monochrome'] as const
export type Decoration = (typeof decorations)[number]

const shapes: Record<Decoration, string> = {
  'Party hat':
    '<path d="M-53 7 0-94 54 7Z" fill="#ffe138" stroke="#24222b" stroke-width="5"/><path d="m-32-28 62-9-10-19-40 6Z" fill="#ff4e66"/><circle cy="-95" r="10" fill="#ff4e66"/>',
  Glasses:
    '<g stroke="#2b1935" stroke-width="9" fill="#eb85d5"><circle cx="-38" r="27"/><circle cx="38" r="27"/><path d="M-10-4q10-8 20 0M-65-4l-19-12m149 12 19-12" fill="none"/></g>',
  Moustache:
    '<path d="M0 4C-27-32-40 41-87 5c13 41 69 47 87 12 22 35 70 29 86-12C41 43 24-29 0 4Z" fill="#302126"/>',
  'Birthday frame':
    '<rect x="5" y="5" width="990" height="990" fill="none" stroke="#ffcc51" stroke-width="28"/><path d="M0 0h1000L900 108 800 0 700 108 600 0 500 108 400 0 300 108 200 0 100 108Z" fill="#ff4e66"/>',
  Monochrome: '',
}

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}
export async function decorate(original: string, style: Decoration, x: number, y: number) {
  const image = await loadImage(original)
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Photo editor unavailable.')
  if (style === 'Monochrome') ctx.filter = 'grayscale(1)'
  ctx.drawImage(image, 0, 0)
  ctx.filter = 'none'
  if (shapes[style]) {
    const placement =
      style === 'Birthday frame'
        ? shapes[style]
        : '<g transform="translate(' + x * 10 + ' ' + y * 10 + ') scale(2)">' + shapes[style] + '</g>'
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      canvas.width +
      '" height="' +
      canvas.height +
      '" viewBox="0 0 1000 1000" preserveAspectRatio="none">' +
      placement +
      '</svg>'
    ctx.drawImage(await loadImage('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)), 0, 0)
  }
  return canvas.toDataURL('image/png')
}

export async function printImage(src: string) {
  const image = await loadImage(src)
  image.id = 'frame-print-sheet'
  document.getElementById(image.id)?.remove()
  document.body.append(image)
  window.addEventListener('afterprint', () => image.remove(), { once: true })
  try {
    window.print()
  } catch (e) {
    image.remove()
    throw e
  }
}
