// Pure Foldkit application definitions (no Runtime.run side effects).
// Imported directly by Foldkit Story and Scene tests as well as entry.ts.
import { Effect, Schema, Stream } from 'effect'
import { Subscription } from 'foldkit'

import { browserPresence } from './presence.ts'
import { companionHeaders } from './client.ts'
import { Message } from './message.ts'
import { BoothStage, Model } from './model.ts'
import {
  createInitialModel,
  initFor,
  parseInitialRoute,
  update,
  type InitialRouteOptions,
} from './update.ts'
import { view } from './view.ts'

export {
  Model,
  Message,
  createInitialModel,
  initFor,
  parseInitialRoute,
  update,
  view,
  type InitialRouteOptions,
}

export const makeSubscriptions = (channel?: BroadcastChannel) =>
  Subscription.make<Model, Message>()(entry => ({
    expandedWindow: entry({expanded:Schema.Boolean}, {
      modelToDependencies: model => ({expanded:model.applicationExpanded}),
      dependenciesToStream: ({expanded}) => expanded && typeof window !== 'undefined'
        ? Stream.fromEventListener(window,'keydown').pipe(Stream.filter(event => event instanceof KeyboardEvent && event.key === 'Escape'), Stream.map(() => Message.DismissedApplicationWindow()))
        : Stream.empty,
    }),
    eventRoute: entry({}, {
      modelToDependencies: () => ({}),
      dependenciesToStream: () => typeof window === 'undefined' ? Stream.empty :
        Stream.fromEventListener(window, 'frame-event-route').pipe(Stream.map(() => Message.NavigatedEvent({search:location.search}))),
    }),
    albumSync: entry(
      { scope: Schema.String },
      {
        modelToDependencies: model => ({ scope: model.sessionScope }),
        dependenciesToStream: () =>
          Stream.merge(
            channel
              ? Stream.fromEventListener(channel, 'message')
              : Stream.empty,
            typeof window !== 'undefined'
              ? Stream.fromEventListener(window, 'focus')
              : Stream.empty,
          ).pipe(Stream.map(() => Message.RequestedRefreshAlbum())),
      },
    ),
    rehearsalPresence: entry(
      { scope: Schema.String, station: Schema.String, stage: Schema.Boolean, booth: Schema.Boolean },
      {
        modelToDependencies: m => ({
          scope: m.surface !== 'claim' && m.chapter._tag === 'Festival' && m.companion._tag === 'OfflineStatic' ? m.sessionScope : '',
          station: m.selectedStation, stage: m.surface === 'stage', booth: m.workspaceMode._tag === 'GuestBooth' && m.surface === 'product',
        }),
        dependenciesToStream: ({scope, station, stage, booth}) => scope ? browserPresence(scope, station, stage, booth) : Stream.empty,
      },
    ),
    festivalPresence: entry(
      { active: Schema.Boolean },
      {
        modelToDependencies: model => ({ active: model.chapter._tag === 'Festival' && model.companion._tag === 'Connected' }),
        dependenciesToStream: ({ active }) => {
          if (!active) return Stream.empty
          const displayId = crypto.randomUUID()
          return Stream.tick('5 seconds').pipe(Stream.mapEffect(() => Effect.tryPromise({
            try: async signal => {
              const response = await fetch('/api/frame/presence', { method: 'POST', signal,
                headers: { ...companionHeaders(), 'x-frame-display': displayId } })
              if (!response.ok) throw Error('Display check-in failed')
              const data = Schema.decodeUnknownSync(Schema.Struct({stations: Schema.Array(Schema.String), displays: Schema.Number, latestReceipt: Schema.optional(Schema.String)}))(await response.json())
              return Message.RefreshedPresence(data)
            },
            catch: () => Message.LostPresence(),
          }).pipe(Effect.catch(message => Effect.succeed(message)))))
        },
      },
    ),
    stageRefresh: entry(
      { connectedDisplay: Schema.Boolean },
      {
        modelToDependencies: model => ({
          connectedDisplay: model.surface === 'stage' && model.runtimeBackend._tag === 'LocalCompanion',
        }),
        dependenciesToStream: ({ connectedDisplay }) => connectedDisplay
          ? Stream.tick('2 seconds').pipe(Stream.drop(1), Stream.map(() => Message.RequestedRefreshAlbum()))
          : Stream.empty,
      },
    ),
    countdown: entry(
      { countingDown: Schema.Boolean },
      {
        modelToDependencies: model => ({
          countingDown: BoothStage.guards.CountingDown(model.boothStage),
        }),
        dependenciesToStream: ({ countingDown }) =>
          countingDown
            ? Stream.tick('1 second').pipe(
                Stream.drop(1),
                Stream.map(() => Message.TickedCountdown()),
              )
            : Stream.empty,
      },
    ),
  }))
