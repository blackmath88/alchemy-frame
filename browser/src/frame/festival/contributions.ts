import { apply, redeem, type Photo } from '../domain.ts'
import { transact } from '../storage.ts'
import { decodeDraft } from '../webcam.ts'
import { asDataUrl, programFor } from './publication.ts'

// Same-profile rehearsal seam. Companion contribution grants are a separate authority.
type GuestPhoto = Photo & { guestSubmissionFrom?: string }
export async function contribute(scope: string, ticket: string, file: File) {
  if (!programFor(scope).contributions)
    throw Error('Guest contributions are closed.')
  if (file.size < 33 || file.size > 8_000_000)
    throw Error('Choose a PNG up to 8 MB.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const header = new DataView(bytes.buffer)
  if (
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(4) !== 0x0d0a1a0a ||
    header.getUint32(12) !== 0x49484452 ||
    header.getUint32(16) * header.getUint32(20) > 20_000_000
  ) {
    throw Error('Choose a PNG image up to 20 megapixels.')
  }
  const original = await decodeDraft(
    asDataUrl(bytes, 'image/png').split(',')[1]!,
  )
  await transact(scope, true, (album) => {
    const source: GuestPhoto = redeem(album, ticket)
    if (source.guestSubmissionFrom)
      throw Error('Use the ticket from your booth.')
    const alreadyReceived = (album.photos as GuestPhoto[]).some(
      (photo) =>
        photo.guestSubmissionFrom === source.id &&
        photo.original?.digest === original.digest,
    )
    if (alreadyReceived) return album
    if (!album.expanded)
      throw Error('The organiser must open the festival review booth first.')
    const next = apply(album, scope, {
      action: 'capture',
      role: 'station',
      station: 'E',
      epoch: album.epoch,
      original,
    })
    const submitted: GuestPhoto = next.photos.at(-1)!
    submitted.guestSubmissionFrom = source.id
    next.receipts = [
      'Guest contribution received for review · ' + submitted.id,
      ...next.receipts,
    ].slice(0, 40)
    return next
  })
  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel('frame/' + scope)
    channel.postMessage('contributed')
    channel.close()
  }
}
