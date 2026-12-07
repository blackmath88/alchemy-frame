import { Array, Option } from 'effect'
import type { Update } from 'foldkit'
import { modifyFields } from 'foldkit/struct'

import {
  AccessBrowserAlbum,
  ApplyCompanionAlchemyPlan,
  CaptureCompanionPhoto,
  ConnectLocalCompanion,
  DisableWebcam,
  EnableWebcam,
  IntroduceCompanionDrift,
  ModerateCompanionPhoto,
  PreviewCompanionAlchemyPlan,
  PrintCompanionPhoto,
  RedeemBrowserTicket,
  RedeemCompanionTicket,
  RefreshCompanionAlbum,
  ReleaseCompanionStack,
  RevokeCompanionClaim,
  RunCompanionVolumeContract,
  RunCompanionWrongBinding,
} from './command.ts'
import { Message } from './message.ts'
import {
  ActivityStatus,
  CameraState,
  Chapter,
  CompanionConnection,
  DEFAULT_FIVE_AXIS_ROWS,
  RuntimeBackend,
  StorageBackend,
  Surface,
  VolumeContractPreview,
  configSignature,
  emptyAlbum,
  initialComposerFor,
  type ComposerConfig,
  type Model,
  type RoleId,
  type StationId,
} from './model.ts'
import { buildOfflinePlan } from './projection.ts'

export interface InitialRouteOptions {
  readonly chapter: Chapter
  readonly surface: Surface
  readonly sessionScope: string
  readonly selectedStation: StationId
  readonly persistent: boolean
  readonly role: RoleId
  readonly initialTicket: string
}

export function parseInitialRoute(search: string): InitialRouteOptions {
  const params = new URLSearchParams(search)
  const modeParam = params.get('mode') || 'birthday'
  const chapter =
    modeParam === 'festival'
      ? Chapter.Festival()
      : modeParam === 'vision'
        ? Chapter.Vision()
        : Chapter.Birthday()

  const viewParam = params.get('view') || 'booth'
  const surface =
    viewParam === 'composer'
      ? Surface.Composer()
      : viewParam === 'stage' || viewParam === 'operations'
        ? Surface.Stage()
        : viewParam === 'claim'
          ? Surface.Claim()
          : viewParam === 'receipts'
            ? Surface.Receipts()
            : Surface.Booth()

  const stationParam = params.get('station') || 'A'
  const selectedStation: StationId = (
    ['A', 'B', 'C', 'D', 'E'] as const
  ).includes(stationParam as StationId)
    ? (stationParam as StationId)
    : 'A'

  const isBirthday = Chapter.guards.Birthday(chapter)
  const sessionScope = isBirthday
    ? 'leni-garden'
    : 'lakeside-' + (params.get('session') || 'practice').slice(0, 48)
  const persistent = !isBirthday || params.get('store') === 'device'
  const role: RoleId = viewParam === 'operations' ? 'reviewer' : 'station'
  const initialTicket = params.get('ticket') || ''

  return {
    chapter,
    surface,
    sessionScope,
    selectedStation,
    persistent,
    role,
    initialTicket,
  }
}

export function createInitialModel(options: InitialRouteOptions): Model {
  const composer = initialComposerFor(options.chapter, options.persistent)
  const sig = configSignature(composer)
  const runtimeBackend = options.persistent
    ? RuntimeBackend.BrowserIndexedDb()
    : RuntimeBackend.BrowserMemory()
  return {
    chapter: options.chapter,
    surface: options.surface,
    sessionScope: options.sessionScope,
    selectedStation: options.selectedStation,
    role: options.role,
    runtimeBackend,
    companion: CompanionConnection.OfflineStatic(),
    camera: CameraState.Synthetic(),
    status: ActivityStatus.Idle({ message: 'Opening browser album…' }),
    album: emptyAlbum(),
    composer,
    plan: buildOfflinePlan(composer, 'unapplied', sig),
    maybeSelectedGraphNode: Option.some('workspace'),
    claimInput: options.initialTicket,
    maybeClaimedPhoto: Option.none(),
    maybeWrongBinding: Option.none(),
    maybeVolumeReceipt: Option.none(),
    comparisonRows: [...DEFAULT_FIVE_AXIS_ROWS],
    appliedConfigSignature: 'unapplied',
  }
}

function isCompanionActive(model: Model): boolean {
  return RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
}

function eventNameOf(model: Model): 'birthday' | 'festival' {
  return Chapter.guards.Birthday(model.chapter) ? 'birthday' : 'festival'
}

function isBrowserPersistent(model: Model): boolean {
  return RuntimeBackend.guards.BrowserIndexedDb(model.runtimeBackend)
}

function nextStationSeq(model: Model): number {
  const stationPhotos = Array.filter(
    model.album.photos,
    p => p.station === model.selectedStation,
  )
  return (
    1 +
    Array.reduce(stationPhotos, 0, (acc, p) => (p.seq > acc ? p.seq : acc))
  )
}

function readAlbumCommand(model: Model) {
  if (isCompanionActive(model)) {
    return RefreshCompanionAlbum({ event: eventNameOf(model) })
  }
  return AccessBrowserAlbum({
    scope: model.sessionScope,
    persistent: isBrowserPersistent(model),
    action: 'read',
    role: model.role,
    station: model.selectedStation,
    epoch: model.album.epoch,
    photoId: '',
    seq: 0,
  })
}

// INIT

export const initFor = (options: InitialRouteOptions) => (): Update.Return<Model, Message> => {
  const model = createInitialModel(options)
  return {
    model,
    commands: [readAlbumCommand(model)],
  }
}

// UPDATE

export type UpdateReturn = Update.Return<Model, Message>

export const update = (model: Model, message: Message): UpdateReturn =>
  Message.match<UpdateReturn>(message, {
    SelectedChapter: ({ chapter }) => {
      const persistent = !Chapter.guards.Birthday(chapter)
      const composer = initialComposerFor(chapter, persistent)
      const nextBackend = isCompanionActive(model)
        ? model.runtimeBackend
        : persistent
          ? RuntimeBackend.BrowserIndexedDb()
          : RuntimeBackend.BrowserMemory()
      const nextScope = Chapter.guards.Birthday(chapter)
        ? 'leni-garden'
        : model.sessionScope.startsWith('lakeside-')
          ? model.sessionScope
          : 'lakeside-practice'
      const nextStation: StationId = Chapter.guards.Birthday(chapter)
        ? 'A'
        : model.selectedStation
      const sig = configSignature(composer)
      const nextModel = modifyFields(model, {
        chapter: () => chapter,
        sessionScope: () => nextScope,
        selectedStation: () => nextStation,
        runtimeBackend: () => nextBackend,
        composer: () => composer,
        plan: () =>
          buildOfflinePlan(composer, model.appliedConfigSignature, sig),
        status: () =>
          ActivityStatus.Working({
            message: Chapter.match(chapter, {
              Birthday: () => 'Switched to Birthday chapter',
              Festival: () => 'Switched to Lakeside Festival chapter',
              Vision: () => 'Viewing Global · Cola Coca concept chapter',
            }),
          }),
      })
      if (Chapter.guards.Vision(chapter)) {
        return { model: nextModel }
      }
      return { model: nextModel, commands: [readAlbumCommand(nextModel)] }
    },

    SelectedSurface: ({ surface }) => ({
      model: modifyFields(model, {
        surface: () => surface,
        role: current =>
          Surface.guards.Stage(surface) ? 'reviewer' : current,
      }),
    }),

    SelectedStation: ({ station }) => ({
      model: modifyFields(model, {
        selectedStation: () => station,
        role: () => 'station',
      }),
    }),

    SelectedRole: ({ role }) => ({
      model: modifyFields(model, { role: () => role }),
    }),

    SelectedBrowserStorage: ({ persistent }) => {
      const nextBackend = persistent
        ? RuntimeBackend.BrowserIndexedDb()
        : RuntimeBackend.BrowserMemory()
      const nextComposer: ComposerConfig = {
        ...model.composer,
        storageBackend: persistent
          ? StorageBackend.IndexedDb()
          : StorageBackend.Memory(),
      }
      const nextModel = modifyFields(model, {
        runtimeBackend: () => nextBackend,
        composer: () => nextComposer,
        plan: () =>
          buildOfflinePlan(
            nextComposer,
            model.appliedConfigSignature,
            configSignature(nextComposer),
          ),
        status: () =>
          ActivityStatus.Working({
            message: persistent
              ? 'Switching to Browser IndexedDB album (separate from memory)…'
              : 'Switching to Browser Memory album (clears on reload)…',
          }),
      })
      return { model: nextModel, commands: [readAlbumCommand(nextModel)] }
    },

    RequestedRefreshAlbum: () => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Working({ message: 'Refreshing album…' }),
      }),
      commands: [readAlbumCommand(model)],
    }),

    SucceededLoadAlbum: ({ album, statusMessage }) => ({
      model: modifyFields(model, {
        album: () => album,
        status: () => ActivityStatus.Ready({ message: statusMessage }),
      }),
    }),

    FailedLoadAlbum: ({ error }) => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    ClickedCapture: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: `Capturing on companion station ${model.selectedStation}…`,
              }),
          }),
          commands: [
            CaptureCompanionPhoto({
              event: eventNameOf(model),
              station: model.selectedStation,
              photoId: '',
              conflict: false,
              useWebcam: CameraState.guards.LiveWebcam(model.camera),
            }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: `Capturing on browser station ${model.selectedStation}…`,
            }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'capture',
            role: 'station',
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId: '',
            seq: nextStationSeq(model),
          }),
        ],
      }
    },

    ClickedRetryCapture: ({ photoId }) => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: `Retrying idempotent capture ${photoId}…`,
              }),
          }),
          commands: [
            CaptureCompanionPhoto({
              event: eventNameOf(model),
              station: model.selectedStation,
              photoId,
              conflict: false,
              useWebcam: false,
            }),
          ],
        }
      }
      const target = Array.findFirst(model.album.photos, p => p.id === photoId)
      const seq = Option.match(target, {
        onNone: () => 1,
        onSome: p => p.seq,
      })
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: `Retrying capture ${photoId}…`,
            }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'retry',
            role: 'station',
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId,
            seq,
          }),
        ],
      }
    },

    ClickedConflictCapture: ({ photoId }) => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: `Testing conflicting bytes for ${photoId}…`,
              }),
          }),
          commands: [
            CaptureCompanionPhoto({
              event: eventNameOf(model),
              station: model.selectedStation,
              photoId,
              conflict: true,
              useWebcam: false,
            }),
          ],
        }
      }
      const target = Array.findFirst(model.album.photos, p => p.id === photoId)
      const seq = Option.match(target, {
        onNone: () => 1,
        onSome: p => p.seq,
      })
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: `Testing conflicting bytes for ${photoId}…`,
            }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'conflict',
            role: 'station',
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId,
            seq,
          }),
        ],
      }
    },

    ClickedRegisterArtistStation: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Ready({
                message: 'Artist lounge station E is already scoped by companion grants.',
              }),
          }),
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({ message: 'Registering artist lounge E…' }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'expand',
            role: model.role,
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId: '',
            seq: 0,
          }),
        ],
      }
    },

    ClickedProcessPrint: ({ photoId }) => {
      if (isCompanionActive(model)) {
        const target = Array.findFirst(model.album.photos, p => p.id === photoId)
        const station = Option.match(target, {
          onNone: () => model.selectedStation,
          onSome: p => p.station,
        })
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: `Submitting ${photoId} to companion spool…`,
              }),
          }),
          commands: [
            PrintCompanionPhoto({
              event: eventNameOf(model),
              station,
              photoId,
            }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: 'Processing next digital print job…',
            }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'process',
            role: model.role,
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId,
            seq: 0,
          }),
        ],
      }
    },

    ClickedToggleConsumer: () => ({
      model: modifyFields(model, {
        status: () =>
          ActivityStatus.Working({
            message: model.album.consumerReady
              ? 'Pausing print consumer…'
              : 'Resuming print consumer…',
          }),
      }),
      commands: [
        AccessBrowserAlbum({
          scope: model.sessionScope,
          persistent: isBrowserPersistent(model),
          action: model.album.consumerReady ? 'pause' : 'resume',
          role: model.role,
          station: model.selectedStation,
          epoch: model.album.epoch,
          photoId: '',
          seq: 0,
        }),
      ],
    }),

    ClickedApprovePhoto: ({ photoId, station }) => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({ message: `Approving ${photoId}…` }),
          }),
          commands: [
            ModerateCompanionPhoto({
              event: eventNameOf(model),
              station,
              photoId,
              approved: true,
            }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({ message: `Approving ${photoId}…` }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'approve',
            role: model.role,
            station,
            epoch: model.album.epoch,
            photoId,
            seq: 0,
          }),
        ],
      }
    },

    ClickedWithdrawPhoto: ({ photoId, station }) => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({ message: `Withdrawing ${photoId}…` }),
          }),
          commands: [
            ModerateCompanionPhoto({
              event: eventNameOf(model),
              station,
              photoId,
              approved: false,
            }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({ message: `Withdrawing ${photoId}…` }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'withdraw',
            role: model.role,
            station,
            epoch: model.album.epoch,
            photoId,
            seq: 0,
          }),
        ],
      }
    },

    ClickedRevokeTicket: ({ photoId, token }) => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({ message: `Revoking claim token…` }),
          }),
          commands: [
            RevokeCompanionClaim({ event: eventNameOf(model), token }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({ message: `Revoking ticket for ${photoId}…` }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'revoke',
            role: model.role,
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId,
            seq: 0,
          }),
        ],
      }
    },

    ClickedExpireTicket: ({ photoId }) => ({
      model: modifyFields(model, {
        status: () =>
          ActivityStatus.Working({ message: `Expiring ticket for ${photoId}…` }),
      }),
      commands: [
        AccessBrowserAlbum({
          scope: model.sessionScope,
          persistent: isBrowserPersistent(model),
          action: 'expire',
          role: model.role,
          station: model.selectedStation,
          epoch: model.album.epoch,
          photoId,
          seq: 0,
        }),
      ],
    }),

    ClickedResetAlbum: () => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Working({ message: 'Resetting browser album…' }),
      }),
      commands: [
        AccessBrowserAlbum({
          scope: model.sessionScope,
          persistent: isBrowserPersistent(model),
          action: 'reset',
          role: model.role,
          station: model.selectedStation,
          epoch: model.album.epoch,
          photoId: '',
          seq: 0,
        }),
      ],
    }),

    ClickedToggleCamera: () => {
      if (CameraState.guards.LiveWebcam(model.camera)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({ message: 'Stopping local webcam…' }),
          }),
          commands: [DisableWebcam()],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: 'Requesting local webcam access (explicit user opt-in)…',
            }),
        }),
        commands: [EnableWebcam()],
      }
    },

    CompletedEnableCamera: ({ label }) => ({
      model: modifyFields(model, {
        camera: () => CameraState.LiveWebcam({ label }),
        status: () =>
          ActivityStatus.Ready({
            message: `Local webcam active (${label}). Captures stay local.`,
          }),
      }),
    }),

    CompletedDisableCamera: () => ({
      model: modifyFields(model, {
        camera: () => CameraState.Synthetic(),
        status: () =>
          ActivityStatus.Ready({
            message: 'Webcam stopped. Synthetic deterministic camera active.',
          }),
      }),
    }),

    FailedEnableCamera: ({ reason }) => ({
      model: modifyFields(model, {
        camera: () => CameraState.Unavailable({ reason }),
        status: () => ActivityStatus.Failed({ message: reason }),
      }),
    }),

    UpdatedClaimInput: ({ value }) => ({
      model: modifyFields(model, {
        claimInput: () => value,
        maybeClaimedPhoto: () => Option.none(),
      }),
    }),

    ClickedRetrieveClaim: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Retrieving byte-for-byte original PNG from companion…',
              }),
          }),
          commands: [
            RedeemCompanionTicket({
              event: eventNameOf(model),
              ticket: model.claimInput,
            }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: 'Retrieving original from browser album…',
            }),
        }),
        commands: [
          RedeemBrowserTicket({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            ticket: model.claimInput,
          }),
        ],
      }
    },

    SucceededRetrieveClaim: ({ result }) => ({
      model: modifyFields(model, {
        maybeClaimedPhoto: () => Option.some(result),
        status: () =>
          ActivityStatus.Ready({
            message: `Original retrieved (${result.source}) · ${result.digest}`,
          }),
      }),
    }),

    FailedRetrieveClaim: ({ error }) => ({
      model: modifyFields(model, {
        maybeClaimedPhoto: () => Option.none(),
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    UpdatedComposerConfig: ({ config }) => {
      const nextSig = configSignature(config)
      const nextPlan = buildOfflinePlan(
        config,
        model.appliedConfigSignature,
        nextSig,
      )
      const nextModel = modifyFields(model, {
        composer: () => config,
        plan: () => nextPlan,
        maybeWrongBinding: () => Option.none(),
        status: () =>
          ActivityStatus.Ready({
            message: isCompanionActive(model)
              ? 'Configuration changed — previewing real native Alchemy plan (not applied).'
              : 'Configuration changed — showing offline browser plan simulation (not applied).',
          }),
      })
      if (isCompanionActive(model)) {
        return {
          model: nextModel,
          commands: [PreviewCompanionAlchemyPlan({ config })],
        }
      }
      return { model: nextModel }
    },

    ClickedSelectGraphNode: ({ nodeId }) => ({
      model: modifyFields(model, {
        maybeSelectedGraphNode: () => Option.some(nodeId),
      }),
    }),

    ClickedPreviewPlan: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Computing native Alchemy Plan.make (preview only)…',
              }),
          }),
          commands: [PreviewCompanionAlchemyPlan({ config: model.composer })],
        }
      }
      const nextPlan = buildOfflinePlan(
        model.composer,
        model.appliedConfigSignature,
        configSignature(model.composer),
      )
      return {
        model: modifyFields(model, {
          plan: () => nextPlan,
          status: () =>
            ActivityStatus.Ready({
              message:
                'Browser simulation plan refreshed (offline — never silently applied).',
            }),
        }),
      }
    },

    SucceededPreviewPlan: ({ plan, statusMessage }) => ({
      model: modifyFields(model, {
        plan: () => plan,
        status: () => ActivityStatus.Ready({ message: statusMessage }),
      }),
    }),

    FailedPreviewPlan: ({ error }) => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    ClickedApplyPlan: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Running native Alchemy Apply.apply…',
              }),
          }),
          commands: [ApplyCompanionAlchemyPlan({ config: model.composer })],
        }
      }
      const sig = configSignature(model.composer)
      const appliedPlan = buildOfflinePlan(model.composer, sig, sig)
      return {
        model: modifyFields(model, {
          appliedConfigSignature: () => sig,
          plan: () => appliedPlan,
          maybeWrongBinding: () => Option.none(),
          status: () =>
            ActivityStatus.Ready({
              message:
                'Applied in offline browser simulation (connect local companion for real Alchemy Apply.apply).',
            }),
        }),
      }
    },

    SucceededApplyPlan: ({
      plan,
      appliedSignature,
      statusMessage,
      virtualIppActive,
      virtualIppPort,
    }) => ({
      model: modifyFields(model, {
        plan: () => plan,
        appliedConfigSignature: () => appliedSignature,
        maybeWrongBinding: () => Option.none(),
        companion: current =>
          CompanionConnection.match(current, {
            Connected: c =>
              CompanionConnection.Connected({
                origin: c.origin,
                virtualIppActive,
                virtualIppPort,
              }),
            OfflineStatic: () => current,
            Connecting: () => current,
            Unavailable: () => current,
          }),
        status: () => ActivityStatus.Ready({ message: statusMessage }),
      }),
    }),

    FailedApplyPlan: ({ error }) => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    ClickedIntroduceDrift: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Introducing test-owned drift in event/profile.json…',
              }),
          }),
          commands: [IntroduceCompanionDrift()],
        }
      }
      const driftPlan = buildOfflinePlan(
        model.composer,
        model.appliedConfigSignature,
        configSignature(model.composer),
        { drift: true },
      )
      return {
        model: modifyFields(model, {
          plan: () => driftPlan,
          status: () =>
            ActivityStatus.Ready({
              message:
                'Simulated registration drift (offline). Click Apply Plan to repair.',
            }),
        }),
      }
    },

    ClickedReleaseStack: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Releasing Alchemy registration (retaining originals)…',
              }),
          }),
          commands: [ReleaseCompanionStack()],
        }
      }
      const releasedPlan = buildOfflinePlan(
        model.composer,
        model.appliedConfigSignature,
        configSignature(model.composer),
        { released: true, sentinelRetained: true },
      )
      return {
        model: modifyFields(model, {
          plan: () => releasedPlan,
          appliedConfigSignature: () => 'unapplied',
          status: () =>
            ActivityStatus.Ready({
              message:
                'Simulated stack release: registration removed, original photos retained.',
            }),
        }),
      }
    },

    ClickedTestWrongBinding: () => {
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message:
                  'Running missing-spool-binding negative control against companion…',
              }),
          }),
          commands: [RunCompanionWrongBinding()],
        }
      }
      const simulatedReceipt = {
        operation: 'enqueue',
        outcome: 'denied',
        error: 'wrong-binding',
        provenance:
          'Browser simulation of Catalog.print refusal when runtime spool binding is omitted (see evidence/v2/lifecycle-receipt.json for recorded native-local proof)',
      }
      return {
        model: modifyFields(model, {
          maybeWrongBinding: () => Option.some(simulatedReceipt),
          status: () =>
            ActivityStatus.Failed({
              message:
                'Negative control (simulated offline): enqueue -> denied (wrong-binding). Plan declares spool, runtime omits it.',
            }),
        }),
      }
    },

    SucceededWrongBindingCheck: ({ receipt, statusMessage }) => ({
      model: modifyFields(model, {
        maybeWrongBinding: () => Option.some(receipt),
        status: () => ActivityStatus.Failed({ message: statusMessage }),
      }),
    }),

    ClickedTestVolumeContract: ({ simulateMismatch }) => {
      const kind = VolumeContractPreview.match(model.composer.volumePreview, {
        None: () => 'usb-udisks2' as const,
        UsbUdisks2: () => 'usb-udisks2' as const,
        NasSmb: () => 'nas-smb' as const,
      })
      if (isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: `Evaluating ${kind} preview contract fixture on companion…`,
              }),
          }),
          commands: [RunCompanionVolumeContract({ kind, simulateMismatch })],
        }
      }
      const receipt = {
        kind,
        mode: 'preview-fixture-only (browser offline)',
        outcome: simulateMismatch ? 'refused' : 'verified',
        maybeError: simulateMismatch
          ? Option.some(kind === 'usb-udisks2' ? 'wrong volume' : 'wrong share')
          : Option.none(),
        boundary:
          'Preview-only contract fixture: validates UDisks2/SMB JSON shape against an owned .frame-volume marker. Never mounts OS devices or contacts appliances.',
      }
      return {
        model: modifyFields(model, {
          maybeVolumeReceipt: () => Option.some(receipt),
          status: () =>
            simulateMismatch
              ? ActivityStatus.Failed({
                  message: `Preview fixture refused: ${Option.getOrElse(receipt.maybeError, () => 'mismatch')}`,
                })
              : ActivityStatus.Ready({
                  message: `Preview fixture verified (${kind} — no physical mount).`,
                }),
        }),
      }
    },

    SucceededVolumeContractCheck: ({ receipt, statusMessage }) => ({
      model: modifyFields(model, {
        maybeVolumeReceipt: () => Option.some(receipt),
        status: () =>
          Option.isSome(receipt.maybeError)
            ? ActivityStatus.Failed({ message: statusMessage })
            : ActivityStatus.Ready({ message: statusMessage }),
      }),
    }),

    FailedLifecycleOperation: ({ error }) => ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    ClickedConnectCompanion: () => ({
      model: modifyFields(model, {
        companion: () => CompanionConnection.Connecting(),
        status: () =>
          ActivityStatus.Working({
            message:
              'Connecting to local companion at /api/frame/status (explicit opt-in)…',
          }),
      }),
      commands: [ConnectLocalCompanion({ event: eventNameOf(model) })],
    }),

    SucceededConnectCompanion: ({
      origin,
      album,
      plan,
      virtualIppActive,
      virtualIppPort,
      comparisonRows,
    }) => {
      const nextComposer: ComposerConfig = {
        ...model.composer,
        storageBackend: StorageBackend.LocalFilesystem(),
      }
      return {
        model: modifyFields(model, {
          runtimeBackend: () => RuntimeBackend.LocalCompanion({ origin }),
          companion: () =>
            CompanionConnection.Connected({
              origin,
              virtualIppActive,
              virtualIppPort,
            }),
          album: () => album,
          plan: () => plan,
          composer: () => nextComposer,
          comparisonRows: () => [...comparisonRows],
          appliedConfigSignature: () => configSignature(nextComposer),
          status: () =>
            ActivityStatus.Ready({
              message: `Connected to local companion (${origin}). State is SQLite + filesystem — separate from browser album.`,
            }),
        }),
      }
    },

    FailedConnectCompanion: ({ reason }) => ({
      model: modifyFields(model, {
        companion: () => CompanionConnection.Unavailable({ reason }),
        status: () => ActivityStatus.Failed({ message: reason }),
      }),
    }),

    ClickedDisconnectCompanion: () => {
      const nextBackend = RuntimeBackend.BrowserIndexedDb()
      const nextComposer: ComposerConfig = {
        ...model.composer,
        storageBackend: StorageBackend.IndexedDb(),
      }
      const nextModel = modifyFields(model, {
        runtimeBackend: () => nextBackend,
        companion: () => CompanionConnection.OfflineStatic(),
        composer: () => nextComposer,
        plan: () =>
          buildOfflinePlan(
            nextComposer,
            'unapplied',
            configSignature(nextComposer),
          ),
        appliedConfigSignature: () => 'unapplied',
        status: () =>
          ActivityStatus.Working({
            message:
              'Disconnected from companion. Returning to separate browser-only IndexedDB album…',
          }),
      })
      return { model: nextModel, commands: [readAlbumCommand(nextModel)] }
    },
  })
