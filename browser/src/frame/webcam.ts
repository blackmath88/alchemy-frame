import { capture, HEIGHT, WIDTH } from '../core/image.ts'
// Thin browser adapter for explicit opt-in webcam access.
// Never invoked on page load; requires explicit user click on "Enable webcam".
import { sha256Hex } from './client.ts'

let activeStream: MediaStream | undefined
let hiddenVideo: HTMLVideoElement | undefined

export async function startWebcam(): Promise<string> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new Error(
      'Webcam API unavailable in this browser context. Choose a fixture camera to continue.',
    )
  }
  stopWebcam()
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false,
    })
    activeStream = stream
    const video = document.createElement('video')
    video.muted = true
    video.playsInline = true
    video.srcObject = stream
    await video.play()
    hiddenVideo = video
    const track = stream.getVideoTracks()[0]
    return track?.label || 'Local camera'
  } catch (err) {
    stopWebcam()
    const detail = err instanceof Error ? err.message : String(err)
    throw new Error(
      `Webcam access refused (${detail}). Choose a fixture camera to continue.`,
    )
  }
}

export function stopWebcam(): void {
  if (activeStream) {
    activeStream.getTracks().forEach(track => track.stop())
    activeStream = undefined
  }
  if (hiddenVideo) {
    hiddenVideo.srcObject = null
    hiddenVideo = undefined
  }
}

export function isWebcamActive(): boolean {
  return Boolean(activeStream && hiddenVideo && hiddenVideo.readyState >= 2)
}

export function attachWebcamToVideo(element: Element): void {
  if (typeof HTMLVideoElement === 'undefined') {
    return
  }
  if (element instanceof HTMLVideoElement && activeStream) {
    element.srcObject = activeStream
    element.play().catch(() => undefined)
  }
}

export function detachWebcamFromVideo(element: Element): void {
  if (typeof HTMLVideoElement === 'undefined') {
    return
  }
  if (element instanceof HTMLVideoElement) {
    element.srcObject = null
  }
}

/** Captures a PNG base64 frame from the opted-in webcam for companion upload. */
export async function captureWebcamPngBase64(): Promise<string | undefined> {
  if (
    !isWebcamActive() ||
    !hiddenVideo ||
    activeStream?.getVideoTracks()[0]?.readyState !== 'live'
  ) {
    throw Error('Camera frame unavailable. Retry or select a fixture camera.')
  }
  const canvas = document.createElement('canvas')
  canvas.width = hiddenVideo.videoWidth
  canvas.height = hiddenVideo.videoHeight
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return undefined
  }
  ctx.drawImage(hiddenVideo, 0, 0, canvas.width, canvas.height)
  const dataUrl = canvas.toDataURL('image/png')
  const comma = dataUrl.indexOf(',')
  return comma >= 0 ? dataUrl.slice(comma + 1) : undefined
}

/** Captures a scaled RGB frame matching browser core/image.ts dimensions. */
export function captureWebcamRgb(): Uint8Array | undefined {
  if (!isWebcamActive() || !hiddenVideo || typeof document === 'undefined') {
    return undefined
  }
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return undefined
  }
  ctx.drawImage(hiddenVideo, 0, 0, WIDTH, HEIGHT)
  const pixels = ctx.getImageData(0, 0, WIDTH, HEIGHT).data
  const out = new Uint8Array(4 + WIDTH * HEIGHT * 3)
  out[0] = WIDTH & 0xff
  out[1] = WIDTH >> 8
  out[2] = HEIGHT & 0xff
  out[3] = HEIGHT >> 8
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    out[4 + i * 3] = pixels[i * 4]
    out[4 + i * 3 + 1] = pixels[i * 4 + 1]
    out[4 + i * 3 + 2] = pixels[i * 4 + 2]
  }
  return out
}

type Scene = (ctx: CanvasRenderingContext2D, seq: number) => void

export const fixtureInputs = {
  A: {
    label: 'Garden',
    hue: 38,
    phase: 0,
    draw(ctx, seq) {
      ctx.fillStyle = '#ffd750'
      ctx.beginPath()
      ctx.arc(7 + (seq % 5), 5, 3, 0, 2 * Math.PI)
      ctx.fill()
    },
  },
  B: {
    label: 'Lakeshore',
    hue: 195,
    phase: 3,
    draw(ctx, seq) {
      ctx.fillStyle = '#6dd9f5'
      for (let x = -4; x < WIDTH; x += 8)
        ctx.fillRect(x + (seq % 4), HEIGHT - 3, 5, 1)
    },
  },
  C: {
    label: 'Market',
    hue: 14,
    phase: 6,
    draw(ctx) {
      ctx.fillStyle = '#f9dbb1'
      for (let x = 0; x < WIDTH; x += 8) ctx.fillRect(x, 0, 4, 5)
    },
  },
  D: {
    label: 'Meadow',
    hue: 105,
    phase: 9,
    draw(ctx, seq) {
      ctx.fillStyle = '#f3ffaa'
      for (let x = 0; x < WIDTH; x += 5)
        ctx.fillRect(x, HEIGHT - ((x + seq) % 4) - 1, 2, 2)
    },
  },
  E: {
    label: 'Artist lounge',
    hue: 288,
    phase: 12,
    draw(ctx, seq) {
      for (let x = 0; x < WIDTH; x += 7) {
        ctx.fillStyle = (x + seq) % 2 ? '#ff6ba9' : '#ffc852'
        ctx.fillRect(x, 2, 3, 2)
      }
    },
  },
} satisfies Record<
  'A' | 'B' | 'C' | 'D' | 'E',
  { label: string; hue: number; phase: number; draw: Scene }
>

export function fixturePng(station: keyof typeof fixtureInputs, seq: number) {
  const input = fixtureInputs[station]
  const pixels = capture(input.hue, seq + input.phase)
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw Error('Camera canvas unavailable')
  const image = ctx.createImageData(WIDTH, HEIGHT)
  for (let i = 0; i < WIDTH * HEIGHT; i++) {
    image.data.set(pixels.subarray(4 + i * 3, 7 + i * 3), i * 4)
    image.data[i * 4 + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  input.draw(ctx, seq)
  return canvas.toDataURL('image/png').split(',')[1]!
}

export async function decodeDraft(base64: string) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0))
  const bitmap = await createImageBitmap(
    new Blob([bytes], { type: 'image/png' }),
  )
  try {
    const canvas = document.createElement('canvas')
    canvas.width = WIDTH
    canvas.height = HEIGHT
    const ctx = canvas.getContext('2d')
    if (!ctx) throw Error('Thumbnail canvas unavailable')
    ctx.drawImage(bitmap, 0, 0, WIDTH, HEIGHT)
    const rgba = ctx.getImageData(0, 0, WIDTH, HEIGHT).data
    const pixels = new Uint8Array(4 + WIDTH * HEIGHT * 3)
    pixels.set([WIDTH, 0, HEIGHT, 0])
    for (let i = 0; i < WIDTH * HEIGHT; i++) {
      pixels.set(rgba.subarray(i * 4, i * 4 + 3), 4 + i * 3)
    }
    const digest = await sha256Hex(bytes)
    return {
      bytes,
      width: bitmap.width,
      height: bitmap.height,
      mime: 'image/png' as const,
      digest,
      pixels,
    }
  } finally {
    bitmap.close()
  }
}
