import { checked, fresh, type Album } from './domain.ts'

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
        const album = checked(request.result ?? fresh())
        next = change ? change(album) : album
        if (change || !request.result) store.put(next, key)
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
