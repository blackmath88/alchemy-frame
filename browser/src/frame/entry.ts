import { Effect, Schema, Stream } from 'effect'
import { Command, Runtime, Subscription, type Update } from 'foldkit'
import type { HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'

import { toDataUrl, digest } from '../core/image.ts'
import { access, claim, runtimeLabel, roleBound } from './client.ts'
import {
  stations,
  type Input,
  type Action,
  type Album,
  type Role,
  type Station,
} from './domain.ts'
import '../style.css'

const route = new URLSearchParams(location.search)
const mode = route.get('mode') || 'birthday'
const birthday = mode === 'birthday'
const scope = birthday
  ? 'leni-garden'
  : 'lakeside-' + (route.get('session') || 'practice').slice(0, 48)
const surface = route.get('view') || 'booth'
const station = stations.find(s => s === route.get('station')) ?? 'A'
const persistent = !birthday || route.get('store') === 'device'
const channel =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('frame/' + scope)
    : undefined
addEventListener('pagehide', () => channel?.close(), { once: true })
const href = (changes: Record<string, string>) => {
  const query = new URLSearchParams(route)
  for (const [name, value] of Object.entries(changes)) query.set(name, value)
  return '?' + query.toString()
}
const Model = Schema.Struct({
  album: Schema.Unknown,
  status: Schema.String,
  ticket: Schema.String,
  image: Schema.String,
  role: Schema.String,
  busy: Schema.Boolean,
})
type Model = typeof Model.Type
const Message = defineMessageUnion({
  Refresh: {},
  Received: { album: Schema.Unknown, status: Schema.String },
  Failed: { status: Schema.String },
  Clicked: { action: Schema.String, id: Schema.String },
  Typed: { value: Schema.String },
  Redeemed: { image: Schema.String, status: Schema.String },
  Claim: {},
  Role: { role: Schema.String },
})
type Message = typeof Message.Type
const notifyFailure = (e: unknown) =>
  Message.Failed({ status: e instanceof Error ? e.message : String(e) })
const Access = Command.define('AccessAlbum', {
  args: { input: Schema.Unknown },
  messages: [Message.Received, Message.Failed],
  execute: ({ input }) =>
    Effect.tryPromise({
      try: async () => {
        const album = await access(
          scope,
          persistent,
          input as Input | undefined,
        )
        if (input) channel?.postMessage('changed')
        return Message.Received({
          album,
          status: input ? album.receipts[0] || 'Session reset' : '',
        })
      },
      catch: notifyFailure,
    }).pipe(Effect.catch(e => Effect.succeed(e))),
})
const Claim = Command.define('ReadTicket', {
  args: { ticket: Schema.String },
  messages: [Message.Redeemed, Message.Failed],
  execute: ({ ticket }) =>
    Effect.tryPromise({
      try: async () => {
        const photo = await claim(scope, persistent, ticket.trim())
        return Message.Redeemed({
          image: toDataUrl(photo.bytes),
          status: 'Original retrieved · ' + digest(photo.bytes),
        })
      },
      catch: notifyFailure,
    }).pipe(Effect.catch(e => Effect.succeed(e))),
})
const refresh = () => Access({ input: null })
const init: Runtime.ApplicationInit<Model, Message> = () => ({
  model: {
    album: null,
    status: 'Opening album…',
    ticket: '',
    image: '',
    role: surface === 'operations' ? 'reviewer' : 'station',
    busy: true,
  },
  commands: [refresh()],
})
const update = (m: Model, msg: Message) =>
  Message.match<Update.Return<Model, Message>>(msg, {
    Refresh: () => ({ model: m, commands: [refresh()] }),
    Received: ({ album, status }) => ({
      model: {
        ...m,
        album,
        status: status || (m.busy ? 'Ready' : m.status),
        busy: false,
        image: status ? '' : m.image,
      },
    }),
    Failed: ({ status }) => ({
      model: { ...m, status, busy: false, image: '' },
    }),
    Clicked: ({ action, id }) => {
      const a = m.album as Album
      const target = a.photos.find(p => p.id === id)
      const input: Input = {
        action: action as Action,
        epoch: a.epoch,
        role: m.role as Role,
        station,
        id,
        seq:
          action === 'capture'
            ? 1 +
              Math.max(
                0,
                ...a.photos.filter(p => p.station === station).map(p => p.seq),
              )
            : target?.seq,
      }
      return { model: { ...m, busy: true }, commands: [Access({ input })] }
    },
    Typed: ({ value }) => ({ model: { ...m, ticket: value, image: '' } }),
    Redeemed: ({ image, status }) => ({
      model: { ...m, image, status, busy: false },
    }),
    Claim: () => ({
      model: { ...m, busy: true },
      commands: [Claim({ ticket: m.ticket })],
    }),
    Role: ({ role }) => ({ model: { ...m, role } }),
  })
const subscriptions = Subscription.make<Model, Message>()(entry => ({
  changes: entry(
    {},
    {
      modelToDependencies: () => ({}),
      dependenciesToStream: () =>
        Stream.merge(
          channel ? Stream.fromEventListener(channel, 'message') : Stream.empty,
          roleBound
            ? Stream.tick('2 seconds')
            : Stream.fromEventListener(window, 'focus'),
        ).pipe(Stream.map(() => Message.Refresh())),
    },
  ),
}))
const view = (m: Model, h: HtmlBuilder<Message>) => {
  const a = m.album as Album | null
  const link = (label: string, url: string) => h.a([h.Href(url)], [label])
  const btn = (label: string, action: Action, id = '') =>
    h.button(
      [h.Disabled(m.busy || !a), h.OnClick(Message.Clicked({ action, id }))],
      [label],
    )
  const last = a?.photos.filter(p => p.station === station).at(-1)
  const img = (data: string, label: string) =>
    h.img([h.Src(data), h.Alt(label), h.Class('print')])
  return {
    title: 'FRAME · ' + (birthday ? 'Birthday' : 'Lakeside festival'),
    body: h.main(
      [h.Class('frame cabinet')],
      [
        roleBound
          ? h.empty
          : h.nav(
              [h.AriaLabel('Product chapters')],
              [
                link('FRAME', './'),
                link('Birthday', '?mode=birthday'),
                link('Festival', '?mode=festival'),
                link('Global · Cola Coca', '?mode=vision'),
              ],
            ),
        h.p([], ['FRAME · Infrastructure for experiences']),
        h.h1(
          [],
          [
            birthday
              ? 'Leni’s garden party'
              : mode === 'vision'
                ? 'Cola Coca recipes'
                : 'Lakeside festival',
          ],
        ),
        mode === 'vision'
          ? h.section(
              [],
              [
                h.p(
                  [],
                  [
                    'CONCEPT · A campaign could reuse a capture activity with different rules.',
                  ],
                ),
                ...[
                  'Music · performer approval before the stage display',
                  'Sports · team entry and a timed judging window',
                  'Retail · customer opt-in before a store display',
                ].map(text => h.p([], [text])),
              ],
            )
          : h.section(
              [],
              [
                h.img([
                  h.Src(birthday ? 'garden.svg' : 'grounds.svg'),
                  h.Class('scene'),
                  h.Alt(
                    birthday
                      ? 'Illustrated garden camera setting'
                      : 'Festival grounds with five station locations',
                  ),
                ]),
                h.p(
                  [],
                  [
                    runtimeLabel +
                      ' · ' +
                      (roleBound
                        ? 'Local Worker'
                        : persistent
                          ? 'IndexedDB'
                          : 'Memory') +
                      (roleBound
                        ? ' · scoped test session'
                        : ' · synthetic roles'),
                  ],
                ),
                birthday
                  ? h.nav(
                      [],
                      [
                        link('Memory album', '?mode=birthday'),
                        link('Device album', '?mode=birthday&store=device'),
                      ],
                    )
                  : h.nav(
                      [],
                      [
                        ...['booth', 'claim', 'stage', 'operations'].map(v =>
                          link(
                            v[0].toUpperCase() + v.slice(1),
                            href({ view: v }),
                          ),
                        ),
                        roleBound || !a
                          ? h.empty
                          : link(
                              'New festival session',
                              '?mode=festival&session=' + a.epoch,
                            ),
                      ],
                    ),
                h.pre([h.Role('status')], [m.status]),
                !a
                  ? h.empty
                  : surface === 'claim' && !birthday
                    ? h.section(
                        [],
                        [
                          h.label(
                            [],
                            [
                              'Claim ticket',
                              h.input([
                                h.Value(m.ticket),
                                h.OnInput(value => Message.Typed({ value })),
                              ]),
                            ],
                          ),
                          h.button(
                            [h.OnClick(Message.Claim())],
                            ['Retrieve original'],
                          ),
                          m.image ? img(m.image, 'Claimed original') : h.empty,
                        ],
                      )
                    : surface === 'stage' && !birthday
                      ? h.section(
                          [],
                          [
                            h.h2([], ['Stage display']),
                            ...a.photos
                              .filter(p => p.approved)
                              .map(p => img(toDataUrl(p.bytes), p.id)),
                            a.photos.some(p => p.approved)
                              ? h.empty
                              : h.p(
                                  [],
                                  ['Awaiting an approved artist capture.'],
                                ),
                          ],
                        )
                      : surface === 'operations' && !birthday
                        ? h.section(
                            [],
                            [
                              h.h2([], ['Operations desk']),
                              ...(roleBound ? [] : ['reviewer', 'visitor']).map(
                                role =>
                                  h.button(
                                    [
                                      h.AriaPressed(
                                        m.role === role ? 'true' : 'false',
                                      ),
                                      h.OnClick(Message.Role({ role })),
                                    ],
                                    [role],
                                  ),
                              ),
                              btn('Register artist lounge', 'expand'),
                              btn('Process next print', 'process'),
                              btn(
                                a.consumer
                                  ? 'Pause consumer'
                                  : 'Resume consumer',
                                a.consumer ? 'pause' : 'resume',
                              ),
                              ...a.photos.map(p =>
                                h.article(
                                  [h.Class('bench')],
                                  [
                                    h.h3([], [p.station + ' · ' + p.seq]),
                                    h.p(
                                      [],
                                      [
                                        p.thumb
                                          ? 'Digital print complete'
                                          : 'Queued',
                                      ],
                                    ),
                                    p.thumb
                                      ? img(
                                          toDataUrl(p.thumb),
                                          'Processed thumbnail',
                                        )
                                      : h.empty,
                                    btn('Approve', 'approve', p.id),
                                    btn('Withdraw', 'withdraw', p.id),
                                    btn('Revoke ticket', 'revoke', p.id),
                                    btn('Expire ticket', 'expire', p.id),
                                  ],
                                ),
                              ),
                              btn('Reset festival', 'reset'),
                            ],
                          )
                        : h.section(
                            [],
                            [
                              birthday
                                ? h.empty
                                : h.nav(
                                    [],
                                    stations
                                      .slice(0, a.expanded ? 5 : 4)
                                      .map(s =>
                                        link(
                                          'Station ' + s,
                                          href({ station: s }),
                                        ),
                                      ),
                                  ),
                              h.h2(
                                [],
                                [
                                  birthday
                                    ? 'Garden camera'
                                    : 'Station ' + station,
                                ],
                              ),
                              btn('Capture photograph', 'capture'),
                              last
                                ? h.article(
                                    [],
                                    [
                                      img(
                                        toDataUrl(last.bytes),
                                        'Captured original',
                                      ),
                                      h.p(
                                        [],
                                        [last.id + ' · ' + digest(last.bytes)],
                                      ),
                                      h.a(
                                        [
                                          h.Href(toDataUrl(last.bytes)),
                                          h.Attribute('download', 'frame.bmp'),
                                        ],
                                        ['Download original'],
                                      ),
                                      h.details(
                                        [],
                                        [
                                          h.summary([], ['Show claim ticket']),
                                          h.p(
                                            [],
                                            ['Claim ticket · ' + last.ticket],
                                          ),
                                        ],
                                      ),
                                      btn('Retry capture', 'retry', last.id),
                                      btn(
                                        'Try conflicting bytes',
                                        'conflict',
                                        last.id,
                                      ),
                                    ],
                                  )
                                : h.p([], ['The album is empty.']),
                              birthday
                                ? h.button(
                                    [
                                      h.OnClick(
                                        Message.Role({
                                          role:
                                            m.role === 'reviewer'
                                              ? 'station'
                                              : 'reviewer',
                                        }),
                                      ),
                                    ],
                                    [
                                      m.role === 'reviewer'
                                        ? 'Return to camera'
                                        : 'Manage album',
                                    ],
                                  )
                                : h.empty,
                              birthday && m.role === 'reviewer'
                                ? btn('Reset album', 'reset')
                                : h.empty,
                            ],
                          ),
                h.details(
                  [],
                  [
                    h.summary([], ['Inspect architecture']),
                    h.p(
                      [],
                      [
                        roleBound
                          ? 'The local Worker commits the album and receipts in one SQLite transaction.'
                          : persistent
                            ? 'A read/write transaction commits the photo and receipt together. Tabs refresh from the same album.'
                            : 'This page owns the original bytes. Reloading releases them.',
                      ],
                    ),
                    h.pre(
                      [],
                      [a?.receipts.join('\n') || 'No operations recorded.'],
                    ),
                    roleBound
                      ? h.empty
                      : link(
                          'Recorded local comparison',
                          './evidence/v1/native-comparison.json',
                        ),
                  ],
                ),
              ],
            ),
      ],
    ),
  }
}
Runtime.run(
  Runtime.makeApplication({
    Model,
    init,
    update,
    view,
    subscriptions,
    devTools: false,
    container: document.getElementById('root'),
  }),
)
