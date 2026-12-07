// Pure Foldkit application definitions (no Runtime.run side effects).
// Imported directly by Foldkit Story and Scene tests as well as entry.ts.
import { Schema, Stream } from 'effect'
import { Subscription } from 'foldkit'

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
