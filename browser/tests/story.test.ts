import { Option } from 'effect'
import { Command, given, message, model, story } from 'foldkit/story'
import assert from 'node:assert/strict'
import test from 'node:test'

import {
  AccessBrowserAlbum,
  ConnectLocalCompanion,
  EnableWebcam,
  PreviewCompanionAlchemyPlan,
} from '../src/frame/command.ts'
import { Message, createInitialModel, parseInitialRoute, update } from '../src/frame/main.ts'
import {
  CameraState,
  Chapter,
  CompanionConnection,
  DEFAULT_FIVE_AXIS_ROWS,
  PrintCapability,
  RuntimeBackend,
  Surface,
  VolumeContractPreview,
  emptyAlbum,
} from '../src/frame/model.ts'
import { festivalMapOf, graphStateOf } from '../src/frame/projection.ts'
import { renderQrSvg } from '../src/frame/qr.ts'

test('Foldkit story: composer previews plan without auto-applying, tracks drift/release/wrong-binding, and derives SVG graph state', () => {
  const initial = createInitialModel(parseInitialRoute('?mode=festival&view=composer'))

  story(
    update,
    given(initial),
    model(m => {
      assert.equal(m.chapter._tag, 'Festival')
      assert.equal(m.surface._tag, 'Composer')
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
      assert.equal(m.runtimeBackend._tag, 'BrowserMemory')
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
            { id: 'virtual-ipp', type: 'FRAME.VirtualIppSpool', action: 'create' },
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
  )
})

test('Foldkit story: festival map projection reflects 5 stations and SVG QR generator emits valid vector modules', () => {
  const fest = createInitialModel(parseInitialRoute('?mode=festival&view=stage'))
  story(
    update,
    given(fest),
    message(Message.SelectedChapter({ chapter: Chapter.Vision() })),
    Command.expectNone(),
    model(m => {
      assert.equal(m.chapter._tag, 'Vision')
      const map = festivalMapOf(m)
      assert.equal(map.stations.length, 5)
    }),
    message(Message.SelectedSurface({ surface: Surface.Receipts() })),
    model(m => {
      assert.equal(m.surface._tag, 'Receipts')
    }),
  )

  const qr = renderQrSvg('http://127.0.0.1:41819/festival/original/sample-token')
  assert.match(qr, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/)
  assert.match(qr, /<path fill="#202f29" d="M/)
})
