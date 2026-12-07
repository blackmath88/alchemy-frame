import { Option } from 'effect'
import { Command, given, message, model, story } from 'foldkit/story'
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  AccessBrowserAlbum,
  CaptureDraftPhoto,
  ConnectLocalCompanion,
  EnableWebcam,
  PreviewCompanionAlchemyPlan,
} from '../src/frame/command.ts'
import {
  Message,
  createInitialModel,
  parseInitialRoute,
  update,
} from '../src/frame/main.ts'
import {
  BoothStage,
  CameraState,
  CompanionConnection,
  CountdownMode,
  DEFAULT_FIVE_AXIS_ROWS,
  PrintCapability,
  RuntimeBackend,
  VolumeContractPreview,
  WorkspaceMode,
  emptyAlbum,
  type PhotoRecord,
} from '../src/frame/model.ts'
import { festivalMapOf, graphStateOf } from '../src/frame/projection.ts'
import { renderQrSvg } from '../src/frame/qr.ts'

const sampleSavedPhoto: PhotoRecord = {
  id: 'lakeside-practice.A.0001',
  station: 'A',
  seq: 1,
  digest: 'sha256:0123456789ab',
  imageDataUrl: 'data:image/bmp;base64,Qk0=',
  maybeThumbDataUrl: Option.none(),
  maybePrintReceipt: Option.none(),
  ticket: 'ticket-sample-1',
  claimUrl: '?mode=birthday&view=claim&ticket=ticket-sample-1',
  qrDataUrl: 'data:image/svg+xml;utf8,<svg></svg>',
  expires: 9999999999999,
  revoked: false,
  approved: false,
  host: 'browser',
}

test('Foldkit story: Guest Photo Booth runs 3-2-1 countdown, draft review, retake discard, save commit, QR toggle, and digital print', () => {
  const initial = createInitialModel(parseInitialRoute('?mode=festival&station=A'))

  story(
    update,
    given(initial),
    model(m => {
      assert.ok(WorkspaceMode.guards.GuestBooth(m.workspaceMode))
      assert.ok(BoothStage.guards.Ready(m.boothStage))
      assert.ok(CountdownMode.guards.ThreeSeconds(m.countdownMode))
    }),
    // Start 3-second countdown
    message(Message.ClickedShutter()),
    Command.expectNone(),
    model(m => {
      assert.ok(BoothStage.guards.CountingDown(m.boothStage))
      assert.equal(m.boothStage.remaining, 3)
    }),
    // Subscription ticks 3 -> 2 -> 1 -> capture
    message(Message.TickedCountdown()),
    Command.expectNone(),
    model(m => {
      assert.ok(BoothStage.guards.CountingDown(m.boothStage))
      assert.equal(m.boothStage.remaining, 2)
    }),
    message(Message.TickedCountdown()),
    Command.expectNone(),
    model(m => {
      assert.ok(BoothStage.guards.CountingDown(m.boothStage))
      assert.equal(m.boothStage.remaining, 1)
    }),
    message(Message.TickedCountdown()),
    Command.expectExact(CaptureDraftPhoto),
    Command.resolve(
      CaptureDraftPhoto,
      Message.CompletedCaptureDraft({
        seq: 1,
        station: 'A',
        imageDataUrl: 'data:image/bmp;base64,Qk0=',
        digest: 'sha256:0123456789ab',
        maybeWebcamPngBase64: Option.none(),
      }),
    ),
    model(m => {
      assert.ok(BoothStage.guards.ReviewDraft(m.boothStage))
      assert.equal(m.album.photos.length, 0)
    }),
    // Retake discards uncommitted draft cleanly
    message(Message.ClickedRetake()),
    Command.expectNone(),
    model(m => {
      assert.ok(BoothStage.guards.Ready(m.boothStage))
      assert.equal(m.album.photos.length, 0)
    }),
    // Switch to Instant mode, capture, and Save
    message(Message.SelectedCountdownMode({ mode: CountdownMode.Instant() })),
    message(Message.ClickedShutter()),
    Command.expectExact(CaptureDraftPhoto),
    Command.resolve(
      CaptureDraftPhoto,
      Message.CompletedCaptureDraft({
        seq: 1,
        station: 'A',
        imageDataUrl: 'data:image/bmp;base64,Qk0=',
        digest: 'sha256:0123456789ab',
        maybeWebcamPngBase64: Option.none(),
      }),
    ),
    message(Message.ClickedSaveDraft()),
    Command.expectExact(AccessBrowserAlbum),
    Command.resolve(
      AccessBrowserAlbum,
      Message.SucceededLoadAlbum({
        attempt: 1,
        album: {
          ...emptyAlbum('saved-epoch'),
          photos: [sampleSavedPhoto],
          receipts: ['stored · lakeside-practice.A.0001 · deadbeef'],
        },
        statusMessage: 'stored · lakeside-practice.A.0001 · deadbeef',
      }),
    ),
    model(m => {
      assert.ok(BoothStage.guards.ReviewSaved(m.boothStage))
      assert.equal(m.boothStage.photoId, sampleSavedPhoto.id)
      assert.equal(m.boothStage.showQr, true)
    }),
    // Toggle QR visibility
    message(Message.ClickedToggleQr()),
    model(m => {
      assert.ok(BoothStage.guards.ReviewSaved(m.boothStage))
      assert.equal(m.boothStage.showQr, false)
    }),
    // Guest print submits digital spool job
    message(Message.ClickedGuestPrint({ photoId: sampleSavedPhoto.id })),
    Command.expectExact(AccessBrowserAlbum),
    Command.resolve(
      AccessBrowserAlbum,
      Message.SucceededLoadAlbum({
        album: {
          ...emptyAlbum('saved-epoch'),
          photos: [
            {
              ...sampleSavedPhoto,
              maybePrintReceipt: Option.some('Digital print completed · job-1'),
            },
          ],
          receipts: ['Digital print completed · job-1'],
        },
        statusMessage: 'Digital print completed · job-1',
      }),
    ),
    model(m => {
      assert.ok(Option.isSome(m.album.photos[0].maybePrintReceipt))
    }),
  )
})

test('Foldkit story: composer previews plan without auto-applying, tracks drift/release/wrong-binding, and derives SVG graph state', () => {
  const initial = createInitialModel(
    parseInitialRoute('?mode=festival&view=composer'),
  )

  story(
    update,
    given(initial),
    model(m => {
      assert.equal(m.chapter._tag, 'Festival')
      assert.ok(WorkspaceMode.guards.OperatorInfra(m.workspaceMode))
      assert.equal(m.appliedConfigSignature, 'unapplied')
      assert.equal(m.plan.source, 'browser-simulation')
      assert.equal(m.plan.hasChanges, true)
    }),
    // Change print capability to VirtualIpp -> previews plan without applying
    message(
      Message.UpdatedComposerConfig({
        config: {
          ...initial.composer,
          printCapability: PrintCapability.VirtualIpp(),
        },
      }),
    ),
    Command.expectNone(),
    model(m => {
      assert.equal(m.appliedConfigSignature, 'unapplied')
      assert.equal(m.plan.hasChanges, true)
      const graph = graphStateOf(m)
      const ippNode = graph.nodes.find(n => n.id === 'virtual-ipp')
      assert.equal(ippNode?.state, 'planned-create')
    }),
    // Apply plan -> becomes active/noop
    message(Message.ClickedApplyPlan()),
    Command.expectNone(),
    model(m => {
      assert.equal(m.plan.hasChanges, false)
      const graph = graphStateOf(m)
      const ippNode = graph.nodes.find(n => n.id === 'virtual-ipp')
      assert.equal(ippNode?.state, 'active')
    }),
    // Introduce drift -> workspace reflects driftDetected
    message(Message.ClickedIntroduceDrift()),
    model(m => {
      assert.equal(m.plan.driftDetected, true)
      const graph = graphStateOf(m)
      const wsNode = graph.nodes.find(n => n.id === 'workspace')
      assert.equal(wsNode?.state, 'drifted')
    }),
    // Test missing spool binding negative control
    message(Message.ClickedTestWrongBinding()),
    model(m => {
      assert.ok(Option.isSome(m.maybeWrongBinding))
      assert.equal(m.maybeWrongBinding.value.error, 'wrong-binding')
      const graph = graphStateOf(m)
      assert.equal(graph.hasWrongBinding, true)
      const ippNode = graph.nodes.find(n => n.id === 'virtual-ipp')
      assert.equal(ippNode?.state, 'missing-binding')
    }),
    // Release stack -> originals retained
    message(Message.ClickedReleaseStack()),
    model(m => {
      assert.equal(m.plan.released, true)
      assert.equal(m.plan.sentinelRetained, true)
    }),
  )
})

test('Foldkit story: opt-in webcam refusal falls back cleanly, and opt-in companion connection isolates state without implicit migration', () => {
  const initial = createInitialModel(parseInitialRoute('?mode=birthday'))

  story(
    update,
    given(initial),
    model(m => {
      assert.ok(WorkspaceMode.guards.GuestBooth(m.workspaceMode))
      assert.equal(m.runtimeBackend._tag, 'BrowserIndexedDb')
      assert.equal(m.companion._tag, 'OfflineStatic')
      assert.equal(m.camera._tag, 'Synthetic')
    }),
    // Explicit opt-in webcam click emits EnableWebcam command and handles refusal cleanly
    message(Message.ClickedToggleCamera()),
    Command.expectExact(EnableWebcam),
    Command.resolve(
      EnableWebcam,
      Message.FailedEnableCamera({
        reason: 'Webcam access refused (NotAllowedError). Synthetic camera active.',
      }),
    ),
    model(m => {
      assert.ok(CameraState.guards.Unavailable(m.camera))
    }),
    // Navigate into Operator -> Infrastructure & Research
    message(Message.ClickedOpenOperator()),
    model(m => {
      assert.ok(WorkspaceMode.guards.OperatorEvents(m.workspaceMode))
    }),
    message(
      Message.SelectedWorkspaceMode({ mode: WorkspaceMode.OperatorInfra() }),
    ),
    model(m => {
      assert.ok(WorkspaceMode.guards.OperatorInfra(m.workspaceMode))
    }),
    // Explicit opt-in companion connection
    message(Message.ClickedConnectCompanion()),
    Command.expectExact(ConnectLocalCompanion),
    Command.resolve(
      ConnectLocalCompanion,
      Message.SucceededConnectCompanion({
        origin: 'http://127.0.0.1:41819',
        album: emptyAlbum('companion-sqlite'),
        plan: {
          source: 'native-alchemy-companion',
          resources: [
            { id: 'workspace', type: 'FRAME.Workspace', action: 'noop' },
            { id: 'catalog', type: 'FRAME.Catalog', action: 'noop' },
            { id: 'file-spool', type: 'FRAME.FileSpool', action: 'noop' },
          ],
          edges: [
            ['catalog', 'workspace'],
            ['file-spool', 'workspace'],
          ],
          hasChanges: false,
          driftDetected: false,
          released: false,
          sentinelRetained: true,
          provenance: 'alchemy/Plan.make',
          outputsSummary: ['directory: event'],
        },
        virtualIppActive: false,
        virtualIppPort: Option.none(),
        comparisonRows: [...DEFAULT_FIVE_AXIS_ROWS],
      }),
    ),
    model(m => {
      assert.ok(RuntimeBackend.guards.LocalCompanion(m.runtimeBackend))
      assert.ok(CompanionConnection.guards.Connected(m.companion))
    }),
    // Changing composer config while connected dispatches real companion Plan.make preview
    message(
      Message.UpdatedComposerConfig({
        config: {
          ...initial.composer,
          eventProfile: 'festival',
          printCapability: PrintCapability.VirtualIpp(),
          volumePreview: VolumeContractPreview.UsbUdisks2(),
        },
      }),
    ),
    Command.expectExact(PreviewCompanionAlchemyPlan),
    Command.resolve(
      PreviewCompanionAlchemyPlan,
      Message.SucceededPreviewPlan({
        plan: {
          source: 'native-alchemy-companion',
          resources: [
            { id: 'workspace', type: 'FRAME.Workspace', action: 'update' },
            { id: 'catalog', type: 'FRAME.Catalog', action: 'noop' },
            {
              id: 'virtual-ipp',
              type: 'FRAME.VirtualIppSpool',
              action: 'create',
            },
          ],
          edges: [
            ['catalog', 'workspace'],
            ['virtual-ipp', 'workspace'],
          ],
          hasChanges: true,
          driftDetected: false,
          released: false,
          sentinelRetained: true,
          provenance: 'alchemy/Plan.make (preview only)',
          outputsSummary: [],
        },
        statusMessage: 'Plan previewed',
      }),
    ),
    // Disconnect returns to separate browser IndexedDB album
    message(Message.ClickedDisconnectCompanion()),
    Command.expectExact(AccessBrowserAlbum),
    Command.resolve(
      AccessBrowserAlbum,
      Message.SucceededLoadAlbum({
        album: emptyAlbum('browser-idb'),
        statusMessage: 'Browser album ready (IndexedDB)',
      }),
    ),
    model(m => {
      assert.ok(RuntimeBackend.guards.BrowserIndexedDb(m.runtimeBackend))
      assert.ok(CompanionConnection.guards.OfflineStatic(m.companion))
    }),
    // Return cleanly to Guest Photo Booth
    message(Message.ClickedReturnToBooth()),
    model(m => {
      assert.ok(WorkspaceMode.guards.GuestBooth(m.workspaceMode))
    }),
  )
})

test('Foldkit story: festival map projection reflects 5 stations and SVG QR generator emits crisp graphite vector modules', () => {
  const fest = createInitialModel(parseInitialRoute('?mode=festival&view=stage'))
  story(
    update,
    given(fest),
    model(m => {
      assert.ok(WorkspaceMode.guards.OperatorEvents(m.workspaceMode))
      const map = festivalMapOf(m)
      assert.equal(map.stations.length, 5)
    }),
    message(
      Message.SelectedWorkspaceMode({ mode: WorkspaceMode.OperatorInfra() }),
    ),
    model(m => {
      assert.ok(WorkspaceMode.guards.OperatorInfra(m.workspaceMode))
    }),
  )

  const qr = renderQrSvg(
    'http://127.0.0.1:41819/festival/original/sample-token',
  )
  assert.match(qr, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.match(qr, /<path fill="#111214" d="M/)
})

test('only the current save attempt can acknowledge the exact draft record', () => {
  const start = createInitialModel(parseInitialRoute('?mode=festival&view=booth&station=A'))
  const draft = update(
    start,
    Message.CompletedCaptureDraft({
      seq: 1,
      station: 'A',
      imageDataUrl: sampleSavedPhoto.imageDataUrl,
      digest: sampleSavedPhoto.digest,
      maybeWebcamPngBase64: Option.none(),
    }),
  ).model
  const saving = update(draft, Message.ClickedSaveDraft()).model
  const acknowledge = (
    attempt: number | undefined,
    photos: Array<PhotoRecord>,
  ) =>
    Message.SucceededLoadAlbum({
      attempt,
      album: { ...emptyAlbum(), photos },
      statusMessage: 'Stored',
    })
  assert.equal(
    update(saving, acknowledge(undefined, [sampleSavedPhoto])).model,
    saving,
  )
  const wrong = { ...sampleSavedPhoto, id: 'unrelated' }
  const refused = update(saving, acknowledge(1, [wrong])).model
  assert.deepEqual(refused.boothStage._tag, 'ReviewDraft')
  const retry = update(refused, Message.ClickedSaveDraft()).model
  assert.equal(update(retry, acknowledge(1, [sampleSavedPhoto])).model, retry)
  assert.equal(
    update(
      retry,
      Message.FailedLoadAlbum({ attempt: 1, error: 'late failure' }),
    ).model,
    retry,
  )
  const damaged = update(
    retry,
    acknowledge(2, [{ ...sampleSavedPhoto, imageDataUrl: 'changed' }]),
  ).model
  assert.equal(damaged.boothStage._tag, 'ReviewDraft')
  const saved = update(retry, acknowledge(2, [sampleSavedPhoto, wrong])).model
  assert.ok(BoothStage.guards.ReviewSaved(saved.boothStage))
  assert.equal(saved.boothStage.photoId, sampleSavedPhoto.id)
})
