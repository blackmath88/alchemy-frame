import * as Effect from 'effect/Effect'
import * as Data from 'effect/Data'
import { keys, upload } from '../core/booth.ts'
import { OriginalMissing, type Capture, type PhotoId } from '../core/model.ts'
import { PhotoStore } from '../core/services.ts'

export class OriginalConflict extends Data.TaggedError('OriginalConflict')<{photoId: PhotoId}> {}

export const saveAndRetrieve = Effect.fn('frame05.saveAndRetrieve')(
  function* (capture: Capture, bytes: Uint8Array) {
    const saved = yield* upload(capture, bytes)
    const store = yield* PhotoStore
    const key = keys.original(capture.eventId, saved.photoId)
    const original = yield* store.get(key)
    if (!original) { return yield* new OriginalMissing({photoId: saved.photoId}) }
    if (original.length !== bytes.length || !original.every((b, i) => b === bytes[i])) {
      return yield* new OriginalConflict({photoId: saved.photoId})
    }
    return { ...saved, key, verified: true as const }
  },
)
