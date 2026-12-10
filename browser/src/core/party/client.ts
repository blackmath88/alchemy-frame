import { Data, Schema } from 'effect'
import { access, companionHeaders, sha256Hex } from '../../frame/client.ts'
import { transact } from '../../frame/storage.ts'
import { apply } from '../../frame/domain.ts'
import { decodeDraft } from '../../frame/webcam.ts'
import { toDataUrl } from '../image.ts'
import { defaultRecipe, eventRecipeSchema, partyFailureSchema, type EventRecipe } from './recipe.ts'

export const FailureBody = partyFailureSchema(Schema)
export class PartyRequestError extends Data.TaggedError('PartyRequestError')<typeof FailureBody.Type> {
  get message() {
    return this.error
  }
}
export const Recipe = eventRecipeSchema(Schema)
export const Photo = Schema.Struct({ id: Schema.String, approved: Schema.Boolean })
export const Event = Schema.Struct({ id: Schema.String, name: Schema.String })
const LinkRole = Schema.Literals(['join', 'wall'])
export const Link = Schema.Struct({ id: Schema.String, role: LinkRole, expires: Schema.Number })
export const Party = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  recipe: Recipe,
  photos: Schema.Array(Photo),
  links: Schema.Array(Link),
})
export type Party = typeof Party.Type
export const Invitation = Schema.Struct({ ...Link.fields, url: Schema.String, qr: Schema.String })
export const EventList = Schema.Array(Event)
const localPrefix = 'frame.birthday.recipe/'
const localScope = (id: string) => (id === 'birthday' ? 'leni-garden' : 'birthday/' + id)
const localEntry = Schema.Struct({ ...Event.fields, recipe: Recipe })
function settings(id: string) {
  const raw = localStorage.getItem(localPrefix + id)
  if (raw) return Schema.decodeUnknownSync(localEntry)(JSON.parse(raw))
  if (id === 'birthday') return { id, name: 'Leni’s birthday', recipe: defaultRecipe }
  throw Error('Birthday not found on this profile.')
}
function localEvents() {
  const events = [settings('birthday')]
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(localPrefix) && key !== localPrefix + 'birthday')
      events.push(settings(key.slice(localPrefix.length)))
  }
  return events
}

export function makePartyClient(role: 'setup' | 'join' | 'wall', event: string, connected: boolean) {
  const key = 'frame.birthday.link/' + role + '/' + event
  if (connected && role !== 'setup') {
    const invite = new URLSearchParams(location.hash.slice(1)).get('invite')
    if (invite) {
      sessionStorage.setItem(key, invite)
      history.replaceState(null, '', location.pathname + location.search)
    }
  }
  const headers = () =>
    role === 'setup'
      ? companionHeaders()
      : { authorization: 'Bearer ' + (sessionStorage.getItem(key) ?? '') }
  async function request(path: string, init: RequestInit = {}) {
    if (!connected) throw Error('Open this link from the local FRAME companion.')
    const response = await fetch('/api/frame/parties' + path, {
      ...init,
      headers: { ...headers(), ...init.headers },
      cache: 'no-store',
    })
    if (!response.ok) {
      const data = await response.json().catch(() => undefined)
      if (Schema.is(FailureBody)(data)) throw new PartyRequestError(data)
      throw Error('Party request failed (' + response.status + ').')
    }
    return response
  }
  const path = '/' + encodeURIComponent(event)
  const json = async (suffix: string, method = 'GET', body?: unknown) =>
    (
      await request(path + suffix, {
        method,
        ...(body === undefined
          ? {}
          : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
      })
    ).json()
  const scope = localScope(event)
  return {
    async verify() {
      return Schema.decodeUnknownSync(Schema.Struct({ name: Schema.String, expires: Schema.Number }))(
        await json('/invitation'),
      )
    },
    async load() {
      if (connected)
        return {
          party: Schema.decodeUnknownSync(Party)(await json('')),
          events: Schema.decodeUnknownSync(EventList)((await (await request('')).json()).events),
        }
      const party = settings(event)
      const album = await access(scope, true)
      return {
        party: {
          ...party,
          photos: album.photos.map(p => ({ id: String(p.id), approved: p.approved })),
          links: [],
        },
        events: localEvents(),
      }
    },
    async save(recipe: EventRecipe) {
      if (connected) await json('/recipe', 'PUT', { recipe })
      else localStorage.setItem(localPrefix + event, JSON.stringify({ ...settings(event), recipe }))
    },
    async next(name: string) {
      if (connected)
        return Schema.decodeUnknownSync(Schema.Struct({ id: Schema.String }))(
          await json('/next', 'POST', { name }),
        ).id
      if (!settings(event).recipe.recurring || !name.trim() || name.length > 80)
        throw Error('Choose a name up to 80 characters.')
      const id = crypto.randomUUID()
      localStorage.setItem(
        localPrefix + id,
        JSON.stringify({ id, name: name.trim(), recipe: settings(event).recipe }),
      )
      return id
    },
    async invite(kind: 'join' | 'wall') {
      return Schema.decodeUnknownSync(Invitation)(await json('/links', 'POST', { role: kind }))
    },
    async revoke(id: string) {
      await json('/links/' + encodeURIComponent(id), 'DELETE')
    },
    async plan(recipe: EventRecipe) {
      const result = Schema.decodeUnknownSync(
        Schema.Struct({
          source: Schema.String,
          resources: Schema.Array(Schema.Struct({ id: Schema.String, action: Schema.String })),
        }),
      )(await json('/plan', 'POST', { recipe }))
      return result.source === 'browser-only'
        ? 'No shared infrastructure requested.'
        : 'Native Alchemy plan · ' +
            result.resources.map(r => r.id + ' (' + r.action + ')').join(', ') +
            '. Isolated preview. Your parties reuse the companion catalog.'
    },
    async contribute(id: string, png: string, webcam: boolean) {
      const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0))
      if (connected) {
        const result = await request(path + (role === 'join' ? '/contributions/' : '/captures/') + id, {
          method: 'PUT',
          headers: { 'content-type': 'image/png', 'x-frame-input': webcam ? 'webcam' : 'local-replay' },
          body: bytes,
        })
        const receipt = await result.json()
        if (receipt.length !== bytes.length || 'sha256:' + receipt.digest !== (await sha256Hex(bytes)))
          throw Error('Original integrity check failed.')
      } else {
        const original = await decodeDraft(png)
        await transact(scope, true, album =>
          apply(album, scope, {
            action: 'capture',
            role: 'station',
            station: 'A',
            epoch: album.epoch,
            original,
            captureInput: webcam ? 'webcam' : 'local-replay',
          }),
        )
      }
    },
    async photo(id: string) {
      if (!connected) {
        const album = await access(scope, true)
        const photo = album.photos.find(
          p => p.id === id && (role !== 'wall' || (settings(event).recipe.photoWall && p.approved)),
        )
        if (!photo) throw Error('Photo unavailable.')
        return photo.original
          ? blobUrl(new Blob([new Uint8Array(photo.bytes)], { type: 'image/png' }))
          : toDataUrl(photo.bytes)
      }
      const endpoint = role === 'wall' ? '/wall/' : '/photos/'
      return blobUrl(await (await request(path + endpoint + encodeURIComponent(id))).blob())
    },
    async approve(id: string, approved: boolean) {
      if (connected) await json('/photos/' + encodeURIComponent(id), 'PUT', { approved })
      else {
        if (!settings(event).recipe.photoWall) throw Error('Enable the wall first.')
        await transact(scope, true, album => {
          const photo = album.photos.find(p => p.id === id)
          if (!photo) throw Error('Photo unavailable.')
          photo.approved = approved
          return album
        })
      }
    },
    async wall() {
      if (connected)
        return Schema.decodeUnknownSync(
          Schema.Struct({
            name: Schema.String,
            photos: Schema.Array(Schema.Struct({ id: Schema.String })),
          }),
        )(await json('/wall'))
      const party = settings(event)
      if (!party.recipe.photoWall) throw Error('This wall is closed.')
      return { name: party.name, photos: (await access(scope, true)).photos.filter(p => p.approved) }
    },
  }
}

function blobUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(Error('Could not open this photo.'))
    reader.readAsDataURL(blob)
  })
}
