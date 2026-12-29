import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { BoothId, EventId, StorageUnavailable, UnknownBooth, photoIdOf } from '../core/model.ts'
import { FixtureRegistry, LocalJobQueue, LocalWorld, MemoryStore } from '../core/local.ts'
import { PhotoStore } from '../core/services.ts'
import { activations, activationScope, tenants } from '../frame/worlds.ts'

export type Scale = 'birthday' | 'festival' | 'campaign'
export type Backend = 'memory' | 'device'
export function identity(scale: Scale, station = 'A') {
  const tenant = tenants.find(t => activations[t].station === station)
  const scope = scale === 'campaign' && tenant ? activationScope(tenant)
    : scale === 'birthday' && station === 'A' ? 'birthday'
    : scale === 'festival' && /^[A-E]$/.test(station) ? 'festival' : undefined
  const boothId = BoothId(station)
  if (!scope) { throw new UnknownBooth({boothId, eventId: EventId(scale)}) }
  const eventId = EventId(scope)
  return { scale, station, eventId, boothId, captureSeq: 1, photoId: photoIdOf(eventId, boothId, 1) }
}
export type Scenario = ReturnType<typeof identity>

const memory = new LocalWorld()
export function resetMemory() { memory.objects.clear() }

const database = 'frame-study-05-v1'
export async function clearStudy() {
  resetMemory()
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(database)
    request.onsuccess = () => resolve()
    request.onerror = () => reject(request.error)
  })
}

export async function transaction<A>(work: (store: IDBObjectStore, finish: (value: A) => void) => void) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(database, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('album')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  try {
    return await new Promise<A>((resolve, reject) => {
      const tx = db.transaction('album', 'readwrite')
      let result: A
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(tx.error ?? Error('Aborted'))
      work(tx.objectStore('album'), value => { result = value })
    })
  } finally { db.close() }
}

const operation = <A>(operation: 'put' | 'get' | 'list', key: string, work: () => Promise<A>) =>
  Effect.tryPromise({ try: work, catch: () => new StorageUnavailable({operation, key, cause: 'IndexedDB'}) })

export const DeviceStore = Layer.succeed(PhotoStore, {
  putIfAbsent: (key, bytes) => operation('put', key, () => transaction<boolean>((store, finish) => {
    const lookup = store.getKey(key)
    lookup.onsuccess = () => {
      if (lookup.result === undefined) { store.add(bytes, key) }
      finish(lookup.result === undefined)
    }
  })),
  put: (key, bytes) => operation('put', key, () => transaction<void>((store, finish) => {
    store.put(bytes, key)
    finish()
  })),
  get: key => operation('get', key, () => transaction<Uint8Array | null>((store, finish) => {
    const request = store.get(key)
    request.onsuccess = () => finish(request.result ?? null)
  })),
  list: prefix => operation('list', prefix, () => transaction<Array<string>>((store, finish) => {
    const request = store.getAllKeys()
    request.onsuccess = () => finish(request.result.map(String).filter(k => k.startsWith(prefix)))
  })),
})

export function bindings(scenario: Scenario, storage: Backend) {
  const {eventId, boothId, scale} = scenario
  if (storage !== 'memory' && storage !== 'device') { throw Error('Unknown storage') }
  const registry = FixtureRegistry(
    [{eventId, title: eventId, kind: scale === 'birthday' ? 'birthday' : 'festival', captions: false}],
    [{eventId, boothId, label: boothId, hue: 0}],
  )
  const store = storage === 'memory' ? MemoryStore(memory) : DeviceStore
  return Layer.mergeAll(registry, store, LocalJobQueue(new LocalWorld()))
}
