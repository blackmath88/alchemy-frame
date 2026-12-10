import { apply, redeem, type Input } from './domain.ts'
import { transact } from './storage.ts'
export const runtimeLabel = 'LIVE BROWSER'
export const roleBound = false
export async function access(
  scope: string,
  persistent: boolean,
  input?: Input,
) {
  const album = await transact(
    scope,
    persistent,
    input ? album => apply(album, scope, input) : undefined,
  )
  await Promise.all(
    album.photos.map(async photo => {
      if (
        photo.original &&
        (await sha256Hex(photo.bytes)) !== photo.original.digest
      )
        throw Error('Stored original failed its SHA-256 check')
    }),
  )
  return album
}
export async function claim(
  scope: string,
  persistent: boolean,
  ticket: string,
) {
  return redeem(await access(scope, persistent), ticket)
}

const clientGrantKey = 'frame.companion.clientGrant'

export function companionAvailable(): boolean {
  return typeof document !== 'undefined' &&
    document.querySelector('meta[name="frame-runtime"]')?.getAttribute('content') === 'local-companion'
}

export function acceptClientLink() {
  if (!companionAvailable()) return
  const grant = new URLSearchParams(location.hash.slice(1)).get('grant')
  if (grant && /^[A-Za-z0-9_-]{43}$/.test(grant)) {
    sessionStorage.setItem(clientGrantKey, grant)
    history.replaceState(history.state, '', location.pathname + location.search)
  }
}

export function companionHeaders(): Record<string, string> {
  if (!companionAvailable()) return {}
  const grant = sessionStorage.getItem(clientGrantKey)
  return grant ? { authorization: 'Bearer ' + grant } : {}
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const buf = await crypto.subtle.digest('SHA-256', copy)
    const hex = Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
    return `sha256:${hex}`
  }
  throw Error('SHA-256 requires a secure browser context')
}
