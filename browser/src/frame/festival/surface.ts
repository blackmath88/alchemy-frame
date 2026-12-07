import { Effect, Schema, Stream } from 'effect'
import { Command, Runtime, Subscription, type Update } from 'foldkit'
import type { HtmlBuilder } from 'foldkit/html'
import { defineMessageUnion } from 'foldkit/message'
import { contribute } from './contributions.ts'
import { festivalOverlay, shirtPreview } from './derivatives.ts'
import { links, networkModes } from './network.ts'
import {
  photoKey,
  programFor,
  programs,
  publicationLayer,
  PublishedPhoto,
  readApproved,
} from './publication.ts'
import './surfaces.css'

const Model = Schema.Struct({
  photos: Schema.Array(PublishedPhoto),
  selected: Schema.String,
  feedStatus: Schema.String,
  notice: Schema.String,
  busy: Schema.Boolean,
  shirt: Schema.Boolean,
  size: Schema.String,
})
type Model = typeof Model.Type
const Action = Schema.Literals(['original', 'overlay', 'receipt'])
const Message = defineMessageUnion({
  RefreshedFeed: { photos: Schema.Array(PublishedPhoto) },
  FailedRefresh: { reason: Schema.String },
  SelectedPhoto: { key: Schema.String },
  ToggledShirt: {},
  SelectedSize: { size: Schema.String },
  RequestedAction: { action: Action },
  SubmittedContribution: {},
  CompletedAction: { notice: Schema.String },
})
type Message = typeof Message.Type
type H = HtmlBuilder<Message>
const sizes = ['S', 'M', 'L', 'XL']

export function publicationRoute(search: string) {
  const params = new URLSearchParams(search)
  const page = params.get('publication')
  return params.get('mode') === 'festival' &&
    (page === 'web' || page === 'app' || page === 'network')
    ? page
    : undefined
}

export function runPublication(
  page: 'web' | 'app' | 'network',
  scope: string,
  companion: boolean,
) {
  const program = programFor(scope)
  const feedEnabled = page !== 'network' && program[page]
  const layer = publicationLayer(scope, companion)
  const read = readApproved.pipe(Effect.provide(layer))
  function url(
    destination: string,
    session = new URLSearchParams(location.search).get('session'),
  ) {
    const p = new URLSearchParams({
      mode: 'festival',
      publication: destination,
    })
    if (session) p.set('session', session)
    if (companion) p.set('host', 'companion')
    return '?' + p
  }
  const TakeAction = Command.define('FestivalPublicationAction', {
    args: {
      action: Action,
      key: Schema.String,
      digest: Schema.String,
      size: Schema.String,
    },
    messages: [Message.CompletedAction],
    execute: ({ action, key, digest, size }) =>
      read.pipe(
        Effect.flatMap((photos) =>
          Effect.tryPromise({
            try: async () => {
              const photo = photos.find(
                (p) => photoKey(p) === key && p.digest === digest,
              )
              if (!photo) throw Error('This photograph is no longer published.')
              if (action === 'receipt') {
                if (!program.merch || !sizes.includes(size))
                  throw Error('This item is unavailable.')
                return (
                  'Synthetic order ' +
                  crypto.randomUUID().slice(0, 8) +
                  ' · festival T-shirt · ' +
                  size +
                  ' · ' +
                  photo.id +
                  ' · no payment or fulfilment'
                )
              }
              if (action === 'overlay' ? !program.overlay : !program.export)
                throw Error('Export is unavailable at this festival.')
              const image =
                action === 'overlay'
                  ? (await festivalOverlay(photo, program.title)).image
                  : photo.image
              const a = document.createElement('a')
              a.href = image
              a.download =
                photo.id +
                (action === 'overlay' ? '-festival' : '') +
                (image.startsWith('data:image/bmp') ? '.bmp' : '.png')
              a.click()
              return 'Download prepared.'
            },
            catch: (error) =>
              error instanceof Error ? error.message : 'Export unavailable.',
          }),
        ),
        Effect.map((notice) => Message.CompletedAction({ notice })),
        Effect.catch((error) =>
          Effect.succeed(
            Message.CompletedAction({
              notice: typeof error === 'string' ? error : error.reason,
            }),
          ),
        ),
      ),
  })
  const Submit = Command.define('FestivalGuestSubmission', {
    messages: [Message.CompletedAction],
    execute: Effect.tryPromise({
      try: async () => {
        if (companion || !program.contributions)
          throw Error(
            'This guest intake is available only in a browser rehearsal.',
          )
        const file =
          document.querySelector<HTMLInputElement>('#festival-file')?.files?.[0]
        const ticket =
          document.querySelector<HTMLInputElement>('#festival-ticket')
        if (!file || !ticket?.value.trim())
          throw Error('Enter your booth ticket and choose a PNG.')
        await contribute(scope, ticket.value.trim(), file)
        ticket.value = ''
        return 'Guest photograph received. The organiser can now review it at booth E.'
      },
      catch: (error) =>
        error instanceof Error ? error.message : 'Contribution unavailable.',
    }).pipe(
      Effect.match({
        onSuccess: (notice) => Message.CompletedAction({ notice }),
        onFailure: (notice) => Message.CompletedAction({ notice }),
      }),
    ),
  })
  const update = (m: Model, msg: Message) =>
    Message.match<Update.Return<Model, Message>>(msg, {
      RefreshedFeed: ({ photos }) => {
        const kept = photos.some((p) => photoKey(p) === m.selected)
        return {
          model: {
            ...m,
            photos,
            selected: kept ? m.selected : photos[0] ? photoKey(photos[0]) : '',
            shirt: kept && m.shirt,
            feedStatus: '',
          },
        }
      },
      FailedRefresh: ({ reason }) => ({
        model: {
          ...m,
          photos: [],
          selected: '',
          shirt: false,
          feedStatus: reason,
        },
      }),
      SelectedPhoto: ({ key }) => ({
        model: { ...m, selected: key, notice: '' },
      }),
      ToggledShirt: () => ({ model: { ...m, shirt: !m.shirt, notice: '' } }),
      SelectedSize: ({ size }) => ({ model: { ...m, size, notice: '' } }),
      RequestedAction: ({ action }) => {
        const photo = m.photos.find((p) => photoKey(p) === m.selected)
        return photo && !m.busy
          ? {
              model: { ...m, busy: true },
              commands: [
                TakeAction({
                  action,
                  key: m.selected,
                  digest: photo.digest,
                  size: m.size,
                }),
              ],
            }
          : { model: m }
      },
      SubmittedContribution: () =>
        m.busy
          ? { model: m }
          : { model: { ...m, busy: true }, commands: [Submit()] },
      CompletedAction: ({ notice }) => ({
        model: { ...m, busy: false, notice },
      }),
    })
  function network(h: H) {
    const lens = new URLSearchParams(location.search).get('network')
    const mode = lens === 'internet' || lens === 'private' ? lens : 'local'
    return h.section(
      [],
      [
        h.h1([], ['Venue network']),
        h.p([], ['Proposed topology · read-only specification']),
        h.nav(
          [h.AriaLabel('Connectivity')],
          Object.entries(networkModes).map(([id, item]) =>
            h.a(
              [
                h.Href(url('network') + '&network=' + id),
                h.AriaCurrent(mode === id ? 'page' : 'false'),
              ],
              [item.label],
            ),
          ),
        ),
        h.p([], [networkModes[mode].summary]),
        ...links.map(([a, b, detail]) =>
          h.details([], [h.summary([], [a + ' → ' + b]), h.p([], [detail])]),
        ),
      ],
    )
  }
  function gallery(m: Model, h: H) {
    const selected = m.photos.find((p) => photoKey(p) === m.selected)
    if (!feedEnabled)
      return h.section(
        [],
        [h.h1([], ['This feed is unavailable at ' + program.title])],
      )
    const index = selected ? m.photos.indexOf(selected) : -1
    const choices =
      page === 'app' && selected
        ? [
            h.p([], ['Photograph ' + (index + 1) + ' of ' + m.photos.length]),
            ...(m.photos.length > 1
              ? [
                  h.nav(
                    [h.AriaLabel('Browse photographs')],
                    [
                      h.button(
                        [
                          h.Disabled(index === 0),
                          h.OnClick(
                            Message.SelectedPhoto({
                              key: photoKey(m.photos[Math.max(0, index - 1)]!),
                            }),
                          ),
                        ],
                        ['Previous photograph'],
                      ),
                      h.button(
                        [
                          h.Disabled(index === m.photos.length - 1),
                          h.OnClick(
                            Message.SelectedPhoto({
                              key: photoKey(
                                m.photos[
                                  Math.min(m.photos.length - 1, index + 1)
                                ]!,
                              ),
                            }),
                          ),
                        ],
                        ['Next photograph'],
                      ),
                    ],
                  ),
                ]
              : []),
          ]
        : m.photos.map((p, i) =>
            h.button(
              [
                h.Class(photoKey(p) === m.selected ? 'chosen' : ''),
                h.AriaPressed(photoKey(p) === m.selected ? 'true' : 'false'),
                h.OnClick(Message.SelectedPhoto({ key: photoKey(p) })),
              ],
              ['Photograph ' + (i + 1) + ' · booth ' + p.station],
            ),
          )
    return h.section(
      [],
      [
        h.h1(
          [],
          [page === 'app' ? 'Festival moments' : 'Festival photographs'],
        ),
        h.p(
          [],
          [
            program.title +
              ' · ' +
              (companion ? 'Companion display feed' : 'Browser rehearsal'),
          ],
        ),
        selected
          ? h.div(
              [h.Class('pub-workbench')],
              [
                h.figure(
                  [],
                  [
                    h.img([
                      h.Src(m.shirt ? shirtPreview(selected) : selected.image),
                      h.Alt(
                        m.shirt
                          ? 'Festival T-shirt with selected photograph'
                          : 'Approved festival photograph',
                      ),
                    ]),
                    h.figcaption(
                      [],
                      ['Booth ' + selected.station + ' · ' + selected.id],
                    ),
                  ],
                ),
                h.div(
                  [h.Class('pub-inspector')],
                  [
                    h.h2(
                      [],
                      [m.shirt ? 'Festival T-shirt' : 'Published photographs'],
                    ),
                    ...choices,
                    ...(program.export
                      ? [
                          h.button(
                            [
                              h.Disabled(m.busy),
                              h.OnClick(
                                Message.RequestedAction({ action: 'original' }),
                              ),
                            ],
                            ['Download for sharing'],
                          ),
                        ]
                      : []),
                    ...(program.overlay
                      ? [
                          h.button(
                            [
                              h.Disabled(m.busy),
                              h.OnClick(
                                Message.RequestedAction({ action: 'overlay' }),
                              ),
                            ],
                            ['Download festival edition'],
                          ),
                        ]
                      : []),
                    ...(program.merch
                      ? [
                          h.button(
                            [h.OnClick(Message.ToggledShirt())],
                            [
                              m.shirt
                                ? 'Show photograph'
                                : 'Preview festival T-shirt',
                            ],
                          ),
                        ]
                      : []),
                    ...(m.shirt
                      ? [
                          h.label(
                            [],
                            [
                              'Shirt size ',
                              h.select(
                                [
                                  h.Value(m.size),
                                  h.OnChange((size) =>
                                    Message.SelectedSize({ size }),
                                  ),
                                ],
                                sizes.map((size) =>
                                  h.option([h.Value(size)], [size]),
                                ),
                              ),
                            ],
                          ),
                          h.button(
                            [
                              h.Disabled(m.busy),
                              h.OnClick(
                                Message.RequestedAction({ action: 'receipt' }),
                              ),
                            ],
                            ['Create synthetic order receipt'],
                          ),
                        ]
                      : []),
                  ],
                ),
              ],
            )
          : h.p(
              [h.Class('pub-empty')],
              [m.feedStatus || 'Waiting for the first approved photograph.'],
            ),
        program.contributions && !companion
          ? h.details(
              [],
              [
                h.summary([], ['Contribute a guest photograph']),
                h.p(
                  [],
                  [
                    'Use your booth ticket to submit PNG photographs for review on this browser profile.',
                  ],
                ),
                h.label(
                  [],
                  [
                    'Booth ticket',
                    h.input([h.Type('password'), h.Id('festival-ticket')]),
                  ],
                ),
                h.label(
                  [],
                  [
                    'Guest photograph',
                    h.input([
                      h.Type('file'),
                      h.Accept('image/png'),
                      h.Id('festival-file'),
                    ]),
                  ],
                ),
                h.button(
                  [
                    h.Disabled(m.busy),
                    h.OnClick(Message.SubmittedContribution()),
                  ],
                  ['Submit for review'],
                ),
              ],
            )
          : h.empty,
        h.p([h.Role('status')], [m.notice]),
      ],
    )
  }
  const view = (m: Model, h: H) => ({
    title: program.title + ' · FRAME',
    body: h.main(
      [h.Class('publication')],
      [
        h.header(
          [],
          [h.a([h.Href('?')], ['FRAME']), h.strong([], [program.title])],
        ),
        h.nav(
          [h.AriaLabel('Festival services')],
          [
            program.web
              ? h.a(
                  [
                    h.Href(url('web')),
                    h.AriaCurrent(page === 'web' ? 'page' : 'false'),
                  ],
                  ['Website'],
                )
              : h.empty,
            ...(program.app
              ? [
                  h.a(
                    [
                      h.Href(url('app')),
                      h.AriaCurrent(page === 'app' ? 'page' : 'false'),
                    ],
                    ['Mobile app'],
                  ),
                ]
              : []),
            h.a(
              [
                h.Href(url('network')),
                h.AriaCurrent(page === 'network' ? 'page' : 'false'),
              ],
              ['Venue network'],
            ),
          ],
        ),
        page === 'network' ? network(h) : gallery(m, h),
        !companion
          ? h.footer(
              [],
              [
                h.a(
                  [
                    h.Href(
                      url(
                        'web',
                        program === programs.acoustic
                          ? 'practice'
                          : 'acoustic-gathering',
                      ),
                    ),
                  ],
                  [
                    program === programs.lakeside
                      ? 'Visit Acoustic Gathering'
                      : 'Visit Lakeside Festival',
                  ],
                ),
                h.a(
                  [
                    h.Href(
                      url('web').replace('publication=web', 'view=overview'),
                    ),
                  ],
                  ['Open rehearsal booths'],
                ),
              ],
            )
          : h.empty,
      ],
    ),
  })
  Runtime.run(
    Runtime.makeApplication({
      Model,
      init: () => ({
        model: {
          photos: [],
          selected: '',
          feedStatus: 'Opening the approved feed…',
          notice: '',
          busy: false,
          shirt: false,
          size: 'M',
        },
      }),
      update,
      view,
      subscriptions: Subscription.make<Model, Message>()((entry) => ({
        feed: entry(
          {},
          {
            modelToDependencies: () => ({}),
            dependenciesToStream: () =>
              !feedEnabled
                ? Stream.empty
                : Stream.tick('2 seconds').pipe(
                    Stream.mapEffect(() =>
                      read.pipe(
                        Effect.match({
                          onSuccess: (photos) =>
                            Message.RefreshedFeed({ photos }),
                          onFailure: (error) =>
                            Message.FailedRefresh({ reason: error.reason }),
                        }),
                      ),
                    ),
                  ),
          },
        ),
      })),
      devTools: false,
      container: document.getElementById('root'),
    }),
  )
}
