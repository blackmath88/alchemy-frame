import { Context, Effect, Layer, Schema } from 'effect'
import { digest, toDataUrl } from '../../core/image.ts'
import { access, companionHeaders, sha256Hex } from '../client.ts'
import { StationLiteral } from '../model.ts'

export const PublishedPhoto = Schema.Struct({
  station: StationLiteral,
  id: Schema.String,
  digest: Schema.String,
  image: Schema.String,
})
export type PublishedPhoto = typeof PublishedPhoto.Type

export const programs = {
  lakeside: {
    title: 'Lakeside Festival',
    web: true,
    app: true,
    export: true,
    overlay: true,
    merch: true,
    contributions: true,
  },
  acoustic: {
    title: 'Acoustic Gathering',
    web: true,
    app: false,
    export: false,
    overlay: false,
    merch: false,
    contributions: false,
  },
}
export function programFor(scope: string) {
  return scope === 'lakeside-acoustic-gathering'
    ? programs.acoustic
    : programs.lakeside
}
export class FeedUnavailable extends Schema.TaggedError<FeedUnavailable>()(
  'FeedUnavailable',
  { reason: Schema.String },
) {}
export class StageDisplay extends Context.Service<
  StageDisplay,
  {
    readonly approvedPhotos: Effect.Effect<
      ReadonlyArray<PublishedPhoto>,
      FeedUnavailable
    >
  }
>()('frame/StageDisplay') {}

const Rows = Schema.Array(
  Schema.Struct({
    station: StationLiteral,
    id: Schema.String,
    digest: Schema.String,
  }),
)
export function asDataUrl(bytes: Uint8Array, mime: string) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return 'data:' + mime + ';base64,' + btoa(binary)
}
export function publicationLayer(scope: string, companion: boolean) {
  const cache = new Map<string, string>()
  async function companionFeed(signal: AbortSignal) {
    if (scope !== 'lakeside-practice')
      throw Error('This companion hosts Lakeside Festival.')
    const headers = companionHeaders()
    const get = async (path: string) => {
      const response = await fetch(path, {
        signal,
        headers,
        cache: 'no-store',
        redirect: 'error',
      })
      if (!response.ok)
        throw Error(
          response.status === 403
            ? 'Open the display link issued by this companion.'
            : 'The approved feed is unavailable.',
        )
      return response
    }
    const rows = Schema.decodeUnknownSync(Rows)(
      await (await get('/festival/feed')).json(),
    )
    const photos: PublishedPhoto[] = []
    for (const row of rows) {
      const digest = 'sha256:' + row.digest
      let image = cache.get(digest)
      if (!image) {
        const bytes = new Uint8Array(
          await (
            await get(
              '/api/frame/photo/festival/' +
                row.station +
                '/' +
                encodeURIComponent(row.id),
            )
          ).arrayBuffer(),
        )
        if ((await sha256Hex(bytes)) !== digest)
          throw Error('The published photograph failed its digest check.')
        image = asDataUrl(bytes, bytes[0] === 0x42 ? 'image/bmp' : 'image/png')
      }
      photos.push({ ...row, digest, image })
    }
    cache.clear()
    for (const photo of photos) cache.set(photo.digest, photo.image)
    return photos
  }
  return Layer.succeed(StageDisplay, {
    approvedPhotos: Effect.tryPromise({
      try: async (signal) => {
        if (companion) return companionFeed(signal)
        const album = await access(scope, true)
        return album.photos
          .filter((p) => p.approved)
          .map((p) => ({
            id: p.id,
            station: p.station,
            digest: p.original?.digest ?? digest(p.bytes),
            image: p.original
              ? asDataUrl(p.bytes, p.original.mime)
              : toDataUrl(p.bytes),
          }))
      },
      catch: (error) => {
        cache.clear()
        return new FeedUnavailable({
          reason: error instanceof Error ? error.message : 'Feed unavailable',
        })
      },
    }),
  })
}
export const readApproved = Effect.gen(function* () {
  return yield* (yield* StageDisplay).approvedPhotos
})
export function photoKey(p: PublishedPhoto) {
  return p.station + '/' + p.id
}
