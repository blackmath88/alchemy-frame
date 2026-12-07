// Thin browser adapter for explicit opt-in webcam access.
// Never invoked on page load; requires explicit user click on "Enable webcam".
import { HEIGHT, WIDTH } from '../core/image.ts'

let activeStream: MediaStream | undefined
let hiddenVideo: HTMLVideoElement | undefined

export async function startWebcam(): Promise<string> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    typeof navigator.mediaDevices.getUserMedia !== 'function'
  ) {
    throw new Error(
      'Webcam API unavailable in this browser context. Using synthetic camera.',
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
    throw new Error(`Webcam access refused (${detail}). Synthetic camera active.`)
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
  if (!isWebcamActive() || !hiddenVideo || typeof document === 'undefined') {
    return undefined
  }
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 420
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
