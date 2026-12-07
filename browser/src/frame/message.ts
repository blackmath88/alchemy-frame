import { Schema } from 'effect'
import { defineMessageUnion } from 'foldkit/message'

import {
  AlbumSnapshot,
  Chapter,
  ClaimResult,
  ComposerConfig,
  FiveAxisRow,
  PlanPreview,
  RoleLiteral,
  StationLiteral,
  Surface,
  VolumeContractReceipt,
  WrongBindingReceipt,
} from './model.ts'

// MESSAGE

export const Message = defineMessageUnion({
  // Navigation & mode selection
  SelectedChapter: { chapter: Chapter },
  SelectedSurface: { surface: Surface },
  SelectedStation: { station: StationLiteral },
  SelectedRole: { role: RoleLiteral },
  SelectedBrowserStorage: { persistent: Schema.Boolean },

  // Album & Booth operations
  RequestedRefreshAlbum: {},
  SucceededLoadAlbum: {
    album: AlbumSnapshot,
    statusMessage: Schema.String,
  },
  FailedLoadAlbum: { error: Schema.String },
  ClickedCapture: {},
  ClickedRetryCapture: { photoId: Schema.String },
  ClickedConflictCapture: { photoId: Schema.String },
  ClickedRegisterArtistStation: {},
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
