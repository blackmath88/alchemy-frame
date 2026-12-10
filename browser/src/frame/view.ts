import { Array, Option } from 'effect'
import type { Document, Html, HtmlBuilder } from 'foldkit/html'

import { AttachWebcamPreview } from './command.ts'
import {
  festivalMapSvg,
  frameMarkSvg,
  resourceGraphSvg,

} from './diagrams.ts'
import { Message } from './message.ts'
import {
  ActivityStatus,
  BoothStage,
  CameraState,
  Chapter,
  CompanionConnection,
  CountdownMode,
  PrintCapability,
  RuntimeBackend,
  StorageBackend,
  VolumeContractPreview,
  WiringEngine,
  WorkspaceMode,
  type Model,
  type PhotoRecord,
  type StationId,
} from './model.ts'
import {
  authorityMatrixOf,
  effectCapabilitiesOf,
  graphStateOf,
} from './projection.ts'

import { landing, how, worldHeading, howButton, central, campaignDesk } from './worldViews.ts'
import { worldOf, worldUrl, activations, tenantFor, stationNames } from './worlds.ts'
import { experienceExplainer } from './experienceExplainer.ts'
import { eventShell, eventUrl, festivalWorkspace, birthdayAlbum, setupWorkspace, printingWorkspace, visitorWorkspace, stageWorkspace } from './eventApp.ts'
import { AttachScenicPreview, AttachFixturePreview } from './command.ts'

// SHARED HELPERS

function nextStationSeqOf(model: Model): number {
  const stationPhotos = Array.filter(
    model.album.photos,
    p => p.station === model.selectedStation,
  )
  return (
    1 +
    Array.reduce(stationPhotos, 0, (acc, p) => (p.seq > acc ? p.seq : acc))
  )
}

function eventBadgeText(model: Model): string {
  if (worldOf(model) === 'campaign') { return 'Cola Coca · ' + activations[tenantFor(model)].title }
  return Chapter.match(model.chapter, {
    Birthday: () => 'Leni’s Birthday',
    Festival: () => `Lakeside Festival · Station ${model.selectedStation}`,
  })
}

function isPixelArtUrl(url: string): boolean {
  return url.startsWith('data:image/bmp')
}

function formatGuestPrintReceipt(model: Model, receipt: string): string {
  if (model.composer.printCapability._tag === 'VirtualIpp') {
    const match = receipt.match(/job #?(\d+)/i)
    if (match) {
      return `Spool #${match[1]} · Virtual IPP (digital)`
    }
    return `Virtual IPP spool · ${receipt}`
  }
  return `Digital file spool · ${receipt}`
}

// MODE 1: GUEST PHOTO BOOTH (DEFAULT LANDING SCREEN)

function boothFilmstrip(
  model: Model,
  activePhotoId: Option.Option<string>,
  h: HtmlBuilder<Message>,
): Html {
  const stationPhotos = Array.filter(
    model.album.photos,
    p => p.station === model.selectedStation,
  )
  const recent = stationPhotos.slice().reverse()
  const selectedId = Option.getOrElse(activePhotoId, () => '')

  return Array.match(recent, {
    onEmpty: () =>
      h.div(
        [h.Class('filmstrip-empty')],
        [h.span([h.Class('mono-quiet')], ['0 shots'])],
      ),
    onNonEmpty: list =>
      h.div(
        [h.Class('filmstrip'), h.AriaLabel('Saved photos at this station')],
        [
          ...Array.map(list, photo =>
            h.keyed('button')(
              photo.id,
              [
                h.Class(
                  photo.id === selectedId
                    ? 'filmstrip-thumb is-active'
                    : 'filmstrip-thumb',
                ),
                h.AriaLabel(`View saved photo #${photo.seq}`),
                h.OnClick(
                  Message.ClickedSelectFilmstripPhoto({ photoId: photo.id }),
                ),
              ],
              [
                h.img([
                  h.Src(photo.imageDataUrl),
                  h.Alt(`Photo #${photo.seq}`),
                  h.Class(
                    isPixelArtUrl(photo.imageDataUrl)
                      ? 'filmstrip-img is-pixel-art'
                      : 'filmstrip-img',
                  ),
                ]),
              ],
            ),
          ),
          h.span(
            [h.Class('filmstrip-count mono-quiet')],
            [`${stationPhotos.length}`],
          ),
        ],
      ),
  })
}

function boothTopBar(model: Model, h: HtmlBuilder<Message>): Html {
  const isFestival = worldOf(model) === 'festival'
  const isLiveWebcam = CameraState.guards.LiveWebcam(model.camera)
  const availableStations: ReadonlyArray<StationId> =
    model.album.expanded ||
    RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
      ? ['A', 'B', 'C', 'D', 'E']
      : ['A', 'B', 'C', 'D']

  return h.header(
    [h.Class('booth-topbar')],
    [
      h.div(
        [h.Class('booth-brand-group')],
        [
          isFestival && model.kiosk && model.runtimeBackend._tag !== 'LocalCompanion'
            ? h.div(
                [h.Class('station-switcher'), h.AriaLabel('Switch booth station')],
                Array.map(availableStations, s =>
                  h.keyed('button')(
                    s,
                    [
                      h.Class('station-chip'), h.AriaLabel('Station ' + s + ' · ' + stationNames[s]),
                      h.AriaPressed(
                        model.selectedStation === s ? 'true' : 'false',
                      ),
                      h.OnClick(Message.SelectedStation({ station: s })),
                    ],
                    [s],
                  ),
                ),
              )
            : h.empty,
        ],
      ),
      h.div(
        [h.Class('booth-top-controls')],
        [
          worldOf(model) === 'campaign' ? h.empty : h.button(
            [
              h.Class(isLiveWebcam ? 'ctrl-ghost is-live' : 'ctrl-ghost'),
              h.AriaPressed(isLiveWebcam ? 'true' : 'false'),
              h.Disabled(model.requestingCamera),
              h.OnClick(Message.ClickedToggleCamera()),
            ],
            [
              h.span([
                h.Class(isLiveWebcam ? 'status-dot is-live' : 'status-dot'),
              ]),
              isLiveWebcam ? 'Stop webcam' : 'Enable webcam',
            ],
          ),
          model.boothStage._tag === 'ReviewSaved' || worldOf(model) !== 'campaign' ? h.empty : h.button([h.Class('ctrl-ghost'), h.Disabled(true), h.Title('Save a photo to print it')], ['Print photo…']),
          h.button([h.Class('ctrl-ghost fullscreen-control'), h.OnClick(Message.RequestedBoothFullscreen())], [
            h.span([h.Class('expand-label')], ['Full screen']), h.span([h.Class('exit-label')], ['Exit full screen'])
          ]),
        ],
      ),
    ],
  )
}

function boothViewfinder(
  model: Model,
  maybeCountdown: Option.Option<number>,
  h: HtmlBuilder<Message>,
): Html {
  const nextSeq = nextStationSeqOf(model)
  const isCountingDown = Option.isSome(maybeCountdown)

  const cameraFeed = CameraState.match(model.camera, {
    LiveWebcam: ({ label }) =>
      h.div(
        [h.Class('webcam-stage')],
        [
          h.video([
            h.Class('booth-video'),
            h.Autoplay(true),
            h.Muted(true),
            h.Playsinline(true),
            h.OnMount(AttachWebcamPreview()),
          ]),
          h.div(
            [h.Class('viewfinder-hud-top')],
            [
              h.span(
                [h.Class('hud-chip')],
                [
                  h.span([h.Class('status-dot is-live')]),
                  `LIVE · ${label.slice(0, 28)}`,
                ],
              ),
              h.span(
                [h.Class('hud-chip mono')],
                [`#${String(nextSeq).padStart(3, '0')}`],
              ),
            ],
          ),
          h.div([h.Class('optical-brackets'), h.AriaHidden(true)]),
        ],
      ),
    Synthetic: () => h.div([h.Class('fixture-feed')], [
      worldOf(model) === 'campaign' ? h.keyed('img')(model.selectedStation + nextSeq, [h.OnMount(AttachFixturePreview({ loop: worldOf(model) === 'festival', station: model.selectedStation, seq: nextSeq })), h.Alt('Synthetic camera preview')]) : h.keyed('video')('scenic-' + model.selectedStation, [
        h.Class('scenic-replay'),h.Muted(true),h.Playsinline(true),h.AriaLabel('Moving scenic camera'),
        h.OnMount(AttachScenicPreview({source: worldOf(model) === 'birthday' ? 'birthday' : model.selectedStation})),
      ]),
      worldOf(model) === 'campaign' ? h.empty : h.p([h.Class('replay-failure'),h.Role('status')], ['Scenic replay unavailable. Enable the webcam to use another input.']),
      h.div([h.Class('viewfinder-hud-top')], [h.span([h.Class('hud-chip')], [worldOf(model) === 'campaign' ? 'Synthetic fixture · Studio camera' : 'Scenic replay']), h.span([h.Class('hud-chip')], ['Shot ' + String(nextSeq).padStart(2,'0')])]),
    ]),
    Unavailable: ({reason}) =>
      h.div(
        [h.Class('synthetic-fallback-wrap')],
        [

          h.div(
            [h.Class('camera-fallback-pill'), h.Role('status')],
            ['Camera unavailable. ' + reason, h.button([h.Class('btn-outline'), h.OnClick(Message.SelectedFixtureInput())], [worldOf(model) === 'campaign' ? 'Use synthetic fixture' : 'Use scenic replay'])],
          ),
        ],
      ),
  })

  return h.div(
    [h.Class('booth-workspace')],
    [
      h.div(
        [h.Class('camera-chassis')],
        [
          h.div(
            [h.Class('viewfinder-aperture')],
            [
              cameraFeed,
              Option.match(maybeCountdown, {
                onNone: () => h.empty,
                onSome: remaining =>
                  h.div(
                    [
                      h.Class('countdown-overlay'),
                      h.Role('status'),
                      h.AriaLive('assertive'),
                    ],
                    [
                      h.div(
                        [h.Class('countdown-ring')],
                        [h.span([h.Class('countdown-digit mono')], [String(remaining)])],
                      ),
                      h.button(
                        [
                          h.Class('countdown-cancel'),
                          h.OnClick(Message.ClickedCancelCountdown()),
                        ],
                        ['Cancel'],
                      ),
                    ],
                  ),
              }),
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('shutter-bar')],
        [
          h.div(
            [h.Class('countdown-toggle'), h.Role('group'), h.AriaLabel('Shutter timer')],
            [
              h.button(
                [
                  h.Class('seg-btn'),
                  h.AriaPressed(
                    CountdownMode.guards.Instant(model.countdownMode)
                      ? 'true'
                      : 'false',
                  ),
                  h.Disabled(isCountingDown),
                  h.OnClick(
                    Message.SelectedCountdownMode({
                      mode: CountdownMode.Instant(),
                    }),
                  ),
                ],
                ['Instant'],
              ),
              h.button(
                [
                  h.Class('seg-btn'),
                  h.AriaPressed(
                    CountdownMode.guards.ThreeSeconds(model.countdownMode)
                      ? 'true'
                      : 'false',
                  ),
                  h.Disabled(isCountingDown),
                  h.OnClick(
                    Message.SelectedCountdownMode({
                      mode: CountdownMode.ThreeSeconds(),
                    }),
                  ),
                ],
                ['3s'],
              ),
            ],
          ),
          h.button(
            [
              h.Class(isCountingDown ? 'shutter-btn is-counting' : 'shutter-btn'),
              h.AriaLabel('Take photo'),
              h.Disabled(isCountingDown || model.camera._tag === 'Unavailable'),
              h.OnClick(Message.ClickedShutter()),
            ],
            [h.span([h.Class('shutter-core')])],
          ),
          boothFilmstrip(model, Option.none(), h),
        ],
      ),
    ],
  )
}

function boothDraftReview(
  draft: {
    readonly seq: number
    readonly station: StationId
    readonly imageDataUrl: string
    readonly digest: string
  },
  isSaving: boolean,
  h: HtmlBuilder<Message>,
): Html {
  return h.div(
    [h.Class('booth-workspace')],
    [
      h.div(
        [h.Class('camera-chassis is-review')],
        [
          h.div(
            [h.Class('review-stage-inner')],
            [
              h.div(
                [h.Class('photo-mat')],
                [
                  h.img([
                    h.Src(draft.imageDataUrl),
                    h.Alt(`Captured preview #${draft.seq}`),
                    h.Class(
                      isPixelArtUrl(draft.imageDataUrl)
                        ? 'review-photo is-pixel-art'
                        : 'review-photo',
                    ),
                  ]),
                ],
              ),
              h.div([h.Class('booth-flash'), h.AriaHidden(true)]),
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('review-bar')],
        [
          h.div(
            [h.Class('review-actions')],
            [
              h.button(
                [
                  h.Class('btn-outline'),
                  h.Disabled(isSaving),
                  h.OnClick(Message.ClickedRetake()),
                ],
                ['Retake'],
              ),
              h.button(
                [
                  h.Class('btn-accent'),
                  h.Disabled(isSaving),
                  h.OnClick(Message.ClickedSaveDraft()),
                ],
                [isSaving ? 'Saving…' : 'Save'],
              ),
            ],
          ),
          h.span(
            [h.Class('review-hint mono-quiet')],
            [`Photo #${draft.seq} · Not saved yet`],
          ),
        ],
      ),
    ],
  )
}

function boothSavedReview(
  model: Model,
  photo: PhotoRecord,
  showQr: boolean,
  h: HtmlBuilder<Message>,
): Html {
  const isWorking = ActivityStatus.guards.Working(model.status)
  const printEnabled = model.composer.printCapability._tag !== 'None'
  const qrAvailable = worldOf(model) !== 'campaign' && model.composer.qrClaimEnabled && photo.qrDataUrl.length > 0

  const printControl = Option.match(photo.maybePrintReceipt, {
    onSome: receipt =>
      h.span(
        [h.Class('tag tag-live')],
        [formatGuestPrintReceipt(model, receipt)],
      ),
    onNone: () =>
      printEnabled
        ? h.button(
            [
              h.Class('btn-outline'),
              h.Disabled(isWorking),
              h.OnClick(Message.ClickedGuestPrint({ photoId: photo.id })),
            ],
            ['Queue digital print'],
          )
        : h.span([h.Class('tag tag-neutral')], ['Digital queue off']),
  })

  return h.div(
    [h.Class('booth-workspace')],
    [
      h.div(
        [h.Class('camera-chassis is-review')],
        [
          h.div(
            [
              h.Class(
                showQr && qrAvailable
                  ? 'review-saved-grid has-qr'
                  : 'review-saved-grid',
              ),
            ],
            [
              h.div(
                [h.Class('photo-mat')],
                [
                  h.img([
                    h.Src(photo.imageDataUrl),
                    h.Alt(`Saved photograph #${photo.seq}`),
                    h.Class(
                      isPixelArtUrl(photo.imageDataUrl)
                        ? 'review-photo is-pixel-art'
                        : 'review-photo',
                    ),
                  ]),
                ],
              ),
              showQr && qrAvailable
                ? h.aside(
                    [h.Class('guest-qr-panel'), h.AriaLabel('Get your photo')],
                    [
                      photo.host === 'companion' ? h.img([
                        h.Src(photo.qrDataUrl),
                        h.Alt(`QR code for photo #${photo.seq}`),
                        h.Class('guest-qr-img'),
                      ]) : h.strong([], ['Your original']),
                      h.p([], [photo.host === 'browser' ? 'Saved on this device. Download the photo to share it.' : 'The scanner needs access to the companion at the address in this code.']),
                      h.a(
                        [
                          h.Class('btn-dark btn-full'),
                          h.Href(photo.imageDataUrl),
                          h.Download(
                            photo.id + (photo.imageDataUrl.startsWith('data:image/bmp') ? '.bmp' : '.png'),
                          ),
                        ],
                        ['Download'],
                      ),
                      h.details(
                        [h.Class('guest-claim-disclosure')],
                        [
                          h.summary([], ['Claim details']),
                          h.p([], [photo.host === 'browser' ? 'This ticket opens the saved photo in this browser profile. To take it to another device, download the original.' : 'This claim opens on a device with access to the private companion.']),
                          model.runtimeBackend._tag === 'BrowserMemory' ? h.p([], ['Download before leaving this temporary album.']) : h.a([h.Href(photo.claimUrl)], ['Open photo claim']),
                          h.p([h.Class('mono claim-token-text')], [photo.claimUrl || photo.ticket]),
                          h.p([h.Class('mono-quiet')], [photo.ticket]),
                        ],
                      ),
                    ],
                  )
                : h.empty,
            ],
          ),
        ],
      ),
      h.div(
        [h.Class('review-bar')],
        [
          h.div(
            [h.Class('review-actions')],
            [
              h.button(
                [
                  h.Class('btn-dark'),
                  h.OnClick(Message.ClickedRetake()),
                ],
                ['Retake'],
              ),
              h.span(
                [h.Class('tag tag-live')],
                [`Saved to your album · #${photo.seq}`],
              ),
              h.button([h.Class('btn-dark'), h.OnClick(Message.RequestedPrintDialog())], ['Print photo…']),
              printControl,
              h.button([h.Class('btn-outline'), h.OnClick(Message.ClickedExportPhoto({photoId: photo.id}))], ['Export to folder']),
              qrAvailable ? h.a([h.Class('btn-outline btn-link'), h.Href(photo.imageDataUrl), h.Download(photo.id + (photo.imageDataUrl.startsWith('data:image/bmp') ? '.bmp' : '.png'))], ['Download original']) : h.empty,
              qrAvailable
                ? h.button(
                    [
                      h.Class('btn-outline'),
                      h.AriaPressed(showQr ? 'true' : 'false'),
                      h.OnClick(Message.ClickedToggleQr()),
                    ],
                    [photo.host === 'browser' ? 'Get photo' : 'Get Photo (QR)'],
                  )
                : h.a(
                    [
                      h.Class('btn-outline btn-link'),
                      h.Href(photo.imageDataUrl),
                      h.Download(
                        photo.id + (photo.imageDataUrl.startsWith('data:image/bmp') ? '.bmp' : '.png'),
                      ),
                    ],
                    ['Download'],
                  ),
            ],
          ),
          boothFilmstrip(model, Option.some(photo.id), h),
        ],
      ),
    ],
  )
}

function boothTrace(model: Model, h: HtmlBuilder<Message>): Html {
  const saved = model.album.photos.length
  const draft = model.boothStage._tag
  const steps = [
    ['Camera', model.camera._tag === 'LiveWebcam' ? 'Webcam enabled' : model.camera._tag === 'Unavailable' ? 'Unavailable' : 'Staged camera'],
    ['Booth', draft === 'ReviewDraft' ? 'Awaiting your choice' : draft === 'SavingDraft' ? 'Saving original' : draft === 'ReviewSaved' ? 'Original saved' : draft === 'CountingDown' ? 'Counting down' : 'Ready for a photo'],
    ['Album', (model.runtimeBackend._tag === 'LocalCompanion' ? 'Companion' : model.runtimeBackend._tag === 'BrowserMemory' ? 'Temporary' : 'This browser') + ' · ' + saved + (saved === 1 ? ' photo' : ' photos')],
    ['Printer', model.composer.printCapability._tag === 'None' ? 'System print dialog' : 'System dialog + ' + (model.composer.printCapability._tag === 'VirtualIpp' ? 'virtual IPP' : 'digital queue')],
  ]
  return h.section([h.Class('booth-trace'), h.AriaLabel('Booth activity')], [
    h.h2([], ['Inside this booth']),
    h.ol([], steps.map(([name, value]) => h.li([], [h.strong([], [name!]), h.span([], [value!])]))),
    model.album.receipts.length ? h.details([], [h.summary([], ['Recent activity']), ...model.album.receipts.slice(0,5).map(receipt => h.p([], [receipt]))]) : h.empty,
  ])
}

function guestBoothScreen(model: Model, h: HtmlBuilder<Message>): Html {
  const stageView = BoothStage.match<Html>(model.boothStage, {
    Ready: () => boothViewfinder(model, Option.none(), h),
    CountingDown: ({ remaining }) =>
      boothViewfinder(model, Option.some(remaining), h),
    ReviewDraft: draft => boothDraftReview(draft, false, h),
    SavingDraft: draft => boothDraftReview(draft, true, h),
    ReviewSaved: ({ photoId, showQr }) =>
      Option.match(
        Array.findFirst(model.album.photos, p => p.id === photoId),
        {
          onNone: () => boothViewfinder(model, Option.none(), h),
          onSome: photo => boothSavedReview(model, photo, showQr, h),
        },
      ),
  })

  if (worldOf(model) !== 'campaign') {
    const festival = worldOf(model) === 'festival'
    const observer = model.companion._tag === 'Connected' && model.companion.principal?.role === 'operator'
    const inactive = festival && model.selectedStation === 'E' && !model.album.expanded && !observer
    const title = festival ? stationNames[model.selectedStation] : 'Leni’s Birthday'
    const stationPhotos = model.album.photos.filter(p => p.station === model.selectedStation)
    const last = stationPhotos.at(-1)
    return h.section([h.Id('booth-display'),h.Class('booth-instrument product-booth'),h.AriaLabel('Photo booth display')], [
      h.header([h.Class('camera-title')],[h.div([], [h.p([], [festival ? (model.selectedStation === 'E' ? 'Artist booth E' : 'Photo booth ' + model.selectedStation) : 'Family photo booth']), h.h1([], [title])]),h.img([h.Src('./worlds/' + (festival?'festival':'birthday') + '.svg'),h.Alt('')])]),
      observer ? h.div([h.Class('station-observer')], [h.h2([], ['Operator view']), last ? h.img([h.Src(last.imageDataUrl),h.Alt('Latest saved photo at station '+model.selectedStation)]) : h.p([], ['No saved photographs yet.']), h.p([], ['Open the private link issued to this station to capture photographs.'])]) :
        inactive ? h.p([], ['Waiting for the organiser to register the artist booth.']) : h.div([], [boothTopBar(model,h),stageView]),
      h.p([h.Class('guest-status'),h.Role('status')],[model.status._tag === 'Failed' || model.status.message.startsWith('Exported ') ? model.status.message : '']),
    ])
  }

  return h.main(
    [h.Class('booth-shell ' + worldOf(model))],
    [h.a([h.Class('shell-home'), h.Href('?')], ['← FRAME collection']),
     h.div([h.Class('booth-layout')], [
       h.div([h.Class('event-rail')], [worldHeading(model,h),
         h.nav([h.AriaLabel('Event navigation')], [howButton(h), model.companion._tag === 'Connected' && model.companion.principal?.role !== 'operator' ? h.empty : h.button(
            [
              h.Class('ctrl-ghost'),
              h.AriaLabel('Open operator workspace'),
              h.OnClick(Message.ClickedOpenOperator()),
            ],
            [worldOf(model) === 'campaign' ? 'Review activation' : worldOf(model) === 'festival' ? 'Festival control room' : 'Event setup'],
          )]),
         worldOf(model) === 'festival' && model.runtimeBackend._tag !== 'LocalCompanion'
           ? h.details([h.Class('code-fold')], [h.summary([], ['Station map']),festivalMapSvg(model,h)]) : h.empty,
       ]),
       h.div([h.Class('display-column')], [
         h.section([h.Id('booth-display'), h.Class('booth-instrument'), h.AriaLabel('Photo booth display')], [
           h.header([h.Class('display-heading')], [h.span([], ['FRAME']), h.span([], [eventBadgeText(model)])]),
           h.h2([], [model.boothStage._tag === 'ReviewSaved' ? 'Your photograph' : model.boothStage._tag === 'ReviewDraft' || model.boothStage._tag === 'SavingDraft' ? 'Keep this shot?' : 'Photo booth']),
           boothTopBar(model,h), stageView,
           h.p([h.Class('guest-status'), h.Role('status')], [model.status._tag === 'Failed' || model.status.message.startsWith('Exported ') ? model.status.message : '']),
         ]),
         boothTrace(model,h),
       ]),
     ])],
  )
}

// SHARED OPERATOR CHROME (MODES 2 & 3)

function operatorTopBar(model: Model, h: HtmlBuilder<Message>): Html {
  const isEvents = WorkspaceMode.guards.OperatorEvents(model.workspaceMode)
  const isInfra = WorkspaceMode.guards.OperatorInfra(model.workspaceMode)

  return h.header(
    [h.Class('operator-topbar')],
    [
      h.div(
        [h.Class('operator-topbar-left')],
        [
          h.button(
            [
              h.Class('ctrl-ghost'),
              h.OnClick(Message.ClickedReturnToBooth()),
            ],
            ['← Back to Booth'],
          ),
          h.div(
            [h.Class('brand-lockup')],
            [frameMarkSvg(h), h.span([h.Class('brand-wordmark')], ['FRAME'])],
          ),
          h.span([h.Class('event-badge')], [eventBadgeText(model)]),
        ],
      ),
      h.nav(
        [h.Class('operator-tabs'), h.AriaLabel('Operator workspace')],
        [
          h.button(
            [
              h.Class(isEvents ? 'tab-btn is-active' : 'tab-btn'),
              h.AriaPressed(isEvents ? 'true' : 'false'),
              h.OnClick(
                Message.SelectedWorkspaceMode({
                  mode: WorkspaceMode.OperatorEvents(),
                }),
              ),
            ],
            ['Event & Operations'],
          ),
          h.button(
            [
              h.Class(isInfra ? 'tab-btn is-active' : 'tab-btn'),
              h.AriaPressed(isInfra ? 'true' : 'false'),
              h.OnClick(
                Message.SelectedWorkspaceMode({
                  mode: WorkspaceMode.OperatorInfra(),
                }),
              ),
            ],
            ['Infrastructure & Research'],
          ),
          howButton(h),
        ],
      ),
    ],
  )
}

function operatorStatusLine(model: Model, h: HtmlBuilder<Message>): Html {
  const info = ActivityStatus.match(model.status, {
    Idle: s => ({ text: s.message, dot: 'status-dot' }),
    Working: s => ({ text: s.message, dot: 'status-dot is-warn' }),
    Ready: s => ({ text: s.message, dot: 'status-dot is-live' }),
    Failed: s => ({ text: s.message, dot: 'status-dot is-danger' }),
  })
  return h.div(
    [h.Class('status-line'), h.Role('status')],
    [h.span([h.Class(info.dot)]), h.span([h.Class('mono')], [info.text])],
  )
}

function runtimeBoundaryRow(model: Model, h: HtmlBuilder<Message>): Html {
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)

  const badgeInfo = RuntimeBackend.match(model.runtimeBackend, {
    BrowserMemory: () => ({
      label: 'BROWSER ONLY · MEMORY',
      cls: 'tag tag-warn',
      detail:
        'Volatile tab memory (clears on reload). Separate from IndexedDB and Local Companion — no implicit migration.',
    }),
    BrowserIndexedDb: () => ({
      label: 'BROWSER ONLY · INDEXEDDB',
      cls: 'tag tag-neutral',
      detail:
        'Same-profile browser storage (40-photo cap, synthetic roles). Separate from Local Companion SQLite — no implicit migration.',
    }),
    LocalCompanion: ({ origin }) => ({
      label: `LOCAL COMPANION · SQLITE + FILESYSTEM (${origin})`,
      cls: 'tag tag-live',
      detail:
        'Live loopback companion with SQLite catalog, atomic filesystem originals, native Alchemy lifecycle, and optional RFC 8010 virtual IPP.',
    }),
  })

  const companionControls = CompanionConnection.match(model.companion, {
    OfflineStatic: () =>
      model.companionAvailable ? h.button(
        [
          h.Class('btn-outline'),
          h.OnClick(Message.ClickedConnectCompanion()),
        ],
        ['Connect local companion'],
      ) : h.empty,
    Connecting: () =>
      h.button([h.Class('btn-outline'), h.Disabled(true)], ['Connecting…']),
    Connected: c =>
      h.div(
        [h.Class('inline-group')],
        [
          c.virtualIppActive
            ? h.span(
                [h.Class('tag tag-live')],
                [
                  `Virtual IPP/2.0 · 127.0.0.1:${Option.getOrElse(c.virtualIppPort, () => 0)}`,
                ],
              )
            : h.empty,
          h.button(
            [
              h.Class('btn-outline'),
              h.OnClick(Message.ClickedDisconnectCompanion()),
            ],
            ['Disconnect companion'],
          ),
        ],
      ),
    Unavailable: () =>
      h.button(
        [
          h.Class('btn-outline'),
          h.OnClick(Message.ClickedConnectCompanion()),
        ],
        ['Retry local companion'],
      ),
  })

  return h.section(
    [h.Class('swiss-section'), h.AriaLabel('Storage and runtime connection')],
    [
      h.div(
        [h.Class('row-between')],
        [
          h.div(
            [h.Class('inline-group')],
            [
              h.span([h.Class(badgeInfo.cls)], [badgeInfo.label]),
              !isCompanion
                ? h.div(
                    [h.Class('seg-group'), h.Role('group'), h.AriaLabel('Browser storage')],
                    [
                      h.button(
                        [
                          h.Class('seg-btn'),
                          h.AriaPressed(
                            RuntimeBackend.guards.BrowserMemory(
                              model.runtimeBackend,
                            )
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            Message.SelectedBrowserStorage({
                              persistent: false,
                            }),
                          ),
                        ],
                        ['Memory'],
                      ),
                      h.button(
                        [
                          h.Class('seg-btn'),
                          h.AriaPressed(
                            RuntimeBackend.guards.BrowserIndexedDb(
                              model.runtimeBackend,
                            )
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            Message.SelectedBrowserStorage({
                              persistent: true,
                            }),
                          ),
                        ],
                        ['IndexedDB'],
                      ),
                    ],
                  )
                : h.empty,
            ],
          ),
          companionControls,
        ],
      ),
      h.p([h.Class('muted-note')], [badgeInfo.detail]),
    ],
  )
}

// MODE 2: OPERATOR SETUP & EVENT MANAGEMENT

function operatorEventsScreen(model: Model, h: HtmlBuilder<Message>): Html {
  const isWorking = ActivityStatus.guards.Working(model.status)
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
  const approvedPhotos = Array.filter(model.album.photos, p => p.approved)
  const availableStations: ReadonlyArray<StationId> =
    model.album.expanded || isCompanion
      ? ['A', 'B', 'C', 'D', 'E']
      : ['A', 'B', 'C', 'D']

  return h.div(
    [h.Class('operator-body')],
    [
      runtimeBoundaryRow(model, h),

      worldOf(model) === 'festival' ? h.a([h.Href(eventUrl(model,'overview'))], ['Open festival overview']) : h.empty,

      // Event Mode, Station Picker & Multi-Client Launch
      h.section(
        [h.Class('swiss-section')],
        [
          h.div(
            [h.Class('row-between')],
            [
              h.div(
                [],
                [
                  h.h2([h.Class('section-heading')], ['Event & Stations']),
                  h.p(
                    [h.Class('muted-note')],
                    [
                      'Switch event mode, pick the active booth station, or open independent client windows sharing the same session.',
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('seg-group'), h.Role('group'), h.AriaLabel('Event mode')],
                [
                  h.button(
                    [
                      h.Class('seg-btn'),
                      h.AriaPressed(
                        Chapter.guards.Birthday(model.chapter)
                          ? 'true'
                          : 'false',
                      ),
                      h.OnClick(
                        Message.SelectedChapter({
                          chapter: Chapter.Birthday(),
                        }),
                      ),
                    ],
                    ['Birthday'],
                  ),
                  h.button(
                    [
                      h.Class('seg-btn'),
                      h.AriaPressed(
                        Chapter.guards.Festival(model.chapter)
                          ? 'true'
                          : 'false',
                      ),
                      h.OnClick(
                        Message.SelectedChapter({
                          chapter: Chapter.Festival(),
                        }),
                      ),
                    ],
                    ['Festival (A–E)'],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [h.Class('action-row')],
            [
              ...Array.map(availableStations, s =>
                h.keyed('button')(
                  s,
                  [
                    h.Class('btn-outline'),
                    h.AriaPressed(
                      model.selectedStation === s ? 'true' : 'false',
                    ),
                    h.OnClick(Message.SelectedStation({ station: s })),
                  ],
                  [`Station ${s}${s === 'E' ? ' (Artist)' : ''}`],
                ),
              ),
              h.button(
                [
                  h.Class('btn-outline'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.RequestedRefreshAlbum()),
                ],
                ['Refresh album'],
              ),
            ],
          ),
          h.div(
            [h.Class('launch-strip')],
            [
              h.span([h.Class('mono-quiet')], ['Client windows']),
              h.a(
                [
                  h.Href('?mode=festival&view=booth&station=A'),
                  h.Target('_blank'),
                  h.Rel('noopener'),
                ],
                ['Station A'],
              ),
              h.a(
                [
                  h.Href('?mode=festival&view=booth&station=B'),
                  h.Target('_blank'),
                  h.Rel('noopener'),
                ],
                ['Station B'],
              ),
              h.a(
                [
                  h.Href('?mode=festival&view=stage'),
                  h.Target('_blank'),
                  h.Rel('noopener'),
                ],
                ['Stage Display'],
              ),
              h.a(
                [
                  h.Href('?mode=festival&view=operations'),
                  h.Target('_blank'),
                  h.Rel('noopener'),
                ],
                ['Operator Desk'],
              ),
            ],
          ),
        ],
      ),

      // 5-Station Map + Approved Stage Feed + Stage Moderation Desk
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2([h.Class('section-heading')], ['Festival Map & Stage Moderation']),
          festivalMapSvg(model, h),

          h.div(
            [h.Class('subsection')],
            [
              h.div(
                [h.Class('row-between')],
                [
                  h.h3(
                    [h.Class('section-heading-sm')],
                    [`Approved Stage Feed (${approvedPhotos.length})`],
                  ),
                ],
              ),
              Array.match(approvedPhotos, {
                onEmpty: () =>
                  h.p(
                    [h.Class('muted-note')],
                    [
                      'No photos approved for stage display yet. Capture at Station E (or any station in companion mode), process print if in browser mode, and approve below.',
                    ],
                  ),
                onNonEmpty: list =>
                  h.div(
                    [h.Class('thumb-grid')],
                    Array.map(list, photo =>
                      h.keyed('figure')(photo.id, [h.Class('stage-tile')], [
                        h.img([
                          h.Src(photo.imageDataUrl),
                          h.Alt(`Approved stage photo ${photo.id}`),
                          h.Class(
                            isPixelArtUrl(photo.imageDataUrl)
                              ? 'stage-img is-pixel-art'
                              : 'stage-img',
                          ),
                        ]),
                        h.figcaption(
                          [h.Class('mono-quiet')],
                          [`Station ${photo.station} · ${photo.id}`],
                        ),
                      ]),
                    ),
                  ),
              }),
            ],
          ),

          h.div(
            [h.Class('subsection')],
            [
              h.div(
                [h.Class('row-between')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Stage Moderation Desk']),
                  h.span(
                    [h.Class(isCompanion ? 'tag tag-live' : 'tag tag-neutral')],
                    [
                      isCompanion
                        ? 'SERVER-SCOPED SESSION'
                        : `SYNTHETIC BROWSER ROLE (${model.role})`,
                    ],
                  ),
                ],
              ),
              !isCompanion
                ? h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline'),
                          h.AriaPressed(
                            model.role === 'reviewer' ? 'true' : 'false',
                          ),
                          h.OnClick(Message.SelectedRole({ role: 'reviewer' })),
                        ],
                        ['Role: Reviewer'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline'),
                          h.AriaPressed(
                            model.role === 'visitor' ? 'true' : 'false',
                          ),
                          h.OnClick(Message.SelectedRole({ role: 'visitor' })),
                        ],
                        ['Role: Visitor (refused)'],
                      ),
                      h.button(
                        [
                          h.Class('btn-dark'),
                          h.Disabled(isWorking),
                          h.OnClick(Message.ClickedRegisterArtistStation()),
                        ],
                        ['Register Artist Lounge (Station E)'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline'),
                          h.Disabled(isWorking),
                          h.OnClick(Message.ClickedProcessPrint({ photoId: '' })),
                        ],
                        ['Process Next Digital Print'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline'),
                          h.Disabled(isWorking),
                          h.OnClick(Message.ClickedToggleConsumer()),
                        ],
                        [
                          model.album.consumerReady
                            ? 'Pause Print Consumer'
                            : 'Resume Print Consumer',
                        ],
                      ),
                      h.button(
                        [
                          h.Class('btn-danger'),
                          h.Disabled(isWorking),
                          h.OnClick(Message.ClickedResetAlbum()),
                        ],
                        ['Reset Browser Album'],
                      ),
                    ],
                  )
                : h.empty,
              Array.match(model.album.photos, {
                onEmpty: () =>
                  h.p(
                    [h.Class('muted-note')],
                    ['No photographs captured in this session yet.'],
                  ),
                onNonEmpty: list =>
                  h.div(
                    [h.Class('album-list')],
                    Array.map(list, photo =>
                      h.keyed('article')(photo.id, [h.Class('album-row')], [
                        h.img([
                          h.Src(
                            Option.getOrElse(
                              photo.maybeThumbDataUrl,
                              () => photo.imageDataUrl,
                            ),
                          ),
                          h.Alt(`Photo ${photo.id}`),
                          h.Class(
                            isPixelArtUrl(photo.imageDataUrl)
                              ? 'mini-thumb is-pixel-art'
                              : 'mini-thumb',
                          ),
                        ]),
                        h.div(
                          [h.Class('album-row-main')],
                          [
                            h.div(
                              [h.Class('album-row-head')],
                              [
                                h.strong(
                                  [],
                                  [`Station ${photo.station} · #${photo.seq}`],
                                ),
                                h.span([h.Class('mono-quiet')], [photo.id]),
                                h.span(
                                  [
                                    h.Class(
                                      photo.approved
                                        ? 'tag tag-live'
                                        : 'tag tag-neutral',
                                    ),
                                  ],
                                  [photo.approved ? 'ON STAGE' : 'UNAPPROVED'],
                                ),
                                Option.isSome(photo.maybePrintReceipt)
                                  ? h.span(
                                      [h.Class('tag tag-live')],
                                      ['SPOOL COMPLETE'],
                                    )
                                  : h.span(
                                      [h.Class('tag tag-neutral')],
                                      ['SPOOL QUEUED'],
                                    ),
                                photo.revoked
                                  ? h.span(
                                      [h.Class('tag tag-danger')],
                                      ['CLAIM REVOKED'],
                                    )
                                  : h.empty,
                              ],
                            ),
                            h.div(
                              [h.Class('action-row')],
                              [
                                h.button(
                                  [
                                    h.Class('btn-dark btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedApprovePhoto({
                                        photoId: photo.id,
                                        station: photo.station,
                                      }),
                                    ),
                                  ],
                                  ['Approve'],
                                ),
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedWithdrawPhoto({
                                        photoId: photo.id,
                                        station: photo.station,
                                      }),
                                    ),
                                  ],
                                  ['Withdraw'],
                                ),
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedProcessPrint({
                                        photoId: photo.id,
                                      }),
                                    ),
                                  ],
                                  ['Submit Spool'],
                                ),
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedRevokeTicket({
                                        photoId: photo.id,
                                        token: photo.ticket,
                                      }),
                                    ),
                                  ],
                                  ['Revoke Claim'],
                                ),
                                !isCompanion
                                  ? h.button(
                                      [
                                        h.Class('btn-outline btn-sm'),
                                        h.Disabled(isWorking),
                                        h.OnClick(
                                          Message.ClickedExpireTicket({
                                            photoId: photo.id,
                                          }),
                                        ),
                                      ],
                                      ['Expire Claim'],
                                    )
                                  : h.empty,
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedRetryCapture({
                                        photoId: photo.id,
                                      }),
                                    ),
                                  ],
                                  ['Retry (idempotent)'],
                                ),
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.Disabled(isWorking),
                                    h.OnClick(
                                      Message.ClickedConflictCapture({
                                        photoId: photo.id,
                                      }),
                                    ),
                                  ],
                                  ['Conflict (409)'],
                                ),
                                h.button(
                                  [
                                    h.Class('btn-outline btn-sm'),
                                    h.OnClick(
                                      Message.UpdatedClaimInput({
                                        value:
                                          photo.host === 'companion' &&
                                          photo.claimUrl
                                            ? photo.claimUrl
                                            : photo.ticket,
                                      }),
                                    ),
                                  ],
                                  ['Inspect Claim'],
                                ),
                              ],
                            ),
                          ],
                        ),
                      ]),
                    ),
                  ),
              }),
            ],
          ),
        ],
      ),

      // QR Claim Verification
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2([h.Class('section-heading')], ['QR Claim Verification']),
          h.p(
            [h.Class('muted-note')],
            [
              isCompanion
                ? 'Paste a companion claim URL or bearer token to retrieve the byte-exact original PNG from SQLite + filesystem (loopback only, 5-minute TTL).'
                : 'Paste a browser-local claim ticket to verify and retrieve the byte-exact original from this browser store.',
            ],
          ),
          h.div(
            [h.Class('claim-form-row')],
            [
              h.input([
                h.Class('text-input'),
                h.AriaLabel('Claim ticket or loopback URL'),
                h.Placeholder('Paste ticket or loopback claim URL…'),
                h.Value(model.claimInput),
                h.OnInput(value => Message.UpdatedClaimInput({ value })),
              ]),
              h.button(
                [
                  h.Class('btn-dark'),
                  h.Disabled(isWorking || model.claimInput.trim().length === 0),
                  h.OnClick(Message.ClickedRetrieveClaim()),
                ],
                ['Retrieve original'],
              ),
            ],
          ),
          Option.match(model.maybeClaimedPhoto, {
            onNone: () => h.empty,
            onSome: claimed =>
              h.div(
                [h.Class('claim-verified-row')],
                [
                  h.img([
                    h.Src(claimed.imageDataUrl),
                    h.Alt('Retrieved original photograph'),
                    h.Class(
                      isPixelArtUrl(claimed.imageDataUrl)
                        ? 'claimed-img is-pixel-art'
                        : 'claimed-img',
                    ),
                  ]),
                  h.div(
                    [],
                    [
                      h.span([h.Class('tag tag-live')], ['EXACT ORIGINAL VERIFIED']),
                      h.p(
                        [h.Class('mono')],
                        [`Source: ${claimed.source} · ${claimed.digest}`],
                      ),
                    ],
                  ),
                ],
              ),
          }),
        ],
      ),
    ],
  )
}

// MODE 3: ADVANCED INFRASTRUCTURE & RESEARCH INSPECTOR

function operatorInfraScreen(model: Model, h: HtmlBuilder<Message>): Html {
  const isWorking = ActivityStatus.guards.Working(model.status)
  const c = model.composer
  const graph = graphStateOf(model)
  const caps = effectCapabilitiesOf(model)
  const authorities = authorityMatrixOf(model)

  const selectedNode = Option.flatMap(model.maybeSelectedGraphNode, id =>
    Array.findFirst(graph.nodes, n => n.id === id),
  )

  const updateConfig = (patch: Partial<typeof c>) =>
    Message.UpdatedComposerConfig({ config: { ...c, ...patch } })

  return h.div(
    [h.Class('operator-body')],
    [
      runtimeBoundaryRow(model, h),

      // Infrastructure Composer
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2(
            [h.Class('section-heading')],
            ['Infrastructure Composer & Native Alchemy Lifecycle'],
          ),
          h.p(
            [h.Class('muted-note')],
            [
              'Changing options previews a plan without applying it. Connect the local companion to run real alchemy/Plan.make, alchemy/Apply.apply, drift repair, release retention, and loopback RFC 8010 Virtual IPP.',
            ],
          ),
          h.div(
            [h.Class('composer-grid')],
            [
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span([h.Class('field-label')], ['Event Profile']),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            c.eventProfile === 'birthday' ? 'true' : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              eventProfile: 'birthday',
                              stationCount: 1,
                              printCapability: PrintCapability.None(),
                            }),
                          ),
                        ],
                        ['Birthday (1 station)'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            c.eventProfile === 'festival' ? 'true' : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              eventProfile: 'festival',
                              stationCount: 5,
                              printCapability: PrintCapability.FileSpool(),
                            }),
                          ),
                        ],
                        ['Festival (A–E)'],
                      ),
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span([h.Class('field-label')], ['Storage Backend']),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            StorageBackend.guards.Memory(c.storageBackend)
                              ? 'true'
                              : 'false',
                          ),
                          h.Disabled(model.runtimeBackend._tag === 'LocalCompanion'),
                          h.OnClick(
                            updateConfig({
                              storageBackend: StorageBackend.Memory(),
                            }),
                          ),
                        ],
                        ['Memory'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            StorageBackend.guards.IndexedDb(c.storageBackend)
                              ? 'true'
                              : 'false',
                          ),
                          h.Disabled(model.runtimeBackend._tag === 'LocalCompanion'),
                          h.OnClick(
                            updateConfig({
                              storageBackend: StorageBackend.IndexedDb(),
                            }),
                          ),
                        ],
                        ['IndexedDB'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            StorageBackend.guards.LocalFilesystem(
                              c.storageBackend,
                            )
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              storageBackend: StorageBackend.LocalFilesystem(),
                            }),
                          ),
                        ],
                        ['Local Filesystem'],
                      ),
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span([h.Class('field-label')], ['Optional Print Capability']),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            PrintCapability.guards.None(c.printCapability)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              printCapability: PrintCapability.None(),
                            }),
                          ),
                        ],
                        ['None'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            PrintCapability.guards.FileSpool(c.printCapability)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              printCapability: PrintCapability.FileSpool(),
                            }),
                          ),
                        ],
                        ['File Spool (digital)'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            PrintCapability.guards.VirtualIpp(c.printCapability)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              printCapability: PrintCapability.VirtualIpp(),
                            }),
                          ),
                        ],
                        ['Virtual IPP (RFC 8010)'],
                      ),
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span(
                    [h.Class('field-label')],
                    ['Wiring Engine (0 workflow lines changed)'],
                  ),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            WiringEngine.guards.NativeAlchemy(c.wiringEngine)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              wiringEngine: WiringEngine.NativeAlchemy(),
                            }),
                          ),
                        ],
                        ['Native Alchemy'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            WiringEngine.guards.ManualEffect(c.wiringEngine)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              wiringEngine: WiringEngine.ManualEffect(),
                            }),
                          ),
                        ],
                        ['Manual Effect Layer'],
                      ),
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span(
                    [h.Class('field-label')],
                    [`Station Scopes (${c.stationCount} of 5: A–E)`],
                  ),
                  h.div(
                    [h.Class('action-row')],
                    [1, 2, 3, 4, 5].map(n =>
                      h.keyed('button')(
                        String(n),
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(c.stationCount === n ? 'true' : 'false'),
                          h.OnClick(updateConfig({ stationCount: n })),
                        ],
                        [String(n)],
                      ),
                    ),
                  ),
                ],
              ),
              h.div(
                [h.Class('composer-cell')],
                [
                  h.span(
                    [h.Class('field-label')],
                    ['QR Claim & Preview-Only USB/NAS Contracts'],
                  ),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(c.qrClaimEnabled ? 'true' : 'false'),
                          h.OnClick(
                            updateConfig({ qrClaimEnabled: !c.qrClaimEnabled }),
                          ),
                        ],
                        [c.qrClaimEnabled ? 'QR Claim: On' : 'QR Claim: Off'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            VolumeContractPreview.guards.UsbUdisks2(
                              c.volumePreview,
                            )
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              volumePreview:
                                VolumeContractPreview.guards.UsbUdisks2(
                                  c.volumePreview,
                                )
                                  ? VolumeContractPreview.None()
                                  : VolumeContractPreview.UsbUdisks2(),
                            }),
                          ),
                        ],
                        ['Preview: USB UDisks2 Fixture'],
                      ),
                      h.button(
                        [
                          h.Class('btn-outline btn-sm'),
                          h.AriaPressed(
                            VolumeContractPreview.guards.NasSmb(c.volumePreview)
                              ? 'true'
                              : 'false',
                          ),
                          h.OnClick(
                            updateConfig({
                              volumePreview:
                                VolumeContractPreview.guards.NasSmb(
                                  c.volumePreview,
                                )
                                  ? VolumeContractPreview.None()
                                  : VolumeContractPreview.NasSmb(),
                            }),
                          ),
                        ],
                        ['Preview: NAS SMB Fixture'],
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [h.Class('lifecycle-strip')],
            [
              h.button(
                [
                  h.Class('btn-outline'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.ClickedPreviewPlan()),
                ],
                ['Preview Plan (Plan.make)'],
              ),
              h.button(
                [
                  h.Class('btn-accent'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.ClickedApplyPlan()),
                ],
                ['Apply Plan (Apply.apply)'],
              ),
              h.button(
                [
                  h.Class('btn-outline'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.ClickedIntroduceDrift()),
                ],
                ['Introduce Test Drift'],
              ),
              h.button(
                [
                  h.Class('btn-outline'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.ClickedReleaseStack()),
                ],
                ['Release (Retain Originals)'],
              ),
              h.button(
                [
                  h.Class('btn-danger'),
                  h.Disabled(isWorking),
                  h.OnClick(Message.ClickedTestWrongBinding()),
                ],
                ['Test Missing Spool Binding (503)'],
              ),
            ],
          ),
          resourceGraphSvg(model, h),
          Option.match(selectedNode, {
            onNone: () => h.empty,
            onSome: node =>
              h.div(
                [h.Class('inspector-strip')],
                [
                  h.strong(
                    [],
                    [`${node.label} (${node.resourceType})`],
                  ),
                  h.span([h.Class('muted-inline')], [node.detail]),
                  h.span(
                    [h.Class('mono-quiet')],
                    [`Output: ${node.outputHint}`],
                  ),
                ],
              ),
          }),
          model.composer.volumePreview._tag !== 'None'
            ? h.div(
                [h.Class('preview-fence')],
                [
                  h.div(
                    [h.Class('row-between')],
                    [
                      h.strong(
                        [],
                        [
                          'PREVIEW ONLY — USB / NAS Contract Fixture (never mounts OS devices or contacts appliances)',
                        ],
                      ),
                      h.div(
                        [h.Class('action-row')],
                        [
                          h.button(
                            [
                              h.Class('btn-outline btn-sm'),
                              h.Disabled(isWorking),
                              h.OnClick(
                                Message.ClickedTestVolumeContract({
                                  simulateMismatch: false,
                                }),
                              ),
                            ],
                            ['Verify matching volume/share fixture'],
                          ),
                          h.button(
                            [
                              h.Class('btn-outline btn-sm'),
                              h.Disabled(isWorking),
                              h.OnClick(
                                Message.ClickedTestVolumeContract({
                                  simulateMismatch: true,
                                }),
                              ),
                            ],
                            ['Test mismatched identity refusal'],
                          ),
                        ],
                      ),
                    ],
                  ),
                  Option.match(model.maybeVolumeReceipt, {
                    onNone: () => h.empty,
                    onSome: vr =>
                      h.p(
                        [h.Class('mono')],
                        [
                          `${vr.kind} · ${vr.mode} · outcome=${vr.outcome}${Option.match(vr.maybeError, { onNone: () => '', onSome: e => ` · error=${e}` })} — ${vr.boundary}`,
                        ],
                      ),
                  }),
                ],
              )
            : h.empty,
        ],
      ),

      // Plan / Runtime Bindings / Receipt Discrepancy
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2(
            [h.Class('section-heading')],
            ['Plan, Runtime Bindings & Receipt'],
          ),
          h.div(
            [h.Class('three-col-ruled')],
            [
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Plan']),
                  h.p([h.Class('mono-quiet')], [model.plan.provenance]),
                  h.ul(
                    [h.Class('plain-list')],
                    Array.map(model.plan.resources, r =>
                      h.keyed('li')(r.id, [h.Class('mono')], [
                        `${r.id} (${r.type}) -> ${r.action}`,
                      ]),
                    ),
                  ),
                ],
              ),
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Runtime Bindings']),
                  h.p(
                    [h.Class('mono')],
                    [
                      Option.match(model.maybeWrongBinding, {
                        onNone: () =>
                          model.plan.outputsSummary.join(' · ') ||
                          'Bound to active host',
                        onSome: () =>
                          'MISMATCH INJECTED: print binding = unbound (spool omitted)',
                      }),
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Receipt']),
                  Option.match(model.maybeWrongBinding, {
                    onNone: () =>
                      h.p(
                        [h.Class('mono')],
                        [
                          model.album.receipts[0] ||
                            'No operations recorded yet.',
                        ],
                      ),
                    onSome: wb =>
                      h.p(
                        [h.Class('mono danger-text')],
                        [
                          `${wb.operation} -> ${wb.outcome} (${wb.error}) · ${wb.provenance}`,
                        ],
                      ),
                  }),
                ],
              ),
            ],
          ),
        ],
      ),

      // Typed Effect Capabilities & Authority Boundaries
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2([h.Class('section-heading')], ['Typed Effect Capabilities']),
          h.table(
            [h.Class('swiss-table')],
            [
              h.thead(
                [],
                [
                  h.tr(
                    [],
                    [
                      h.th([], ['Service']),
                      h.th([], ['Contract']),
                      h.th([], ['Active Implementation']),
                      h.th([], ['Owner']),
                    ],
                  ),
                ],
              ),
              h.tbody(
                [],
                Array.map(caps, row =>
                  h.keyed('tr')(row.service, [], [
                    h.td([h.Class('mono')], [row.service]),
                    h.td([], [row.contract]),
                    h.td([], [row.activeImplementation]),
                    h.td([h.Class('mono')], [row.owner]),
                  ]),
                ),
              ),
            ],
          ),
          h.h3([h.Class('section-heading-sm')], ['Authority & Scope Boundaries']),
          h.table(
            [h.Class('swiss-table')],
            [
              h.thead(
                [],
                [
                  h.tr(
                    [],
                    [
                      h.th([], ['Scope']),
                      h.th([], ['Capability']),
                      h.th([], ['Boundary']),
                      h.th([], ['Negative Control']),
                    ],
                  ),
                ],
              ),
              h.tbody(
                [],
                Array.map(authorities, row =>
                  h.keyed('tr')(row.scope, [], [
                    h.td([], [row.scope]),
                    h.td([], [row.capability]),
                    h.td([], [row.boundary]),
                    h.td([], [row.verification]),
                  ]),
                ),
              ),
            ],
          ),
        ],
      ),

      // Paired Five-Axis Comparison
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2(
            [h.Class('section-heading')],
            ['Paired Five-Axis Comparison: Manual Effect vs Native Alchemy'],
          ),
          h.p(
            [h.Class('muted-note')],
            [
              'Both implementations execute the exact same workflow function (0 lines changed) across all five scaling axes.',
            ],
          ),
          h.table(
            [h.Class('swiss-table')],
            [
              h.thead(
                [],
                [
                  h.tr(
                    [],
                    [
                      h.th([], ['Axis']),
                      h.th([], ['Manual Effect']),
                      h.th([], ['Native Alchemy']),
                      h.th([], ['Workflow Diff']),
                    ],
                  ),
                ],
              ),
              h.tbody(
                [],
                Array.map(model.comparisonRows, row =>
                  h.keyed('tr')(row.axis, [], [
                    h.td([h.Class('mono')], [row.axis]),
                    h.td([], [row.manualEffect]),
                    h.td([], [row.nativeAlchemy]),
                    h.td([h.Class('mono')], [`${row.workflowDiffLines} lines`]),
                  ]),
                ),
              ),
            ],
          ),
        ],
      ),

      // Operation Receipts Log
      h.section(
        [h.Class('swiss-section')],
        [
          h.h2([h.Class('section-heading')], ['Operation Receipts Log']),
          h.pre(
            [h.Class('receipt-log mono')],
            [
              Array.match(model.album.receipts, {
                onEmpty: () => 'No operations recorded yet.',
                onNonEmpty: list => list.join('\n'),
              }),
            ],
          ),
        ],
      ),

      // Global · Cola Coca Concept Chapter + Sanitized Evidence Envelopes
      h.section(
        [h.Class('swiss-section')],
        [
          h.div(
            [h.Class('row-between')],
            [
              h.h2(
                [h.Class('section-heading')],
                ['Global · Cola Coca Campaign Recipes'],
              ),
              h.span(
                [h.Class('tag tag-warn')],
                ['CONCEPT ONLY · NOT AN OPERATING GLOBAL SERVICE'],
              ),
            ],
          ),
          h.p(
            [h.Class('muted-note')],
            [
              'Fictional campaign design sketch showing how the unchanged capture workflow reuses different authority rules and resources across activations.',
            ],
          ),
          h.div(
            [h.Class('three-col-ruled')],
            [
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Music Tour']),
                  h.p(
                    [h.Class('muted-note')],
                    [
                      'Performer approval gate before stage projection. Reuses station A–E capture and operator moderation.',
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Sports Fan Zone']),
                  h.p(
                    [h.Class('muted-note')],
                    [
                      'Team-scoped entry grants and a timed judging window before public leaderboard reveal. Zero workflow rewrite.',
                    ],
                  ),
                ],
              ),
              h.div(
                [h.Class('ruled-col')],
                [
                  h.h3([h.Class('section-heading-sm')], ['Retail Pop-Up']),
                  h.p(
                    [h.Class('muted-note')],
                    [
                      'Explicit customer opt-in and scoped QR retrieval before an in-store display or print spool accepts a job.',
                    ],
                  ),
                ],
              ),
            ],
          ),
          h.div(
            [h.Class('launch-strip')],
            [
              h.span([h.Class('mono-quiet')], ['Sanitized evidence']),
              h.a(
                [h.Href('./evidence/v2/frame-v2-comparison.json')],
                ['V2 Five-Axis Comparison'],
              ),
              h.a(
                [h.Href('./evidence/v2/lifecycle-receipt.json')],
                ['V2 Lifecycle & Virtual IPP Receipt'],
              ),
              h.a(
                [h.Href('./evidence/v1/native-comparison.json')],
                ['V1 Native Comparison (immutable)'],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

function operatorShell(model: Model, h: HtmlBuilder<Message>): Html {
  return h.section(
    [h.Class('operator-shell')],
    [
      operatorTopBar(model, h),
      operatorStatusLine(model, h),
      WorkspaceMode.guards.OperatorInfra(model.workspaceMode)
        ? operatorInfraScreen(model, h)
        : operatorEventsScreen(model, h),
    ],
  )
}

// ROOT VIEW

export const view = (
  model: Model,
  h: HtmlBuilder<Message>,
): Document => {
  if (model.surface === 'landing') { return { title: 'FRAME · Three worlds', body: landing(h) } }
  if (model.surface === 'how') { return { title: 'How it works · ' + eventBadgeText(model), body: how(model,h) } }
  if (model.surface === 'central') { return { title: 'Cola Coca · Central overview', body: central(model,h) } }
  if (worldOf(model) !== 'campaign') {
    const stage = model.surface === 'stage'
    const visitor = model.surface === 'claim'
    const explainer = model.kiosk || stage ? h.empty : experienceExplainer(model,h)
    const pending = model.companionRoute && model.companion._tag !== 'Connected' && !visitor
    const content = pending
      ? h.section([h.Class('connection-notice')], [h.h1([], ['Private event session']),h.p([h.Role('status')], [model.companion._tag === 'Unavailable' ? 'This link could not authenticate. Open the current private link issued for this client.' : 'Connecting to the companion…'])])
      : stage ? stageWorkspace(model,h) : visitor ? visitorWorkspace(model,h)
      : model.surface === 'album' ? birthdayAlbum(model,h)
      : model.surface === 'overview' ? festivalWorkspace(model,h,festivalMapSvg(model,h))
      : model.surface === 'setup' ? setupWorkspace(model,h,runtimeBoundaryRow(model,h))
      : model.surface === 'printing' ? printingWorkspace(model,h)
      : model.workspaceMode._tag === 'GuestBooth' ? guestBoothScreen(model,h) : operatorShell(model,h)
    return {title:'FRAME · ' + eventBadgeText(model), body:eventShell(model,h,content,pending ? h.empty : explainer)}
  }
  if (model.surface === 'stage' || model.surface === 'claim') {
    const stage = model.surface === 'stage'
    const title = stage ? 'Public stage' : 'Claim a photograph'
    const photos = model.album.photos.filter(photo => photo.approved)
    return { title, body: h.main([h.Class('world-page ' + worldOf(model))], [
      h.a([h.Class('frame-home'),h.Href('?')], ['FRAME']), h.p([], [eventBadgeText(model)]), h.h1([], [title]),
      stage ? h.div([h.Class('stage-grid')], photos.length ? photos.map(photo => h.keyed('figure')(photo.id,[],[h.img([h.Src(Option.getOrElse(photo.maybeThumbDataUrl, () => photo.imageDataUrl)),h.Alt('Approved photo ' + photo.seq)])])) : [h.p([], ['Approved photos appear here.'])])
      : h.div([h.Class('claim-form-row')], [h.input([h.Class('text-input'),h.AriaLabel('Claim ticket'),h.Placeholder('Enter claim ticket'),h.Value(model.claimInput),h.OnInput(value => Message.UpdatedClaimInput({value}))]),
        h.button([h.Class('btn-dark'),h.Disabled(!model.claimInput.trim()),h.OnClick(Message.ClickedRetrieveClaim())], ['Retrieve original']),
        Option.match(model.maybeClaimedPhoto,{onNone: () => h.empty,onSome: photo => h.div([], [h.img([h.Class('claimed-img'),h.Src(photo.imageDataUrl),h.Alt('Claimed original')]),h.a([h.Href(photo.imageDataUrl),h.Download(photo.imageDataUrl.startsWith('data:image/bmp') ? 'original.bmp' : 'original.png')], ['Download original'])])})]),
      h.p([h.Role('status')],[model.status.message]), h.a([h.Href(worldUrl(worldOf(model)))], ['Open booth']),
    ]) }
  }
  if (worldOf(model) === 'campaign' && model.workspaceMode._tag !== 'GuestBooth') {
    return {title:'Cola Coca · Activation review',body:campaignDesk(model,h)}
  }
  const titleSuffix = WorkspaceMode.match(model.workspaceMode, {
    GuestBooth: () => eventBadgeText(model),
    OperatorEvents: () => 'Operator · Event & Operations',
    OperatorInfra: () => 'Operator · Infrastructure & Research',
  })

  return {
    title: `FRAME · ${titleSuffix}`,
    body: WorkspaceMode.guards.GuestBooth(model.workspaceMode)
      ? guestBoothScreen(model, h)
      : operatorShell(model, h),
  }
}
