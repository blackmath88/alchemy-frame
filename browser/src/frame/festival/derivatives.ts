import type { PublishedPhoto } from './publication.ts'

export interface FestivalDerivative {
  readonly sourceDigest: string
  readonly image: string
  readonly kind: 'festival-overlay'
}
export async function festivalOverlay(
  photo: PublishedPhoto,
  title: string,
): Promise<FestivalDerivative> {
  const image = new Image()
  image.src = photo.image
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  const photoHeight = Math.round(
    canvas.width * Math.min(1.4, Math.max(0.55, image.height / image.width)),
  )
  canvas.height = photoHeight + 100
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Image export is unavailable.')
  const scale = Math.max(canvas.width / image.width, photoHeight / image.height)
  ctx.drawImage(
    image,
    (canvas.width - image.width * scale) / 2,
    (photoHeight - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  )
  ctx.fillStyle = '#17231d'
  ctx.fillRect(0, photoHeight, canvas.width, 100)
  ctx.fillStyle = '#fff'
  ctx.font = 'bold 44px system-ui'
  ctx.fillText(title, 30, photoHeight + 63)
  ctx.textAlign = 'right'
  ctx.font = '25px system-ui'
  ctx.fillText('FRAME', canvas.width - 30, photoHeight + 60)
  return {
    kind: 'festival-overlay',
    sourceDigest: photo.digest,
    image: canvas.toDataURL('image/png'),
  }
}

// Original vector garment. Only a validated raster data URL enters the image element.
export function shirtPreview(photo: PublishedPhoto) {
  if (!/^data:image\/(?:bmp|png);base64,[\w+/=]+$/.test(photo.image)) return ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="480" viewBox="0 0 520 480">
    <rect width="520" height="480" fill="#e7efeb"/>
    <path d="M184 61 204 47 Q260 74 316 47 L338 61 386 78 452 158 400 204 362 169 366 426 Q260 438 154 426 L158 169 120 204 68 158 134 78Z" fill="#213a31" stroke="#15291f" stroke-width="3"/>
    <path d="M204 49 Q260 115 316 49 M153 416 Q260 428 365 416 M77 149 130 193 M442 149 390 193" fill="none" stroke="#557064" stroke-width="4"/>
    <image href="${photo.image}" x="202" y="149" width="116" height="123" preserveAspectRatio="xMidYMid slice"/>
    <text x="260" y="291" text-anchor="middle" fill="white" font-family="sans-serif" font-weight="bold" font-size="14">LAKESIDE FESTIVAL</text>
  </svg>`
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
}
