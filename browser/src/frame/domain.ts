// Host-independent transaction. All accepted changes commit together on either host.
import type { CapturedSourceKind } from './model.ts'
import { Effect } from 'effect'
import { activations, campaignTenantAt } from './worlds.ts'

import {
  keys,
  upload,
  process,
  printPhoto,
  processPrint,
} from '../core/booth.ts'
import { capture, digest, WIDTH, HEIGHT } from '../core/image.ts'
import { LocalWorld, LocalLayer } from '../core/local.ts'
import { EventId, BoothId, photoIdOf, type PhotoId } from '../core/model.ts'

export const stations = ['A', 'B', 'C', 'D', 'E'] as const
export type Station = (typeof stations)[number]
export type Role = 'station' | 'visitor' | 'reviewer'
export type Action =
  | 'capture'
  | 'retry'
  | 'conflict'
  | 'prepare-review'
  | 'process'
  | 'approve'
  | 'withdraw'
  | 'revoke'
  | 'expire'
  | 'reset'
  | 'expand'
  | 'pause'
  | 'resume'
export type Photo = {
  id: PhotoId
  station: Station
  seq: number
  bytes: Uint8Array
  captureInput?: CapturedSourceKind
  original?: OriginalMetadata
  thumb?: Uint8Array
  printReceipt?: string
  ticket: string
  expires: number
  revoked: boolean
  approved: boolean
}
export interface Album {
  version: 2
  epoch: string
  expanded: boolean
  consumer: boolean
  photos: Photo[]
  receipts: string[]
}
export function fresh(): Album {
  return {
    version: 2,
    epoch: crypto.randomUUID(),
    expanded: false,
    consumer: true,
    photos: [],
    receipts: [],
  }
}
export function checked(album: Album) {
  const imageValid = (value: unknown, w: number, h: number) =>
    value instanceof Uint8Array &&
    value.length === 4 + w * h * 3 &&
    value[0] === w &&
    value[1] === 0 &&
    value[2] === h &&
    value[3] === 0
  if (
    !album ||
    ![1, 2].includes(album.version) ||
    typeof album.epoch !== 'string' ||
    typeof album.expanded !== 'boolean' ||
    typeof album.consumer !== 'boolean' ||
    !Array.isArray(album.receipts) ||
    album.receipts.length > 40 ||
    album.receipts.some(r => typeof r !== 'string') ||
    !Array.isArray(album.photos) ||
    album.photos.length > 40 ||
    album.photos.some(
      p =>
        !p ||
        !stations.includes(p.station) ||
        typeof p.id !== 'string' ||
        !Number.isSafeInteger(p.seq) ||
        p.seq < 1 ||
        typeof p.ticket !== 'string' ||
        !Number.isFinite(p.expires) ||
        typeof p.approved !== 'boolean' ||
        typeof p.revoked !== 'boolean' ||
        (p.original
          ? !validPng(p.bytes, p.original) ||
            !imageValid(p.original.pixels, WIDTH, HEIGHT)
          : !imageValid(p.bytes, WIDTH, HEIGHT)) ||
        (p.thumb !== undefined && !imageValid(p.thumb, WIDTH / 4, HEIGHT / 4)),
    )
  )
    throw Error('Invalid stored photograph')
  album.version = 2
  return album
}
export function redeem(album: Album, ticket: string) {
  const photo = album.photos.find(
    p => p.ticket === ticket && !p.revoked && p.expires > Date.now(),
  )
  if (!photo) throw Error('Ticket unavailable')
  return photo
}
export interface OriginalMetadata {
  mime: 'image/png'
  width: number
  height: number
  digest: string
  pixels: Uint8Array
}

function validPng(bytes: Uint8Array, metadata: OriginalMetadata) {
  if (
    !(bytes instanceof Uint8Array) ||
    bytes.length < 33 ||
    bytes.length > 8_000_000
  )
    return false
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return (
    metadata.mime === 'image/png' &&
    /^sha256:[a-f0-9]{64}$/.test(metadata.digest) &&
    header.getUint32(0) === 0x89504e47 &&
    header.getUint32(4) === 0x0d0a1a0a &&
    header.getUint32(12) === 0x49484452 &&
    metadata.width > 0 &&
    metadata.height > 0 &&
    header.getUint32(16) === metadata.width &&
    header.getUint32(20) === metadata.height
  )
}

export interface Input {
  captureInput?: CapturedSourceKind
  original?: OriginalMetadata & { bytes: Uint8Array }
  action: Action
  role: Role
  station: Station
  epoch: string
  id?: string
  seq?: number
}
export function apply(album: Album, scope: string, command: Input): Album {
  if (command.epoch !== album.epoch) throw Error('Session retired')
  const { action, role, station } = command
  const isCapture = ['capture', 'retry', 'conflict'].includes(action)
  if (role !== (isCapture ? 'station' : 'reviewer')) throw Error('Role refused')
  if (action === 'reset') return fresh()
  const selected = album.photos.find(p => p.id === command.id)
  const campaignTenant = campaignTenantAt(scope)
  if (campaignTenant && (station !== activations[campaignTenant].station || (selected && selected.station !== station))) {
    throw Error('Station is outside this activation')
  }
  const event = EventId(scope)
  const booth = BoothId(station)
  const hue = 38 + stations.indexOf(station) * 58
  const world = new LocalWorld()
  world.events.push({
    eventId: event,
    title: scope,
    kind: 'festival',
    captions: false,
  })
  world.booths.push({ eventId: event, boothId: booth, label: station, hue })
  let receipt: string
  if (isCapture) {
    if (!stations.includes(station) || (station === 'E' && !album.expanded))
      throw Error('Station unavailable')
    const seq =
      command.seq ??
      Math.max(
        0,
        ...album.photos.filter(p => p.station === station).map(p => p.seq),
      ) + 1
    if (!Number.isSafeInteger(seq) || seq < 1 || seq > 100000)
      throw Error('Invalid sequence')
    const id = photoIdOf(event, booth, seq)
    const existing = album.photos.find(p => p.id === id)
    const bytes =
      command.original?.bytes ??
      (action === 'retry' && existing
        ? existing.bytes
        : capture(hue + (action === 'conflict' ? 30 : 0), seq))
    if (command.original && !validPng(bytes, command.original))
      throw Error('Invalid PNG original')
    if (
      existing &&
      (bytes.length !== existing.bytes.length ||
        existing.bytes.some((b, i) => b !== bytes[i]))
    )
      throw Error('Conflicting capture bytes')
    if (existing) world.objects.set(keys.original(event, id), existing.bytes)
    else if (album.photos.length >= 40)
      throw Error('Album full. Reset to start again.')
    const result = Effect.runSync(
      upload({ eventId: event, boothId: booth, captureSeq: seq }, bytes).pipe(
        Effect.provide(LocalLayer(world)),
      ),
    )
    if (!existing)
      album.photos.push({
        id,
        station,
        seq,
        bytes,
        ...(command.captureInput ? {captureInput: command.captureInput} : {}),
        ...(command.original
          ? {
              original: {
                mime: command.original.mime,
                width: command.original.width,
                height: command.original.height,
                digest: command.original.digest,
                pixels: command.original.pixels,
              },
            }
          : {}),
        ticket: crypto.randomUUID(),
        expires: Date.now() + 3600000,
        approved: false,
        revoked: false,
      })
    receipt = result.status + ' · ' + id + ' · ' + result.digest
  } else if (action === 'expand') {
    album.expanded = true
    receipt = 'Artist lounge registered'
  } else if (action === 'pause' || action === 'resume') {
    album.consumer = action === 'resume'
    receipt = 'Print consumer ' + (album.consumer ? 'ready' : 'paused')
  } else if (action === 'process' || action === 'prepare-review') {
    if (action === 'prepare-review' && (!selected || selected.station !== 'E' || campaignTenant))
      throw Error('Select an artist photograph for review')
    if (action === 'process' && !album.consumer)
      throw Error('Print consumer unavailable · queue retained')
    const photo = selected ?? album.photos.find(p => !p.thumb)
    if (!photo) throw Error('Queue empty')
    world.objects.set(
      keys.original(event, photo.id),
      photo.original?.pixels ?? photo.bytes,
    )
    Effect.runSync(
      process({ eventId: event, photoId: photo.id, kind: 'thumbnail' }).pipe(
        Effect.provide(LocalLayer(world)),
      ),
    )
    photo.thumb = world.objects.get(keys.thumbnail(event, photo.id))!
    if (action === 'prepare-review') {
      receipt = 'Prepared artist preview · ' + photo.id + ' · thumbnail ' + digest(photo.thumb)
    } else {
      world.objects.set(keys.original(event, photo.id), photo.bytes)
      const layer = LocalLayer(world)
      Effect.runSync(printPhoto(event, photo.id, 1).pipe(Effect.provide(layer)))
      const completed = Effect.runSync(
        processPrint(world.prints[0]).pipe(Effect.provide(layer)),
      )
      photo.printReceipt = new TextDecoder().decode(
        world.objects.get(keys.print(event, completed.printId)),
      )
      receipt =
        'Digital print completed · ' +
        completed.printId +
        ' · thumbnail ' +
        digest(photo.thumb)
    }
  } else {
    if (!selected) throw Error('Choose a capture')
    if (action === 'approve' && !campaignTenant && (selected.station !== 'E' || !selected.thumb))
      throw Error('Only a processed artist capture can reach the stage')
    if (action === 'approve' || action === 'withdraw')
      selected.approved = action === 'approve'
    else if (action === 'expire') selected.expires = 0
    else if (action === 'revoke') selected.revoked = true
    else throw Error('Unknown operation')
    receipt = action + ' · ' + selected.id
  }
  album.receipts = [receipt, ...album.receipts].slice(0, 40)
  return album
}
