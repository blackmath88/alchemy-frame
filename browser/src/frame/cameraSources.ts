import { Context, Data, Effect, Layer, Schema } from 'effect'
import { captureWebcamPngBase64 } from './webcam.ts'

export const ScenicId = Schema.Literals(['birthday', 'A', 'B', 'C', 'D', 'E'])
export type ScenicId = typeof ScenicId.Type

const replay = (label: string, file: string) =>
  ({kind: 'local-replay', preview: 'in-booth', capture: true, label, file}) as const

export const scenicSources = {
  birthday: replay('Rose garden', 'garden'),
  A: replay('Country road', 'gate'),
  B: replay('Alpine meadow', 'lakeshore'),
  C: replay('Pine picnic grounds', 'market'),
  D: replay('Lakeside sunrise', 'meadow'),
  E: replay('City rooftops at dusk', 'lounge'),
} satisfies Record<ScenicId, ReturnType<typeof replay>>

export const publicScenicPreview = {
  label: 'Rome skyline', kind: 'live-external', preview: 'provider-player', capture: false,
  url: 'https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/roma-skyline.html',
} as const

export const webcamSource = {kind: 'local-webcam', preview: 'in-booth', capture: true} as const
export const generatedSource = {kind: 'generated', preview: 'in-booth', capture: true} as const

export const scenicPoster = (id: ScenicId) => './scenery/' + scenicSources[id].file + '.jpg'

/** The Foldkit Mount owns one decoder. Station overview stills use only the JPEG poster. */
export function mountScenicReplay(element: Element, id: ScenicId): () => void {
  if (!(element instanceof HTMLVideoElement)) return () => {}
  const video = element
  video.dataset.scenicSource = id
  video.dataset.playback = 'loading'
  video.muted = true
  video.playsInline = true
  video.loop = true
  video.poster = scenicPoster(id)
  video.preload = 'none'
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  let disposed = false
  const failed = () => {
    if (!disposed) {
      video.dataset.playback = 'failed'
      video.poster = scenicPoster(id)
    }
  }
  const decoded = () => {
    video.removeAttribute('poster')
    if (video.paused) video.dataset.playback = 'paused'
  }
  const playing = () => { video.dataset.playback = 'playing' }
  const paused = () => {
    if (!disposed && video.dataset.playback !== 'failed') video.dataset.playback = 'paused'
  }
  const sync = () => {
    if (disposed) return
    if (!visible || document.hidden) { video.pause(); return }
    if (!video.hasAttribute('src')) {
      video.src = './scenery/' + scenicSources[id].file + '.mp4'
      video.preload = 'auto'
      video.load()
    }
    if (reducedMotion.matches) {
      video.pause()
      return
    }
    void video.play().catch((error: unknown) => {
      if (!(error instanceof DOMException && error.name === 'AbortError')) failed()
    })
  }
  const observer = new IntersectionObserver(entries => {
    visible = entries.some(entry => entry.isIntersecting)
    sync()
  })
  video.addEventListener('loadeddata', decoded)
  video.addEventListener('error', failed)
  video.addEventListener('playing', playing)
  video.addEventListener('pause', paused)
  observer.observe(video)
  reducedMotion.addEventListener('change', sync)
  document.addEventListener('visibilitychange', sync)

  return () => {
    disposed = true
    observer.disconnect()
    document.removeEventListener('visibilitychange', sync)
    reducedMotion.removeEventListener('change', sync)
    video.removeEventListener('loadeddata', decoded)
    video.removeEventListener('playing', playing)
    video.removeEventListener('error', failed)
    video.removeEventListener('pause', paused)
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
}

export class CameraUnavailable extends Data.TaggedError('CameraUnavailable')<{readonly reason: string}> {}

export class CaptureInput extends Context.Service<CaptureInput, {
  readonly framePng: Effect.Effect<string, CameraUnavailable>
}>()('FRAME/CaptureInput') {}

export type BoothInput =
  | {kind: 'local-replay'; source: ScenicId}
  | {kind: 'local-webcam'}
  | {kind: 'generated'}

/** All capture-capable adapters return original PNG bytes. A provider player has no capture Layer. */
export function captureInputLayer(input: BoothInput) {
  return Layer.succeed(CaptureInput, { framePng: Effect.tryPromise({
    try: async () => {
      if (input.kind === 'local-webcam') {
        const png = await captureWebcamPngBase64()
        if (!png) throw Error('Webcam frame unavailable.')
        return png
      }
      if (input.kind === 'generated') {
        const frame = document.querySelector<HTMLImageElement>('.fixture-feed img')
        if (!frame?.complete || !frame.naturalWidth || !frame.src.startsWith('data:image/png;base64,'))
          throw Error('Generated camera frame unavailable. Please retry.')
        return frame.src.slice('data:image/png;base64,'.length)
      }
      const video = document.querySelector<HTMLVideoElement>('#booth-display video[data-scenic-source]')
      if (!video || video.dataset.scenicSource !== input.source || video.dataset.playback === 'failed' || video.error || video.readyState < 2 || !video.videoWidth)
        throw Error('Scenic replay unavailable. Retry when the video is ready or choose Enable webcam.')
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const ctx = canvas.getContext('2d')
      if (!ctx) throw Error('Camera canvas unavailable.')
      ctx.drawImage(video, 0, 0)
      return canvas.toDataURL('image/png').slice('data:image/png;base64,'.length)
    },
    catch: error => new CameraUnavailable({reason: error instanceof Error ? error.message : String(error)}),
  }) })
}
