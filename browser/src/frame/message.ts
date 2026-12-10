import { Schema } from 'effect'
import { defineMessageUnion } from 'foldkit/message'

import {
  AlbumSnapshot,
  CapturedSourceKind,
  Chapter,
  ClaimResult,
  ClientPrincipal,
  ComposerConfig,
  CountdownMode,
  FiveAxisRow,
  ScalingDimension,
  PlanPreview,
  RoleLiteral,
  StationLiteral,
  VolumeContractReceipt,
  WorkspaceMode,
  WrongBindingReceipt,
} from './model.ts'

// MESSAGE

export const Message = defineMessageUnion({
  RequestedApplicationFullscreen: {},
  ExpandedApplicationWindow: {},
  DismissedApplicationWindow: {},
  SelectedScalingDimension: { dimension: ScalingDimension },
  CompletedAttachMonitor: {},
  RequestedBoothFullscreen: {},
  RequestedPrintDialog: {},
  CompletedDisplayAction: {},
  FailedDisplayAction: { reason: Schema.String },
  RefreshedPresence: { stations: Schema.Array(Schema.String), displays: Schema.Number, latestReceipt: Schema.optional(Schema.String) },
  LostPresence: {},
  NavigatedEvent: { search: Schema.String },
  ToggledStationPreview: { station: StationLiteral },
  SelectedFixtureInput: {},
  ClickedHow: {},
  ClickedCloseHow: {},
  LoadedCampaignCounts: { counts: Schema.Array(Schema.Struct({ tenant: Schema.String, saved: Schema.Number, approved: Schema.Number, exampleSeq: Schema.Number })) },
  FailedCampaignCounts: { reason: Schema.String },
  // Workspace & event navigation
  ClickedOpenOperator: {},
  ClickedReturnToBooth: {},
  SelectedWorkspaceMode: { mode: WorkspaceMode },
  SelectedChapter: { chapter: Chapter },
  SelectedStation: { station: StationLiteral },
  SelectedRole: { role: RoleLiteral },
  SelectedBrowserStorage: { persistent: Schema.Boolean },

  // Guest Photo Booth capture, countdown & review
  SelectedCountdownMode: { mode: CountdownMode },
  ClickedShutter: {},
  ClickedCancelCountdown: {},
  TickedCountdown: {},
  CompletedCaptureDraft: {
    captureInput: Schema.optional(CapturedSourceKind),
    seq: Schema.Number,
    station: StationLiteral,
    imageDataUrl: Schema.String,
    digest: Schema.String,
    maybeWebcamPngBase64: Schema.Option(Schema.String),
  },
  FailedCaptureDraft: { error: Schema.String },
  ClickedRetake: {},
  ClickedSaveDraft: {},
  ClickedGuestPrint: { photoId: Schema.String },
  ClickedToggleQr: {},
  ClickedExportPhoto: { photoId: Schema.String },
  CompletedExportPhoto: { filename: Schema.String },
  FailedExportPhoto: { error: Schema.String },
  ClickedSelectFilmstripPhoto: { photoId: Schema.String },
  CompletedAttachWebcamPreview: {},

  // Album & Operator operations
  RequestedRefreshAlbum: {},
  SucceededLoadAlbum: {
    attempt: Schema.optional(Schema.Number),
    album: AlbumSnapshot,
    statusMessage: Schema.String,
  },
  FailedLoadAlbum: {
    error: Schema.String,
    attempt: Schema.optional(Schema.Number),
  },
  ClickedRetryCapture: { photoId: Schema.String },
  ClickedConflictCapture: { photoId: Schema.String },
  ClickedRegisterArtistStation: {},
  ClickedPrepareArtist: {photoId: Schema.String},
  ClickedProcessPrint: { photoId: Schema.String },
  ClickedToggleConsumer: {},
  ClickedApprovePhoto: { photoId: Schema.String, station: StationLiteral },
  ClickedWithdrawPhoto: { photoId: Schema.String, station: StationLiteral },
  ClickedRevokeTicket: { photoId: Schema.String, token: Schema.String },
  ClickedExpireTicket: { photoId: Schema.String },
  ClickedResetAlbum: {},

  // Explicit opt-in Webcam
  ClickedToggleCamera: {},
  CompletedEnableCamera: { label: Schema.String },
  CompletedDisableCamera: {},
  FailedEnableCamera: { reason: Schema.String },

  // QR Claim & Retrieval
  UpdatedClaimInput: { value: Schema.String },
  ClickedRetrieveClaim: {},
  SucceededRetrieveClaim: { result: ClaimResult },
  FailedRetrieveClaim: { error: Schema.String },

  // Infrastructure Composer & SVG Graph
  UpdatedComposerConfig: { config: ComposerConfig },
  ClickedSelectGraphNode: { nodeId: Schema.String },
  ClickedPreviewPlan: {},
  SucceededPreviewPlan: { plan: PlanPreview, statusMessage: Schema.String },
  FailedPreviewPlan: { error: Schema.String },
  ClickedApplyPlan: {},
  SucceededApplyPlan: {
    plan: PlanPreview,
    appliedSignature: Schema.String,
    statusMessage: Schema.String,
    virtualIppActive: Schema.Boolean,
    virtualIppPort: Schema.Option(Schema.Number),
  },
  FailedApplyPlan: { error: Schema.String },
  ClickedIntroduceDrift: {},
  ClickedReleaseStack: {},
  ClickedTestWrongBinding: {},
  SucceededWrongBindingCheck: {
    receipt: WrongBindingReceipt,
    statusMessage: Schema.String,
  },
  ClickedTestVolumeContract: { simulateMismatch: Schema.Boolean },
  SucceededVolumeContractCheck: {
    receipt: VolumeContractReceipt,
    statusMessage: Schema.String,
  },
  FailedLifecycleOperation: { error: Schema.String },

  // Local Companion opt-in connection
  ClickedConnectCompanion: {},
  SucceededConnectCompanion: {
    principal: Schema.optional(ClientPrincipal),
    composer: Schema.optional(ComposerConfig),
    origin: Schema.String,
    album: AlbumSnapshot,
    plan: PlanPreview,
    virtualIppActive: Schema.Boolean,
    virtualIppPort: Schema.Option(Schema.Number),
    comparisonRows: Schema.Array(FiveAxisRow),
  },
  FailedConnectCompanion: { reason: Schema.String },
  ClickedDisconnectCompanion: {},
})
export type Message = typeof Message.Type
