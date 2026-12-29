import * as Effect from 'effect/Effect'
import { PhotoStore } from '../core/services.ts'
import { keys } from '../core/booth.ts'
import { decorate } from '../core/party/decoration.ts'
import { OriginalMissing } from '../core/model.ts'
import { bindings, identity, type Scale, type Backend, type Scenario } from './bindings.ts'
import { decide, ReviewDenied, type Action, type Review } from './policy.ts'
import { saveAndRetrieve } from './workflow.ts'

export { identity, resetMemory, clearStudy } from './bindings.ts'
declare const WORKFLOW_SHA256: string
declare const FIXTURE_SHA256: string

async function hash(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

export async function run(scale: Scale, station = 'A', storage: Backend = 'device') {
  const scenario = identity(scale, station)
  const response = await fetch(new URL(/* @vite-ignore */ 'party.webp', import.meta.url))
  if (!response.ok) { throw Error('Fixture unavailable') }
  const bytes = new Uint8Array(await response.arrayBuffer())
  const digest = await hash(bytes)
  if (digest !== FIXTURE_SHA256) { throw Error('Unexpected fixture') }
  const result = await Effect.runPromise(
    saveAndRetrieve(scenario, bytes).pipe(Effect.provide(bindings(scenario, storage))),
  )
  return {
    ...scenario, ...result, storage, digest, uploadFingerprint: result.digest,
    fixture: 'party.webp', source: WORKFLOW_SHA256, symbol: 'saveAndRetrieve',
    services: ['Registry', 'PhotoStore', 'JobQueue'],
    bindings: ['FixtureRegistry', storage === 'device' ? 'DeviceStore' : 'MemoryStore', 'LocalJobQueue'],
  }
}

export type WorkflowEvidence = Awaited<ReturnType<typeof run>>

const original = Effect.fn('frame05.original')(function* ({eventId, photoId}: Scenario) {
  const store = yield* PhotoStore
  return yield* store.get(keys.original(eventId, photoId))
})

async function read(scenario: Scenario, storage: Backend) {
  return Effect.runPromise(original(scenario).pipe(Effect.provide(bindings(scenario, storage))))
}
export async function exists(scale: Scale, station = 'A', storage: Backend = 'device') {
  return (await read(identity(scale, station), storage)) !== null
}

const review = Effect.fn('frame05.review')(function* (scenario: Scenario, action: Action) {
  const {scale, eventId, photoId} = scenario
  const store = yield* PhotoStore
  if (!(yield* original(scenario))) { return yield* new OriginalMissing({photoId}) }
  const key = 'events/' + eventId + '/review/' + photoId
  const flags = yield* store.get(key)
  const current: Review = {
    favourite: flags?.[0] === 1, prepared: flags?.[1] === 1, approved: flags?.[2] === 1,
  }
  const next = yield* Effect.try({ try: () => decide(scale, current, action), catch: () => new ReviewDenied({action}) })
  if (action !== 'read') {
    yield* store.put(key, Uint8Array.of(+next.favourite, +next.prepared, +next.approved))
  }
  return next
})

export async function moderate(scale: Scale, station: string, storage: Backend, action: Action) {
  const scenario = identity(scale, station)
  const perform = () => Effect.runPromise(review(scenario, action).pipe(Effect.provide(bindings(scenario, storage))))
  return navigator.locks ? navigator.locks.request('frame05/' + scenario.photoId, perform) : perform()
}

export async function sticker(scale: Scale, station: string, storage: Backend) {
  const scenario = identity(scale, station)
  const before = await read(scenario, storage)
  if (!before) { throw new OriginalMissing({photoId: scenario.photoId}) }
  const originalDigest = await hash(before)
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(new Blob([new Uint8Array(before)], {type: 'image/webp'}))
  })
  const image = await decorate(src, 'Birthday frame', 50, 50)
  const png = Uint8Array.from(atob(image.split(',')[1]), c => c.charCodeAt(0))
  const derivativeDigest = await hash(png)
  const after = await read(scenario, storage)
  if (!after || await hash(after) !== originalDigest || derivativeDigest === originalDigest) {
    throw Error('Original verification failed')
  }
  return {image, originalDigest, derivativeDigest, verified: true}
}
