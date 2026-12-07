import { checked, fresh, type Album } from './domain.ts'

import { activations, activationScope, tenants } from './worlds.ts'

export async function readCampaignCounts() {
  const db = await open()
  const store = db.transaction('albums').objectStore('albums')
  return Promise.all(tenants.map(tenant => new Promise<{ tenant: string, saved: number, approved: number, exampleSeq: number }>((resolve, reject) => {
    const request = store.get(['counts', activationScope(tenant)])
    request.onsuccess = () => resolve({ tenant: activations[tenant].title, saved: request.result?.saved ?? 0, approved: request.result?.approved ?? 0, exampleSeq: request.result?.exampleSeq ?? 0 })
    request.onerror = () => reject(request.error)
  })))
}

let database: Promise<IDBDatabase> | undefined
function open() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('alchemy-gallery/frame/v1', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('albums')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => resolve(request.result)
  }).catch(error => {
    database = undefined
    throw error
  }))
}
const memory = new Map<string, Album>()
export async function transact(
  key: string,
  persistent: boolean,
  change?: (album: Album) => Album,
): Promise<Album> {
  if (!persistent) {
    const album = structuredClone(memory.get(key) ?? fresh())
    const next = change ? change(album) : album
    memory.set(key, next)
    return next
  }
  const db = await open()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('albums', 'readwrite')
    const store = tx.objectStore('albums')
    const request = store.get(key)
    let next: Album
    request.onsuccess = () => {
      try {
        const upgrade = request.result?.version !== 2
        const album = checked(request.result ?? fresh())
        next = change ? change(album) : album
        if (change || upgrade) {
          store.put(next, key)
          if (tenants.some(tenant => activationScope(tenant) === key)) {
            store.put({ saved: next.photos.length, approved: next.photos.filter(photo => photo.approved).length, exampleSeq: next.photos.filter(photo => photo.approved).at(-1)?.seq ?? 0 }, ['counts', key])
          }
        }
      } catch (error) {
        tx.abort()
        reject(error)
      }
    }
    tx.oncomplete = () => resolve(next)
    tx.onabort = () => reject(tx.error ?? Error('Storage write aborted'))
    tx.onerror = () => reject(tx.error)
  })
}

export async function exportOriginal(photoId: string, imageDataUrl: string) {
  const picker = (
    window as Window & {
      showDirectoryPicker?: (options: {
        mode: string
      }) => Promise<FileSystemDirectoryHandle>
    }
  ).showDirectoryPicker
  if (!picker)
    throw Error('Folder selection unavailable in this browser. Use Download.')
  const folder = await picker.call(window, { mode: 'readwrite' })
  const match = /^data:image\/(png|bmp);base64,(.+)$/.exec(imageDataUrl)
  if (!match) throw Error('Original unavailable for export')
  const filename =
    photoId.replace(/[^a-zA-Z0-9_.-]/g, '_') +
    '-' +
    crypto.randomUUID() +
    '.' +
    match[1]
  const file = await folder.getFileHandle(filename, { create: true })
  const writer = await file.createWritable()
  try {
    await writer.write(Uint8Array.from(atob(match[2]!), c => c.charCodeAt(0)))
    await writer.close()
  } catch (error) {
    await writer.abort().catch(() => undefined)
    throw error
  }
  return filename
}
