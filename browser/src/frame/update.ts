import { Array, Effect, Option } from 'effect'
import { Command, type Update } from 'foldkit'
import { modifyFields } from 'foldkit/struct'

import {
  AccessBrowserAlbum,
  ApplyCompanionAlchemyPlan,
  CaptureCompanionPhoto,
  CaptureDraftPhoto,
  ConnectLocalCompanion,
  DisableWebcam,
  EnableWebcam,
  ExportPhoto,
  ToggleBoothFullscreen, OpenPrintDialog,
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
  BoothStage,
  CameraState,
  Chapter,
  CompanionConnection,
  CountdownMode,
  DEFAULT_FIVE_AXIS_ROWS,
  RuntimeBackend,
  StorageBackend,
  VolumeContractPreview,
  WorkspaceMode,
  configSignature,
  emptyAlbum,
  initialComposerFor,
  type ComposerConfig,
  type Model,
  type RoleId,
  type StationId,
} from './model.ts'
import { buildOfflinePlan } from './projection.ts'

import { ReadCampaignCounts } from './campaign.ts'
import { activationScope, activations, tenantOf } from './worlds.ts'

export interface InitialRouteOptions {
  readonly applicationOnly?: boolean
  readonly festivalPerspective?: Model['festivalPerspective']
  readonly labHost?: boolean
  readonly kiosk?: boolean
  readonly companionDelivery?: boolean
  readonly companionRoute?: boolean
  readonly companionAvailable?: boolean
  readonly surface?: Model['surface']
  readonly chapter: Chapter
  readonly workspaceMode: WorkspaceMode
  readonly sessionScope: string
  readonly selectedStation: StationId
  readonly persistent: boolean
  readonly role: RoleId
  readonly initialTicket: string
}

export function parseInitialRoute(search: string, companionAvailable = true): InitialRouteOptions {
  const params = new URLSearchParams(search)
  const modeParam = params.get('mode') || 'birthday'
  const chapter =
    modeParam === 'festival' || modeParam === 'vision'
      ? Chapter.Festival()
      : Chapter.Birthday()

  const viewParam = params.get('view') || (modeParam === 'festival' && !params.has('station') ? 'overview' : 'booth')
  const workspaceMode =
    modeParam === 'vision' ||
    viewParam === 'composer' ||
    viewParam === 'receipts' ||
    viewParam === 'infra'
      ? WorkspaceMode.OperatorInfra()
      : viewParam === 'stage' ||
          (modeParam !== 'campaign' && ['overview','setup','printing'].includes(viewParam)) || viewParam === 'operations' ||
          viewParam === 'claim' ||
          viewParam === 'operator'
        ? WorkspaceMode.OperatorEvents()
        : WorkspaceMode.GuestBooth()

  const stationParam = params.get('station') || 'A'
  const selectedStation: StationId = (
    ['A', 'B', 'C', 'D', 'E'] as const
  ).includes(stationParam as StationId)
    ? (stationParam as StationId)
    : 'A'

  const campaign = modeParam === 'campaign'
  const tenant = tenantOf(params.get('tenant'))
  const surface: Model['surface'] = !params.has('view') && !params.has('mode') && !params.has('station') && !params.has('ticket') && !params.has('store')
    ? 'landing' : viewParam === 'how' ? 'how' : campaign && viewParam === 'central' ? 'central'
    : !campaign && (viewParam === 'album' || viewParam === 'printing' || viewParam === 'setup') ? viewParam
    : !campaign && (viewParam === 'overview' || viewParam === 'operator') ? (modeParam === 'festival' ? 'overview' : 'setup')
    : viewParam === 'stage' ? 'stage' : viewParam === 'claim' ? 'claim' : 'product'
  const isBirthday = Chapter.guards.Birthday(chapter)
  const sessionScope = campaign ? activationScope(tenant) : isBirthday
    ? 'leni-garden'
    : 'lakeside-' + (params.get('session') || 'practice').slice(0, 48)
  const persistent = campaign || !isBirthday || params.get('store') !== 'memory'
  const role: RoleId =
    surface === 'claim' || surface === 'stage' ? 'visitor' : WorkspaceMode.guards.OperatorEvents(workspaceMode) ? 'reviewer' : 'station'
  const initialTicket = params.get('ticket') || ''

  return {
    surface,
    applicationOnly: params.get('shell') === 'application',
    festivalPerspective: params.get('perspective') === 'wall' ? 'wall' : 'grounds',
    kiosk: viewParam === 'kiosk' || params.get('kiosk') === '1',
    companionAvailable,
    companionDelivery: companionAvailable && surface === 'claim' && params.get('delivery') === 'companion',
    companionRoute: companionAvailable && params.get('host') === 'companion',
    chapter,
    workspaceMode,
    sessionScope,
    selectedStation: campaign ? activations[tenant].station : selectedStation,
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
    surface: options.surface ?? 'product',
    applicationOnly: options.applicationOnly ?? false,
    applicationExpanded: false,
    festivalPerspective: options.festivalPerspective ?? 'grounds',
    scalingDimension: 'volume',
    labHost: options.labHost ?? false,
    kiosk: options.kiosk ?? false,
    companionDelivery: options.companionDelivery ?? false,
    companionRoute: options.companionRoute ?? false,
    companionAvailable: options.companionAvailable ?? true,
    previewStation: Option.none(),
    campaignCounts: Option.none(),
    presence: Option.none(),
    chapter: options.chapter,
    workspaceMode: options.workspaceMode,
    boothStage: BoothStage.Ready(),
    countdownMode: CountdownMode.ThreeSeconds(),
    sessionScope: options.sessionScope,
    selectedStation: options.selectedStation,
    role: options.role,
    runtimeBackend,
    companion: CompanionConnection.OfflineStatic(),
    camera: CameraState.Synthetic(),
    requestingCamera: false,
    status: ActivityStatus.Idle({ message: 'Ready' }),
    album: emptyAlbum(),
    saveAttempt: 0,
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

function captureDraftCommand(model: Model) {
  return CaptureDraftPhoto({
    station: model.selectedStation,
    seq: nextStationSeq(model),
    useWebcam: CameraState.guards.LiveWebcam(model.camera),
    ...(model.sessionScope.startsWith('cola-coca/') ? {} : { scenic: model.chapter._tag === 'Birthday' ? 'birthday' as const : model.selectedStation }),
  })
}

// INIT

export const initFor = (options: InitialRouteOptions) => (): Update.Return<Model, Message> => {
  const model = createInitialModel(options)
  if (model.surface === 'claim') return { model }
  if (model.surface === 'landing') { return { model } }
  if (model.surface === 'central') { return { model, commands: [ReadCampaignCounts()] } }
  return {
    model,
    commands: [readAlbumCommand(model)],
  }
}

// UPDATE

export type UpdateReturn = Update.Return<Model, Message>

const ToggleApplicationFullscreen = Command.define('ToggleApplicationFullscreen', {
  messages: [Message.CompletedDisplayAction, Message.ExpandedApplicationWindow],
  execute: Effect.tryPromise({
    try: async () => {
      const viewport = document.getElementById('frame-application')
      if (!viewport || !document.fullscreenEnabled) return Message.ExpandedApplicationWindow()
      if (document.fullscreenElement === viewport) {
        await document.exitFullscreen()
      } else {
        await viewport.requestFullscreen()
      }
      return Message.CompletedDisplayAction()
    },
    catch: () => Message.ExpandedApplicationWindow(),
  }).pipe(Effect.catch(message => Effect.succeed(message))),
})

export const update = (model: Model, message: Message): UpdateReturn =>
  Message.match<UpdateReturn>(message, {
    RequestedApplicationFullscreen: () => model.applicationExpanded
      ? {model: modifyFields(model, {applicationExpanded: () => false})}
      : {model, commands: [ToggleApplicationFullscreen()]},
    ExpandedApplicationWindow: () => ({model: modifyFields(model, {applicationExpanded: () => true})}),
    DismissedApplicationWindow: () => ({model: modifyFields(model, {applicationExpanded: () => false})}),
    CompletedAttachMonitor: () => ({model}),
    SelectedScalingDimension: ({dimension}) => ({model: modifyFields(model, {scalingDimension: () => dimension})}),
    RequestedBoothFullscreen: () => ({model, commands: [ToggleBoothFullscreen()]}),
    RequestedPrintDialog: () => model.boothStage._tag === 'ReviewSaved' ? {model, commands: [OpenPrintDialog()]} : {model},
    CompletedDisplayAction: () => ({model}),
    FailedDisplayAction: ({reason}) => ({model: {...model, status: ActivityStatus.Failed({message: reason})}}),
    RefreshedPresence: ({stations, displays, latestReceipt}) => ({
      model: {...model, presence: Option.some({stations, displays})},
      commands: latestReceipt && isCompanionActive(model) && model.workspaceMode._tag === 'OperatorEvents' && latestReceipt !== model.album.receipts[0] ? [readAlbumCommand(model)] : [],
    }),
    LostPresence: () => ({model: {...model, presence: Option.none()}}),
    NavigatedEvent: ({search}) => {
      const route = parseInitialRoute(search, model.companionAvailable)
      if (route.sessionScope !== model.sessionScope || !route.surface) return {model}
      const principal = model.companion._tag === 'Connected' ? model.companion.principal : undefined
      const surface = principal?.role === 'station' ? 'product' : principal?.role === 'display' ? 'stage' : route.surface
      const selectedStation = principal?.station ?? route.selectedStation
      const clear = surface === 'claim' || surface === 'stage' || model.surface === 'claim' || model.surface === 'stage'
      const next: Model = {...model, surface, selectedStation,
        festivalPerspective: route.festivalPerspective ?? 'grounds',
        applicationOnly: route.applicationOnly ?? false,
        role: principal ? model.role : route.role,
        workspaceMode: principal?.role === 'station' ? WorkspaceMode.GuestBooth() : route.workspaceMode,
        kiosk: route.kiosk ?? false, companionDelivery: route.companionDelivery ?? false,
        claimInput: route.initialTicket, maybeClaimedPhoto: Option.none(), previewStation: Option.none(),
        album: clear ? emptyAlbum() : model.album,
        boothStage: selectedStation !== model.selectedStation || model.boothStage._tag === 'CountingDown' ? BoothStage.Ready() : model.boothStage,
        camera: CameraState.Synthetic(), requestingCamera: false, status: ActivityStatus.Ready({message: 'Ready'}),
      }
      const commands = []
      if (model.camera._tag === 'LiveWebcam') commands.push(DisableWebcam())
      if (clear && surface !== 'claim') commands.push(readAlbumCommand(next))
      return {model:next, commands}
    },
    ToggledStationPreview: ({station}) => ({model: {...model, previewStation: Option.contains(model.previewStation, station) ? Option.none() : Option.some(station)}}),
    SelectedFixtureInput: () => ({ model: modifyFields(model, { camera: () => CameraState.Synthetic(), status: () => ActivityStatus.Ready({message: 'Synthetic fixture selected'}) }) }),
    ClickedHow: () => ({ model: modifyFields(model, { surface: () => 'how' as const }) }),
    ClickedCloseHow: () => ({ model: modifyFields(model, { surface: () => 'product' as const }) }),
    LoadedCampaignCounts: ({ counts }) => ({ model: modifyFields(model, { campaignCounts: () => Option.some(counts), status: () => ActivityStatus.Ready({message: 'Counts updated'}) }) }),
    FailedCampaignCounts: ({ reason }) => ({ model: modifyFields(model, { campaignCounts: () => Option.none(), status: () => ActivityStatus.Failed({ message: reason }) }) }),
    ClickedOpenOperator: () => ({
      model: modifyFields(model, {
        workspaceMode: () => WorkspaceMode.OperatorEvents(),
        role: () => 'reviewer',
      }),
    }),

    ClickedReturnToBooth: () => ({
      model: modifyFields(model, {
        workspaceMode: () => WorkspaceMode.GuestBooth(),
        role: () => 'station',
      }),
    }),

    SelectedWorkspaceMode: ({ mode }) => ({
      model: modifyFields(model, {
        workspaceMode: () => mode,
        role: current =>
          WorkspaceMode.guards.OperatorEvents(mode)
            ? 'reviewer'
            : WorkspaceMode.guards.GuestBooth(mode)
              ? 'station'
              : current,
      }),
    }),

    SelectedChapter: ({ chapter }) => {
      const persistent = true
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
        album: () => emptyAlbum(),
        maybeClaimedPhoto: () => Option.none(),
        boothStage: () => BoothStage.Ready(),
        sessionScope: () => nextScope,
        selectedStation: () => nextStation,
        runtimeBackend: () => nextBackend,
        composer: () => composer,
        plan: () =>
          buildOfflinePlan(composer, model.appliedConfigSignature, sig),
        status: () =>
          ActivityStatus.Working({
            message: Chapter.match(chapter, {
              Birthday: () => 'Switched to Leni’s Birthday',
              Festival: () => 'Switched to Lakeside Festival (A–E)',
            }),
          }),
      })
      return { model: nextModel, commands: [readAlbumCommand(nextModel)] }
    },

    SelectedStation: ({ station }) => ({
      model: modifyFields(model, {
        selectedStation: () => station,
        boothStage: () => BoothStage.Ready(),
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
        boothStage: () => BoothStage.Ready(),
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

    SelectedCountdownMode: ({ mode }) => ({
      model: modifyFields(model, { countdownMode: () => mode }),
    }),

    ClickedShutter: () => {
      if (CameraState.guards.Unavailable(model.camera))
        return {
          model: {
            ...model,
            status: ActivityStatus.Failed({
              message:
                'Camera unavailable. Select the fixture camera to continue.',
            }),
          },
        }
      if (BoothStage.guards.CountingDown(model.boothStage)) {
        return { model }
      }
      if (CountdownMode.guards.ThreeSeconds(model.countdownMode)) {
        return {
          model: modifyFields(model, {
            boothStage: () => BoothStage.CountingDown({ remaining: 3 }),
            status: () => ActivityStatus.Working({ message: 'Countdown…' }),
          }),
        }
      }
      return {
        model: modifyFields(model, {
          status: () => ActivityStatus.Working({ message: 'Capturing…' }),
        }),
        commands: [captureDraftCommand(model)],
      }
    },

    ClickedCancelCountdown: () => ({
      model: modifyFields(model, {
        boothStage: () => BoothStage.Ready(),
        status: () => ActivityStatus.Ready({ message: 'Ready' }),
      }),
    }),

    TickedCountdown: () =>
      BoothStage.match<UpdateReturn>(model.boothStage, {
        CountingDown: ({ remaining }) => {
          if (remaining > 1) {
            return {
              model: modifyFields(model, {
                boothStage: () =>
                  BoothStage.CountingDown({ remaining: remaining - 1 }),
              }),
            }
          }
          return {
            model: modifyFields(model, {
              boothStage: () => BoothStage.Ready(),
              status: () => ActivityStatus.Working({ message: 'Capturing…' }),
            }),
            commands: [captureDraftCommand(model)],
          }
        },
        Ready: () => ({ model }),
        ReviewDraft: () => ({ model }),
        SavingDraft: () => ({ model }),
        ReviewSaved: () => ({ model }),
      }),

    CompletedCaptureDraft: ({
      seq,
      station,
      imageDataUrl,
      digest,
      maybeWebcamPngBase64,
      captureInput,
    }) => station !== model.selectedStation || model.surface !== 'product' || model.workspaceMode._tag !== 'GuestBooth'
      ? { model } : ({
      model: modifyFields(model, {
        boothStage: () =>
          BoothStage.ReviewDraft({
            seq,
            station,
            imageDataUrl,
            digest,
            maybeWebcamPngBase64,
            captureInput,
          }),
        status: () => ActivityStatus.Ready({ message: 'Review your photo' }),
      }),
    }),

    FailedCaptureDraft: ({ error }) => ({
      model: modifyFields(model, {
        boothStage: () => BoothStage.Ready(),
        status: () => ActivityStatus.Failed({ message: error }),
      }),
    }),

    ClickedRetake: () => ({
      model: modifyFields(model, {
        boothStage: () => BoothStage.Ready(),
        status: () => ActivityStatus.Ready({ message: 'Ready' }),
      }),
    }),

    ClickedSaveDraft: () =>
      BoothStage.match<UpdateReturn>(model.boothStage, {
        ReviewDraft: draft => {
          const attempt = model.saveAttempt + 1
          const savingStage = BoothStage.SavingDraft({
            seq: draft.seq,
            station: draft.station,
            imageDataUrl: draft.imageDataUrl,
            digest: draft.digest,
            captureInput: draft.captureInput,
          })
          if (isCompanionActive(model)) {
            return {
              model: modifyFields(model, {
                boothStage: () => savingStage,
                saveAttempt: () => attempt,
                status: () =>
                  ActivityStatus.Working({
                    message: 'Saving original to companion SQLite…',
                  }),
              }),
              commands: [
                CaptureCompanionPhoto({
                  attempt,
                  captureInput: draft.captureInput,
                  event: eventNameOf(model),
                  station: draft.station,
                  photoId:
                    eventNameOf(model) +
                    '_' +
                    draft.station +
                    '_' +
                    String(draft.seq).padStart(4, '0'),
                  conflict: false,
                  maybePngBase64: Option.fromUndefinedOr(
                    draft.imageDataUrl.split(',')[1],
                  ),
                }),
              ],
            }
          }
          return {
            model: modifyFields(model, {
              boothStage: () => savingStage,
              saveAttempt: () => attempt,
              status: () =>
                ActivityStatus.Working({
                  message: 'Saving original to browser store…',
                }),
            }),
            commands: [
              AccessBrowserAlbum({
                attempt,
                captureInput: draft.captureInput,
                scope: model.sessionScope,
                persistent: isBrowserPersistent(model),
                action: 'capture',
                role: 'station',
                station: draft.station,
                epoch: model.album.epoch,
                photoId: '',
                seq: draft.seq,
                pngBase64: draft.imageDataUrl.split(',')[1],
              }),
            ],
          }
        },
        Ready: () => ({ model }),
        CountingDown: () => ({ model }),
        SavingDraft: () => ({ model }),
        ReviewSaved: () => ({ model }),
      }),

    ClickedGuestPrint: ({ photoId }) => {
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
                message: `Submitting ${photoId} to spool…`,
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
              message: 'Submitting to digital file spool…',
            }),
        }),
        commands: [
          AccessBrowserAlbum({
            scope: model.sessionScope,
            persistent: isBrowserPersistent(model),
            action: 'process',
            role: 'reviewer',
            station: model.selectedStation,
            epoch: model.album.epoch,
            photoId,
            seq: 0,
          }),
        ],
      }
    },

    ClickedToggleQr: () =>
      BoothStage.match<UpdateReturn>(model.boothStage, {
        ReviewSaved: saved => ({
          model: modifyFields(model, {
            boothStage: () =>
              BoothStage.ReviewSaved({
                photoId: saved.photoId,
                showQr: !saved.showQr,
              }),
          }),
        }),
        Ready: () => ({ model }),
        CountingDown: () => ({ model }),
        ReviewDraft: () => ({ model }),
        SavingDraft: () => ({ model }),
      }),

    ClickedSelectFilmstripPhoto: ({ photoId }) => ({
      model: modifyFields(model, {
        surface: old => old === 'album' ? 'product' : old,
        boothStage: () =>
          BoothStage.ReviewSaved({
            photoId,
            showQr: model.composer.qrClaimEnabled,
          }),
      }),
    }),

    ClickedExportPhoto: ({ photoId }) => {
      const photo = model.album.photos.find(p => p.id === photoId)
      return photo
        ? {
            model,
            commands: [
              ExportPhoto({ photoId, imageDataUrl: photo.imageDataUrl }),
            ],
          }
        : { model }
    },
    CompletedExportPhoto: ({ filename }) => ({
      model: {
        ...model,
        status: ActivityStatus.Ready({ message: 'Exported ' + filename }),
      },
    }),
    FailedExportPhoto: ({ error }) => ({
      model: { ...model, status: ActivityStatus.Failed({ message: error }) },
    }),
    CompletedAttachWebcamPreview: () => ({ model }),

    RequestedRefreshAlbum: () => model.surface === 'landing' || model.surface === 'claim' ? { model }
      : model.surface === 'central' ? { model, commands: [ReadCampaignCounts()] } : ({
      model: modifyFields(model, {
        status: () => ActivityStatus.Working({ message: 'Refreshing album…' }),
      }),
      commands: [readAlbumCommand(model)],
    }),

    SucceededLoadAlbum: ({ album, statusMessage, attempt }) => {
      if (model.surface === 'claim') return { model }
      if (model.surface === 'stage') album = {...album, receipts: [], photos: album.photos.filter(p => p.approved).map(p => ({...p,ticket:'',qrDataUrl:'',claimUrl:''}))}

      const stage = model.boothStage
      if (
        attempt !== undefined &&
        (!BoothStage.guards.SavingDraft(stage) || attempt !== model.saveAttempt)
      )
        return { model }
      if (BoothStage.guards.SavingDraft(stage)) {
        if (attempt === undefined) return { model }
        const suffix = String(stage.seq).padStart(4, '0')
        const id = isCompanionActive(model)
          ? [eventNameOf(model), stage.station, suffix].join('_')
          : [model.sessionScope, stage.station, suffix].join('.')
        const saved = album.photos.find(
          p => p.id === id && p.station === stage.station,
        )
        if (
          !saved ||
          saved.digest !== stage.digest ||
          saved.imageDataUrl !== stage.imageDataUrl
        ) {
          return update(
            model,
            Message.FailedLoadAlbum({
              attempt,
              error:
                'Could not verify the saved original. Your draft is ready to retry.',
            }),
          )
        }
        return {
          model: {
            ...model,
            album,
            boothStage: BoothStage.ReviewSaved({
              photoId: id,
              showQr: model.composer.qrClaimEnabled,
            }),
            status: ActivityStatus.Ready({ message: statusMessage }),
          },
        }
      }
      const nextStage = BoothStage.match<BoothStage>(model.boothStage, {
        SavingDraft: draft => draft,
        ReviewSaved: saved => {
          const stillPresent = Option.isSome(
            Array.findFirst(album.photos, p => p.id === saved.photoId),
          )
          return stillPresent ? saved : BoothStage.Ready()
        },
        Ready: () => model.boothStage,
        CountingDown: () => model.boothStage,
        ReviewDraft: () => model.boothStage,
      })
      return {
        model: modifyFields(model, {
          album: () => album,
          boothStage: () => nextStage,
          status: () => ActivityStatus.Ready({ message: statusMessage }),
        }),
      }
    },

    FailedLoadAlbum: ({ error, attempt }) => {
      if (
        attempt !== undefined &&
        (!BoothStage.guards.SavingDraft(model.boothStage) ||
          attempt !== model.saveAttempt)
      )
        return { model }
      if (
        attempt === undefined &&
        BoothStage.guards.SavingDraft(model.boothStage)
      )
        return { model }
      return {
        model: modifyFields(model, {
          boothStage: current =>
            BoothStage.guards.SavingDraft(current)
              ? BoothStage.ReviewDraft({
                  seq: current.seq,
                  station: current.station,
                  imageDataUrl: current.imageDataUrl,
                  digest: current.digest,
                  captureInput: current.captureInput,
                  maybeWebcamPngBase64: Option.fromUndefinedOr(
                    current.imageDataUrl.split(',')[1],
                  ),
                })
              : current,
          status: () => ActivityStatus.Failed({ message: error }),
        }),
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
              maybePngBase64: Option.none(),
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
              maybePngBase64: Option.none(),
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
                message:
                  'Artist lounge station E is already scoped by companion grants.',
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

    ClickedPrepareArtist: ({photoId}) => {
      if (isCompanionActive(model)) return {model}
      return { model, commands: [AccessBrowserAlbum({
        scope: model.sessionScope, persistent: isBrowserPersistent(model),
        role: model.role, action: 'prepare-review', photoId, station: 'E', epoch: model.album.epoch, seq: 0,
      })] }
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
              ActivityStatus.Working({ message: 'Revoking claim token…' }),
          }),
          commands: [
            RevokeCompanionClaim({ event: eventNameOf(model), token }),
          ],
        }
      }
      return {
        model: modifyFields(model, {
          status: () =>
            ActivityStatus.Working({
              message: `Revoking ticket for ${photoId}…`,
            }),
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
        boothStage: () => BoothStage.Ready(),
        status: () =>
          ActivityStatus.Working({ message: 'Resetting browser album…' }),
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
      if (model.sessionScope.startsWith('cola-coca/')) return { model }
      if (CameraState.guards.Unavailable(model.camera)) return {model: {...model, camera: CameraState.Synthetic(), status: ActivityStatus.Ready({message: 'Fixture camera selected'})}}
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
          requestingCamera: () => true,
          status: () =>
            ActivityStatus.Working({
              message: 'Requesting local webcam access…',
            }),
        }),
        commands: [EnableWebcam()],
      }
    },

    CompletedEnableCamera: ({ label }) => model.surface !== 'product' || model.workspaceMode._tag !== 'GuestBooth' || !model.requestingCamera
      ? {model, commands:[DisableWebcam()]} : ({
      model: modifyFields(model, {
        requestingCamera: () => false,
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
            message: 'Webcam stopped. Synthetic studio camera active.',
          }),
      }),
    }),

    FailedEnableCamera: ({ reason }) => ({
      model: modifyFields(model, {
        requestingCamera: () => false,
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
      if (model.companionDelivery || isCompanionActive(model)) {
        return {
          model: modifyFields(model, {
            status: () =>
              ActivityStatus.Working({
                message: 'Retrieving byte-exact original PNG from companion…',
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
                ...c,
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

    ClickedConnectCompanion: () => !model.companionAvailable || model.sessionScope.startsWith('cola-coca/') ? { model } : ({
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
      principal,
      composer,
      origin,
      album,
      plan,
      virtualIppActive,
      virtualIppPort,
      comparisonRows,
    }) => {
      const nextComposer: ComposerConfig = composer ?? {
        ...model.composer,
        storageBackend: StorageBackend.LocalFilesystem(),
      }
      return {
        model: modifyFields(model, {
          surface: old => principal?.role === 'display' ? 'stage' : principal?.role === 'station' ? 'product' : old,
          workspaceMode: old => principal?.role === 'station' ? WorkspaceMode.GuestBooth() : old,
          selectedStation: old => principal?.station ?? old,
          role: old =>
            principal
              ? principal.role === 'display'
                ? 'visitor'
                : principal.role === 'operator'
                  ? 'reviewer'
                  : 'station'
              : old,
          runtimeBackend: () => RuntimeBackend.LocalCompanion({ origin }),
          companion: () =>
            CompanionConnection.Connected({
              principal,
              origin,
              virtualIppActive,
              virtualIppPort,
            }),
          boothStage: () => BoothStage.Ready(),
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
        album: () => emptyAlbum(),
        maybeClaimedPhoto: () => Option.none(),
        boothStage: () => BoothStage.Ready(),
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
