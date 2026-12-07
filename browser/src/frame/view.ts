import { Array, Option } from 'effect'
import type { Document, Html, HtmlBuilder } from 'foldkit/html'

import { festivalMapSvg, resourceGraphSvg } from './diagrams.ts'
import { Message } from './message.ts'
import {
  ActivityStatus,
  CameraState,
  Chapter,
  CompanionConnection,
  PrintCapability,
  RuntimeBackend,
  StorageBackend,
  Surface,
  VolumeContractPreview,
  WiringEngine,
  type Model,
  type PhotoRecord,
  type StationId,
} from './model.ts'
import {
  authorityMatrixOf,
  effectCapabilitiesOf,
  graphStateOf,
} from './projection.ts'

// VIEW HELPERS

function runtimeBanner(model: Model, h: HtmlBuilder<Message>): Html {
  const badgeInfo = RuntimeBackend.match(model.runtimeBackend, {
    BrowserMemory: () => ({
      label: 'BROWSER ONLY · MEMORY',
      cls: 'pill pill-warn',
      detail:
        'Photos live in volatile tab memory only (clears on reload). Separate from IndexedDB and Local Companion — no implicit migration.',
    }),
    BrowserIndexedDb: () => ({
      label: 'BROWSER ONLY · INDEXEDDB',
      cls: 'pill pill-sim',
      detail:
        'Same-profile browser storage (40-photo cap, synthetic roles). Separate from Local Companion SQLite — no implicit migration.',
    }),
    LocalCompanion: ({ origin }) => ({
      label: `LOCAL COMPANION · SQLITE + FILESYSTEM (${origin})`,
      cls: 'pill pill-live',
      detail:
        'Live loopback companion with SQLite catalog, atomic filesystem originals, real native Alchemy lifecycle, and optional RFC 8010 virtual IPP.',
    }),
  })

  const companionControls = CompanionConnection.match(model.companion, {
    OfflineStatic: () =>
      h.button(
        [
          h.Class('btn-secondary'),
          h.OnClick(Message.ClickedConnectCompanion()),
        ],
        ['Connect local companion'],
      ),
    Connecting: () =>
      h.button([h.Class('btn-secondary'), h.Disabled(true)], ['Connecting…']),
    Connected: c =>
      h.div(
        [h.Class('inline-group')],
        [
          c.virtualIppActive
            ? h.span(
                [h.Class('pill pill-live')],
                [
                  `Virtual IPP/2.0 · 127.0.0.1:${Option.getOrElse(c.virtualIppPort, () => 0)}`,
                ],
              )
            : h.empty,
          h.button(
            [
              h.Class('btn-secondary'),
              h.OnClick(Message.ClickedDisconnectCompanion()),
            ],
            ['Disconnect companion'],
          ),
        ],
      ),
    Unavailable: () =>
      h.button(
        [
          h.Class('btn-secondary'),
          h.OnClick(Message.ClickedConnectCompanion()),
        ],
        ['Retry local companion'],
      ),
  })

  return h.section(
    [h.Class('boundary-banner'), h.AriaLabel('Runtime storage boundary')],
    [
      h.div(
        [h.Class('boundary-top')],
        [
          h.span([h.Class(badgeInfo.cls)], [badgeInfo.label]),
          companionControls,
        ],
      ),
      h.p([h.Class('boundary-note')], [badgeInfo.detail]),
    ],
  )
}

function statusStrip(model: Model, h: HtmlBuilder<Message>): Html {
  const { text, cls } = ActivityStatus.match(model.status, {
    Idle: s => ({ text: s.message, cls: 'status-bar' }),
    Working: s => ({ text: s.message, cls: 'status-bar status-working' }),
    Ready: s => ({ text: s.message, cls: 'status-bar status-ready' }),
    Failed: s => ({ text: s.message, cls: 'status-bar status-failed' }),
  })
  return h.pre([h.Class(cls), h.Role('status')], [text])
}

function stationSelector(model: Model, h: HtmlBuilder<Message>): Html {
  const isBirthday = Chapter.guards.Birthday(model.chapter)
  if (isBirthday) {
    return h.empty
  }
  const availableStations: ReadonlyArray<StationId> =
    model.album.expanded || RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
      ? ['A', 'B', 'C', 'D', 'E']
      : ['A', 'B', 'C', 'D']
  return h.div(
    [h.Class('station-bar'), h.AriaLabel('Festival capture stations')],
    Array.map(availableStations, s =>
      h.button(
        [
          h.AriaPressed(model.selectedStation === s ? 'true' : 'false'),
          h.OnClick(Message.SelectedStation({ station: s })),
        ],
        [`Station ${s}${s === 'E' ? ' (Artist)' : ''}`],
      ),
    ),
  )
}

function boothSurface(model: Model, h: HtmlBuilder<Message>): Html {
  const isBirthday = Chapter.guards.Birthday(model.chapter)
  const isWorking = ActivityStatus.guards.Working(model.status)
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
  const stationPhotos = Array.filter(
    model.album.photos,
    p => p.station === model.selectedStation,
  )
  const maybeLatest = Array.last(stationPhotos)

  const cameraLabel = CameraState.match(model.camera, {
    Synthetic: () => 'Camera: Synthetic deterministic fixture (default)',
    LiveWebcam: ({ label }) => `Camera: Live local webcam (${label})`,
    Unavailable: ({ reason }) => `Camera fallback: ${reason}`,
  })

  const webcamButtonText = CameraState.guards.LiveWebcam(model.camera)
    ? 'Stop local webcam'
    : 'Enable local webcam (opt-in)'

  return h.section(
    [h.Class('surface-panel')],
    [
      h.div(
        [h.Class('split-header')],
        [
          h.div(
            [],
            [
              h.h2(
                [],
                [
                  isBirthday
                    ? 'Garden Capture Booth'
                    : `Festival Capture Booth · Station ${model.selectedStation}`,
                ],
              ),
              h.p([], [cameraLabel]),
            ],
          ),
          isBirthday && !isCompanion
            ? h.div(
                [h.Class('inline-group')],
                [
                  h.button(
                    [
                      h.AriaPressed(
                        RuntimeBackend.guards.BrowserMemory(model.runtimeBackend)
                          ? 'true'
                          : 'false',
                      ),
                      h.OnClick(
                        Message.SelectedBrowserStorage({ persistent: false }),
                      ),
                    ],
                    ['Memory album'],
                  ),
                  h.button(
                    [
                      h.AriaPressed(
                        RuntimeBackend.guards.BrowserIndexedDb(
                          model.runtimeBackend,
                        )
                          ? 'true'
                          : 'false',
                      ),
                      h.OnClick(
                        Message.SelectedBrowserStorage({ persistent: true }),
                      ),
                    ],
                    ['Device album (IndexedDB)'],
                  ),
                ],
              )
            : h.empty,
        ],
      ),
      stationSelector(model, h),
      h.div(
        [h.Class('action-row')],
        [
          h.button(
            [h.Disabled(isWorking), h.OnClick(Message.ClickedCapture())],
            ['Capture photograph'],
          ),
          h.button(
            [
              h.Class('btn-secondary'),
              h.Disabled(isWorking),
              h.OnClick(Message.ClickedToggleCamera()),
            ],
            [webcamButtonText],
          ),
          h.button(
            [
              h.Class('btn-secondary'),
              h.Disabled(isWorking),
              h.OnClick(Message.RequestedRefreshAlbum()),
            ],
            ['Refresh album'],
          ),
        ],
      ),
      Option.match(maybeLatest, {
        onNone: () =>
          h.div(
            [h.Class('empty-card')],
            [
              h.p(
                [],
                [
                  'No photograph captured at this station yet. Click "Capture photograph" to write an immutable original with a deterministic fingerprint and scoped claim ticket.',
                ],
              ),
            ],
          ),
        onSome: (photo: PhotoRecord) =>
          h.article(
            [h.Class('capture-card')],
            [
              h.div(
                [h.Class('capture-media')],
                [
                  h.img([
                    h.Src(photo.imageDataUrl),
                    h.Alt(`Captured original ${photo.id}`),
                    h.Class('print'),
                  ]),
                  model.composer.qrClaimEnabled && photo.qrDataUrl
                    ? h.figure(
                        [h.Class('qr-box')],
                        [
                          h.img([
                            h.Src(photo.qrDataUrl),
                            h.Alt(`QR claim code for ${photo.id}`),
                            h.Class('qr-img'),
                          ]),
                          h.figcaption(
                            [],
                            [
                              photo.host === 'companion'
                                ? 'Loopback PNG claim QR (5m TTL)'
                                : 'Browser-local claim QR',
                            ],
                          ),
                        ],
                      )
                    : h.empty,
                ],
              ),
              h.div(
                [h.Class('capture-meta')],
                [
                  h.p(
                    [h.Class('mono')],
                    [`${photo.id} · ${photo.digest}`],
                  ),
                  Option.match(photo.maybePrintReceipt, {
                    onNone: () =>
                      h.p([], ['Print spool status: not yet submitted']),
                    onSome: receipt =>
                      h.p([h.Class('pill pill-live')], [`Spool: ${receipt}`]),
                  }),
                  h.div(
                    [h.Class('action-row')],
                    [
                      h.a(
                        [
                          h.Class('btn-link'),
                          h.Href(photo.imageDataUrl),
                          h.Download(
                            photo.host === 'companion'
                              ? `${photo.id}.png`
                              : `${photo.id}.bmp`,
                          ),
                        ],
                        ['Download original'],
                      ),
                      model.composer.printCapability._tag !== 'None'
                        ? h.button(
                            [
                              h.Disabled(isWorking),
                              h.OnClick(
                                Message.ClickedProcessPrint({
                                  photoId: photo.id,
                                }),
                              ),
                            ],
                            [
                              model.composer.printCapability._tag ===
                              'VirtualIpp'
                                ? 'Send to Virtual IPP'
                                : 'Submit to File Spool',
                            ],
                          )
                        : h.empty,
                      h.button(
                        [
                          h.Class('btn-secondary'),
                          h.Disabled(isWorking),
                          h.OnClick(
                            Message.ClickedRetryCapture({ photoId: photo.id }),
                          ),
                        ],
                        ['Retry capture (idempotent)'],
                      ),
                      h.button(
                        [
                          h.Class('btn-secondary'),
                          h.Disabled(isWorking),
                          h.OnClick(
                            Message.ClickedConflictCapture({
                              photoId: photo.id,
                            }),
                          ),
                        ],
                        ['Try conflicting bytes (409)'],
                      ),
                    ],
                  ),
                  h.details(
                    [],
                    [
                      h.summary([], ['Show scoped claim ticket']),
                      h.p([h.Class('mono')], [photo.ticket]),
                      photo.host === 'companion' && photo.claimUrl
                        ? h.p(
                            [],
                            [
                              h.a(
                                [
                                  h.Href(photo.claimUrl),
                                  h.Target('_blank'),
                                  h.Rel('noopener'),
                                ],
                                ['Open loopback original PNG URL'],
                              ),
                            ],
                          )
                        : h.button(
                            [
                              h.Class('btn-secondary'),
                              h.OnClick(
                                Message.UpdatedClaimInput({
                                  value: photo.ticket,
                                }),
                              ),
                            ],
                            ['Load ticket into Claim tab'],
                          ),
                    ],
                  ),
                ],
              ),
            ],
          ),
      }),
      !isBirthday
        ? h.div(
            [h.Class('multi-client-bar')],
            [
              h.strong([], ['Launch independent client windows: ']),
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
          )
        : h.empty,
    ],
  )
}

function composerSurface(model: Model, h: HtmlBuilder<Message>): Html {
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

  return h.section(
    [h.Class('surface-panel')],
    [
      h.h2([], ['Infrastructure Composer & Native Alchemy Lifecycle']),
      h.p(
        [],
        [
          'Changing options previews a plan without applying it. Connect the local companion to execute real alchemy/Plan.make, alchemy/Apply.apply, drift repair, release retention, and RFC 8010 virtual IPP.',
        ],
      ),
      h.div(
        [h.Class('composer-grid')],
        [
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], ['Event Profile']),
              h.button(
                [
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
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], ['Storage Backend']),
              h.button(
                [
                  h.AriaPressed(
                    StorageBackend.guards.Memory(c.storageBackend)
                      ? 'true'
                      : 'false',
                  ),
                  h.OnClick(
                    updateConfig({ storageBackend: StorageBackend.Memory() }),
                  ),
                ],
                ['Memory'],
              ),
              h.button(
                [
                  h.AriaPressed(
                    StorageBackend.guards.IndexedDb(c.storageBackend)
                      ? 'true'
                      : 'false',
                  ),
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
                  h.AriaPressed(
                    StorageBackend.guards.LocalFilesystem(c.storageBackend)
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
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], ['Optional Print Capability']),
              h.button(
                [
                  h.AriaPressed(
                    PrintCapability.guards.None(c.printCapability)
                      ? 'true'
                      : 'false',
                  ),
                  h.OnClick(
                    updateConfig({ printCapability: PrintCapability.None() }),
                  ),
                ],
                ['None'],
              ),
              h.button(
                [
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
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], ['Wiring Engine (0 workflow lines changed)']),
              h.button(
                [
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
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], [`Station Scopes (${c.stationCount} of 5: A–E)`]),
              ...[1, 2, 3, 4, 5].map(n =>
                h.button(
                  [
                    h.AriaPressed(c.stationCount === n ? 'true' : 'false'),
                    h.OnClick(updateConfig({ stationCount: n })),
                  ],
                  [String(n)],
                ),
              ),
            ],
          ),
          h.fieldset(
            [h.Class('control-group')],
            [
              h.legend([], ['QR Claim & Preview-Only USB/NAS Contracts']),
              h.button(
                [
                  h.AriaPressed(c.qrClaimEnabled ? 'true' : 'false'),
                  h.OnClick(
                    updateConfig({ qrClaimEnabled: !c.qrClaimEnabled }),
                  ),
                ],
                [c.qrClaimEnabled ? 'QR Claim: On' : 'QR Claim: Off'],
              ),
              h.button(
                [
                  h.AriaPressed(
                    VolumeContractPreview.guards.UsbUdisks2(c.volumePreview)
                      ? 'true'
                      : 'false',
                  ),
                  h.OnClick(
                    updateConfig({
                      volumePreview: VolumeContractPreview.guards.UsbUdisks2(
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
                  h.AriaPressed(
                    VolumeContractPreview.guards.NasSmb(c.volumePreview)
                      ? 'true'
                      : 'false',
                  ),
                  h.OnClick(
                    updateConfig({
                      volumePreview: VolumeContractPreview.guards.NasSmb(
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
      h.div(
        [h.Class('lifecycle-bar')],
        [
          h.button(
            [h.Disabled(isWorking), h.OnClick(Message.ClickedPreviewPlan())],
            ['Preview Plan (Plan.make)'],
          ),
          h.button(
            [h.Disabled(isWorking), h.OnClick(Message.ClickedApplyPlan())],
            ['Apply Plan (Apply.apply)'],
          ),
          h.button(
            [
              h.Class('btn-secondary'),
              h.Disabled(isWorking),
              h.OnClick(Message.ClickedIntroduceDrift()),
            ],
            ['Introduce Test Drift'],
          ),
          h.button(
            [
              h.Class('btn-secondary'),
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
            [h.Class('inspector-card')],
            [
              h.strong([], [`Selected Node: ${node.label} (${node.resourceType})`]),
              h.p([], [node.detail]),
              h.p([h.Class('mono')], [`Output / binding: ${node.outputHint}`]),
            ],
          ),
      }),
      model.composer.volumePreview._tag !== 'None'
        ? h.div(
            [h.Class('preview-fence')],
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
                      h.Class('btn-secondary'),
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
                      h.Class('btn-secondary'),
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
      h.h3([], ['Typed Effect Capability Requirements']),
      h.table(
        [],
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
      h.h3([], ['Authority & Scope Boundaries']),
      h.table(
        [],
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
  )
}

function stageAndModerationSurface(
  model: Model,
  h: HtmlBuilder<Message>,
): Html {
  const isWorking = ActivityStatus.guards.Working(model.status)
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
  const approvedPhotos = Array.filter(model.album.photos, p => p.approved)

  return h.section(
    [h.Class('surface-panel')],
    [
      h.h2([], ['Festival Stage Display & Operator Moderation']),
      festivalMapSvg(model, h),
      h.div(
        [h.Class('stage-gallery')],
        [
          h.h3([], [`Approved Stage Feed (${approvedPhotos.length})`]),
          Array.match(approvedPhotos, {
            onEmpty: () =>
              h.p(
                [],
                [
                  'Stage display is waiting for an approved photograph. Capture at Station E (or any station in companion mode), process digital print if in browser mode, and approve below.',
                ],
              ),
            onNonEmpty: list =>
              h.div(
                [h.Class('thumb-grid')],
                Array.map(list, photo =>
                  h.keyed('figure')(photo.id, [h.Class('stage-card')], [
                    h.img([
                      h.Src(photo.imageDataUrl),
                      h.Alt(`Approved stage photo ${photo.id}`),
                      h.Class('print'),
                    ]),
                    h.figcaption(
                      [h.Class('mono')],
                      [`Station ${photo.station} · ${photo.id}`],
                    ),
                  ]),
                ),
              ),
          }),
        ],
      ),
      h.div(
        [h.Class('ops-desk')],
        [
          h.div(
            [h.Class('split-header')],
            [
              h.h3([], ['Operator Moderation Desk']),
              h.span(
                [h.Class(isCompanion ? 'pill pill-live' : 'pill pill-sim')],
                [
                  isCompanion
                    ? 'COMPANION OPERATOR GRANT'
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
                      h.AriaPressed(
                        model.role === 'reviewer' ? 'true' : 'false',
                      ),
                      h.OnClick(Message.SelectedRole({ role: 'reviewer' })),
                    ],
                    ['Role: Reviewer'],
                  ),
                  h.button(
                    [
                      h.AriaPressed(
                        model.role === 'visitor' ? 'true' : 'false',
                      ),
                      h.OnClick(Message.SelectedRole({ role: 'visitor' })),
                    ],
                    ['Role: Visitor (refused)'],
                  ),
                  h.button(
                    [
                      h.Disabled(isWorking),
                      h.OnClick(Message.ClickedRegisterArtistStation()),
                    ],
                    ['Register Artist Lounge (Station E)'],
                  ),
                  h.button(
                    [
                      h.Disabled(isWorking),
                      h.OnClick(Message.ClickedProcessPrint({ photoId: '' })),
                    ],
                    ['Process Next Digital Print'],
                  ),
                  h.button(
                    [
                      h.Class('btn-secondary'),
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
              h.p([], ['No captures in current album to moderate yet.']),
            onNonEmpty: list =>
              h.div(
                [h.Class('moderation-list')],
                Array.map(list, photo =>
                  h.keyed('article')(photo.id, [h.Class('bench')], [
                    h.div(
                      [h.Class('bench-row')],
                      [
                        h.img([
                          h.Src(
                            Option.getOrElse(
                              photo.maybeThumbDataUrl,
                              () => photo.imageDataUrl,
                            ),
                          ),
                          h.Alt(`Thumbnail ${photo.id}`),
                          h.Class('mini-thumb'),
                        ]),
                        h.div(
                          [],
                          [
                            h.h4(
                              [],
                              [
                                `Station ${photo.station} · #${photo.seq} · ${photo.id}`,
                              ],
                            ),
                            h.p(
                              [h.Class('mono')],
                              [
                                `${photo.approved ? 'APPROVED ON STAGE' : 'UNAPPROVED'} · ${
                                  Option.isSome(photo.maybePrintReceipt)
                                    ? 'Spool complete'
                                    : 'Spool queued'
                                }${photo.revoked ? ' · TICKET REVOKED' : ''}`,
                              ],
                            ),
                            h.div(
                              [h.Class('action-row')],
                              [
                                h.button(
                                  [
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
                                    h.Class('btn-secondary'),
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
                                isCompanion
                                  ? h.button(
                                      [
                                        h.Class('btn-secondary'),
                                        h.Disabled(isWorking),
                                        h.OnClick(
                                          Message.ClickedProcessPrint({
                                            photoId: photo.id,
                                          }),
                                        ),
                                      ],
                                      ['Submit Spool'],
                                    )
                                  : h.empty,
                                h.button(
                                  [
                                    h.Class('btn-secondary'),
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
                                        h.Class('btn-secondary'),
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
                              ],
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
  )
}

function claimSurface(model: Model, h: HtmlBuilder<Message>): Html {
  const isWorking = ActivityStatus.guards.Working(model.status)
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)

  return h.section(
    [h.Class('surface-panel')],
    [
      h.h2([], ['QR Claim & Scoped Original Retrieval']),
      h.p(
        [],
        [
          isCompanion
            ? 'Paste a companion claim URL or bearer token to fetch the exact byte-for-byte original PNG from SQLite + filesystem (loopback only, 5-minute TTL, survives companion restart).'
            : 'Paste a browser-local claim ticket from the Capture Booth to retrieve the exact original bytes within this browser profile.',
        ],
      ),
      h.label(
        [],
        [
          'Claim ticket or loopback URL',
          h.input([
            h.Value(model.claimInput),
            h.OnInput(value => Message.UpdatedClaimInput({ value })),
          ]),
        ],
      ),
      h.div(
        [h.Class('action-row')],
        [
          h.button(
            [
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
          h.article(
            [h.Class('capture-card')],
            [
              h.img([
                h.Src(claimed.imageDataUrl),
                h.Alt('Retrieved original photograph'),
                h.Class('print'),
              ]),
              h.p(
                [h.Class('mono')],
                [`Verified exact original (${claimed.source}) · ${claimed.digest}`],
              ),
            ],
          ),
      }),
    ],
  )
}

function receiptsSurface(model: Model, h: HtmlBuilder<Message>): Html {
  return h.section(
    [h.Class('surface-panel')],
    [
      h.h2([], ['Album, Plan/Runtime/Receipt Discrepancy & 5-Axis Research']),
      h.div(
        [h.Class('three-col')],
        [
          h.div(
            [h.Class('card')],
            [
              h.h3([], ['1. Plan']),
              h.p([h.Class('mono')], [model.plan.provenance]),
              h.ul(
                [],
                Array.map(model.plan.resources, r =>
                  h.keyed('li')(r.id, [h.Class('mono')], [
                    `${r.id} (${r.type}) -> ${r.action}`,
                  ]),
                ),
              ),
            ],
          ),
          h.div(
            [h.Class('card')],
            [
              h.h3([], ['2. Runtime Bindings']),
              h.p(
                [h.Class('mono')],
                [
                  Option.match(model.maybeWrongBinding, {
                    onNone: () =>
                      model.plan.outputsSummary.join(' · ') || 'Bound to active host',
                    onSome: () =>
                      'MISMATCH INJECTED: print binding = unbound (spool omitted)',
                  }),
                ],
              ),
            ],
          ),
          h.div(
            [h.Class('card')],
            [
              h.h3([], ['3. Receipt']),
              Option.match(model.maybeWrongBinding, {
                onNone: () =>
                  h.p(
                    [h.Class('mono')],
                    [
                      model.album.receipts[0] ||
                        'No operations recorded yet. Capture or run a lifecycle check.',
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
      h.h3([], ['Paired Five-Axis Comparison: Manual Effect vs Native Alchemy']),
      h.p(
        [],
        [
          'Both implementations execute the exact same workflow function (0 lines changed) across all five APERTURE scaling axes.',
        ],
      ),
      h.table(
        [],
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
      h.h3([], ['Operation Receipts Log']),
      h.pre(
        [],
        [
          Array.match(model.album.receipts, {
            onEmpty: () => 'No operations recorded yet.',
            onNonEmpty: list => list.join('\n'),
          }),
        ],
      ),
      h.div(
        [h.Class('evidence-links')],
        [
          h.strong([], ['Sanitized Evidence Envelopes: ']),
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
  )
}

function visionChapter(h: HtmlBuilder<Message>): Html {
  return h.section(
    [h.Class('surface-panel')],
    [
      h.span(
        [h.Class('pill pill-warn')],
        ['CONCEPT ONLY · NOT AN OPERATING GLOBAL SERVICE'],
      ),
      h.h2([], ['Global · Cola Coca Campaign Recipes']),
      h.p(
        [],
        [
          'This chapter is a fictional campaign design sketch illustrating how the unchanged FRAME capture workflow could reuse different authority rules and supporting resources across activations.',
        ],
      ),
      h.div(
        [h.Class('three-col')],
        [
          h.article(
            [h.Class('card')],
            [
              h.h3([], ['Music Tour']),
              h.p(
                [],
                [
                  'Performer approval gate before any stage display projection. Reuses station A–E capture + operator moderation workflow.',
                ],
              ),
            ],
          ),
          h.article(
            [h.Class('card')],
            [
              h.h3([], ['Sports Fan Zone']),
              h.p(
                [],
                [
                  'Team-scoped entry grants and a timed judging window before public leaderboard reveal. Zero capture workflow rewrite.',
                ],
              ),
            ],
          ),
          h.article(
            [h.Class('card')],
            [
              h.h3([], ['Retail Pop-Up']),
              h.p(
                [],
                [
                  'Explicit customer opt-in + scoped QR retrieval before an in-store display or local print spool accepts a job.',
                ],
              ),
            ],
          ),
        ],
      ),
    ],
  )
}

// ROOT VIEW

export const view = (
  model: Model,
  h: HtmlBuilder<Message>,
): Document => {
  const chapterTitle = Chapter.match(model.chapter, {
    Birthday: () => 'Leni’s Garden Party',
    Festival: () => 'Lakeside Festival',
    Vision: () => 'Global · Cola Coca Concept',
  })

  return {
    title: `FRAME V2 · ${chapterTitle}`,
    body: h.main(
      [h.Class('frame cabinet')],
      [
        h.header(
          [h.Class('topbar')],
          [
            h.div(
              [],
              [
                h.span([h.Class('brand')], ['FRAME']),
                h.span(
                  [h.Class('tagline')],
                  [' · Infrastructure for experiences'],
                ),
              ],
            ),
            h.nav(
              [h.AriaLabel('Product chapters')],
              [
                h.button(
                  [
                    h.AriaPressed(
                      Chapter.guards.Birthday(model.chapter) ? 'true' : 'false',
                    ),
                    h.OnClick(
                      Message.SelectedChapter({ chapter: Chapter.Birthday() }),
                    ),
                  ],
                  ['Birthday'],
                ),
                h.button(
                  [
                    h.AriaPressed(
                      Chapter.guards.Festival(model.chapter) ? 'true' : 'false',
                    ),
                    h.OnClick(
                      Message.SelectedChapter({ chapter: Chapter.Festival() }),
                    ),
                  ],
                  ['Festival (A–E)'],
                ),
                h.button(
                  [
                    h.AriaPressed(
                      Chapter.guards.Vision(model.chapter) ? 'true' : 'false',
                    ),
                    h.OnClick(
                      Message.SelectedChapter({ chapter: Chapter.Vision() }),
                    ),
                  ],
                  ['Global · Cola Coca'],
                ),
              ],
            ),
          ],
        ),
        h.h1([], [chapterTitle]),
        runtimeBanner(model, h),
        Chapter.guards.Vision(model.chapter)
          ? visionChapter(h)
          : h.div(
              [],
              [
                h.nav(
                  [h.Class('surface-tabs'), h.AriaLabel('Operator surfaces')],
                  [
                    h.button(
                      [
                        h.AriaPressed(
                          Surface.guards.Booth(model.surface) ? 'true' : 'false',
                        ),
                        h.OnClick(
                          Message.SelectedSurface({ surface: Surface.Booth() }),
                        ),
                      ],
                      ['Capture Booth'],
                    ),
                    h.button(
                      [
                        h.AriaPressed(
                          Surface.guards.Composer(model.surface)
                            ? 'true'
                            : 'false',
                        ),
                        h.OnClick(
                          Message.SelectedSurface({
                            surface: Surface.Composer(),
                          }),
                        ),
                      ],
                      ['Infrastructure Composer'],
                    ),
                    h.button(
                      [
                        h.AriaPressed(
                          Surface.guards.Stage(model.surface) ? 'true' : 'false',
                        ),
                        h.OnClick(
                          Message.SelectedSurface({ surface: Surface.Stage() }),
                        ),
                      ],
                      ['Stage & Moderation'],
                    ),
                    h.button(
                      [
                        h.AriaPressed(
                          Surface.guards.Claim(model.surface) ? 'true' : 'false',
                        ),
                        h.OnClick(
                          Message.SelectedSurface({ surface: Surface.Claim() }),
                        ),
                      ],
                      ['QR Claim & Retrieval'],
                    ),
                    h.button(
                      [
                        h.AriaPressed(
                          Surface.guards.Receipts(model.surface)
                            ? 'true'
                            : 'false',
                        ),
                        h.OnClick(
                          Message.SelectedSurface({
                            surface: Surface.Receipts(),
                          }),
                        ),
                      ],
                      ['Album & Receipts'],
                    ),
                  ],
                ),
                statusStrip(model, h),
                Surface.match(model.surface, {
                  Booth: () => boothSurface(model, h),
                  Composer: () => composerSurface(model, h),
                  Stage: () => stageAndModerationSurface(model, h),
                  Claim: () => claimSurface(model, h),
                  Receipts: () => receiptsSurface(model, h),
                }),
              ],
            ),
      ],
    ),
  }
}
