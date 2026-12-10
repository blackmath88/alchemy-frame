import { Effect, Stream } from 'effect'
import { Message } from './message.ts'

type CheckIn = { id: string; station: string; display: boolean; seen: number }

// Each browser tab announces only its booth or stage. The private companion
// separately derives its roster from authenticated requests.
export function browserPresence(scope: string, station: string, display: boolean, booth: boolean) {
  if (typeof BroadcastChannel === 'undefined') return Stream.empty
  return Stream.unwrap(Effect.acquireRelease(
    Effect.sync(() => {
      const channel = new BroadcastChannel('frame-presence/' + scope)
      const id = crypto.randomUUID()
      const peers = new Map<string, CheckIn>()
      channel.onmessage = ({ data }) => {
        if (!data || typeof data.id !== 'string' || typeof data.display !== 'boolean') return
        if (!data.display && !/^[A-E]$/.test(data.station)) return
        peers.set(data.id, {id: data.id, station: data.station, display: data.display, seen: Date.now()})
      }
      return { id, channel, peers }
    }),
    ({channel}) => Effect.sync(() => channel.close()),
  ).pipe(Effect.map(({ id, channel, peers }) => Stream.tick('3 seconds').pipe(Stream.map(() => {
    const now = Date.now()
    if (display || booth) {
      const self = {id, station, display, seen: now}
      peers.set(id, self)
      channel.postMessage(self)
    }
    for (const [key, entry] of peers) if (now - entry.seen > 20000) peers.delete(key)
    const active = [...peers.values()]
    return Message.RefreshedPresence({
      stations: active.filter(p => !p.display).map(p => p.station),
      displays: active.filter(p => p.display).length,
    })
  })))))
}
