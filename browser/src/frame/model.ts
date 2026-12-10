import { Option, Schema } from 'effect'
import { defineTaggedUnion } from 'foldkit/schema'

// DOMAIN UNIONS

export const Chapter = defineTaggedUnion({
  Birthday: {},
  Festival: {},
})
export type Chapter = typeof Chapter.Type

export const WorkspaceMode = defineTaggedUnion({
  GuestBooth: {},
  OperatorEvents: {},
  OperatorInfra: {},
})
export type WorkspaceMode = typeof WorkspaceMode.Type

export const CountdownMode = defineTaggedUnion({
  Instant: {},
  ThreeSeconds: {},
})
export type CountdownMode = typeof CountdownMode.Type

export const FestivalPerspective = Schema.Literals(['grounds', 'wall'])
export const ScalingDimension = Schema.Literals(['volume', 'shape', 'connectivity', 'time', 'governance', 'lifecycle'])
export const StationLiteral = Schema.Literals(['A', 'B', 'C', 'D', 'E'])
export type StationId = typeof StationLiteral.Type

export const RoleLiteral = Schema.Literals(['station', 'reviewer', 'visitor'])
export type RoleId = typeof RoleLiteral.Type

export const CapturedSourceKind = Schema.Literals(['local-replay', 'webcam', 'generated'])
export type CapturedSourceKind = typeof CapturedSourceKind.Type

export const BoothStage = defineTaggedUnion({
  Ready: {},
  CountingDown: { remaining: Schema.Number },
  ReviewDraft: {
    seq: Schema.Number,
    station: StationLiteral,
    captureInput: Schema.optional(CapturedSourceKind),
    imageDataUrl: Schema.String,
    digest: Schema.String,
    maybeWebcamPngBase64: Schema.Option(Schema.String),
  },
  SavingDraft: {
    seq: Schema.Number,
    station: StationLiteral,
    captureInput: Schema.optional(CapturedSourceKind),
    imageDataUrl: Schema.String,
    digest: Schema.String,
  },
  ReviewSaved: {
    photoId: Schema.String,
    showQr: Schema.Boolean,
  },
})
export type BoothStage = typeof BoothStage.Type

export const RuntimeBackend = defineTaggedUnion({
  BrowserMemory: {},
  BrowserIndexedDb: {},
  LocalCompanion: { origin: Schema.String },
})
export type RuntimeBackend = typeof RuntimeBackend.Type

export const StorageBackend = defineTaggedUnion({
  Memory: {},
  IndexedDb: {},
  LocalFilesystem: {},
})
export type StorageBackend = typeof StorageBackend.Type

export const PrintCapability = defineTaggedUnion({
  None: {},
  FileSpool: {},
  VirtualIpp: {},
})
export type PrintCapability = typeof PrintCapability.Type

export const WiringEngine = defineTaggedUnion({
  ManualEffect: {},
  NativeAlchemy: {},
})
export type WiringEngine = typeof WiringEngine.Type

export const CameraState = defineTaggedUnion({
  Synthetic: {},
  LiveWebcam: { label: Schema.String },
  Unavailable: { reason: Schema.String },
})
export type CameraState = typeof CameraState.Type

export const ClientPrincipal = Schema.Struct({
  event: Schema.Literals(['birthday', 'festival']),
  role: Schema.Literals(['station', 'operator', 'display']),
  station: Schema.optional(StationLiteral),
})
export type ClientPrincipal = typeof ClientPrincipal.Type

export const CompanionConnection = defineTaggedUnion({
  OfflineStatic: {},
  Connecting: {},
  Connected: {
    principal: Schema.optional(ClientPrincipal),
    origin: Schema.String,
    virtualIppActive: Schema.Boolean,
    virtualIppPort: Schema.Option(Schema.Number),
  },
  Unavailable: { reason: Schema.String },
})
export type CompanionConnection = typeof CompanionConnection.Type

export const ActivityStatus = defineTaggedUnion({
  Idle: { message: Schema.String },
  Working: { message: Schema.String },
  Ready: { message: Schema.String },
  Failed: { message: Schema.String },
})
export type ActivityStatus = typeof ActivityStatus.Type

export const VolumeContractPreview = defineTaggedUnion({
  None: {},
  UsbUdisks2: {},
  NasSmb: {},
})
export type VolumeContractPreview = typeof VolumeContractPreview.Type

// STRUCTS

export const PhotoRecord = Schema.Struct({
  captureInput: Schema.optional(CapturedSourceKind),
  mime: Schema.optional(Schema.String),
  width: Schema.optional(Schema.Number),
  height: Schema.optional(Schema.Number),
  byteLength: Schema.optional(Schema.Number),
  id: Schema.String,
  station: StationLiteral,
  seq: Schema.Number,
  digest: Schema.String,
  imageDataUrl: Schema.String,
  maybeThumbDataUrl: Schema.Option(Schema.String),
  maybePrintReceipt: Schema.Option(Schema.String),
  ticket: Schema.String,
  claimUrl: Schema.String,
  qrDataUrl: Schema.String,
  expires: Schema.Number,
  revoked: Schema.Boolean,
  approved: Schema.Boolean,
  host: Schema.Literals(['browser', 'companion']),
})
export type PhotoRecord = typeof PhotoRecord.Type

export const AlbumSnapshot = Schema.Struct({
  epoch: Schema.String,
  expanded: Schema.Boolean,
  consumerReady: Schema.Boolean,
  photos: Schema.Array(PhotoRecord),
  receipts: Schema.Array(Schema.String),
})
export type AlbumSnapshot = typeof AlbumSnapshot.Type

export const ComposerConfig = Schema.Struct({
  eventProfile: Schema.Literals(['birthday', 'festival']),
  storageBackend: StorageBackend,
  printCapability: PrintCapability,
  qrClaimEnabled: Schema.Boolean,
  stationCount: Schema.Number,
  wiringEngine: WiringEngine,
  volumePreview: VolumeContractPreview,
})
export type ComposerConfig = typeof ComposerConfig.Type

export const PlannedResourceRow = Schema.Struct({
  id: Schema.String,
  type: Schema.String,
  action: Schema.Literals([
    'create',
    'update',
    'noop',
    'delete',
    'replace',
    'orphaned',
    'adopted',
  ]),
})
export type PlannedResourceRow = typeof PlannedResourceRow.Type

export const PlanEdge = Schema.Tuple([Schema.String, Schema.String])
export type PlanEdge = typeof PlanEdge.Type

export const PlanPreview = Schema.Struct({
  source: Schema.Literals(['native-alchemy-companion', 'browser-simulation']),
  resources: Schema.Array(PlannedResourceRow),
  edges: Schema.Array(PlanEdge),
  hasChanges: Schema.Boolean,
  driftDetected: Schema.Boolean,
  released: Schema.Boolean,
  sentinelRetained: Schema.Boolean,
  provenance: Schema.String,
  outputsSummary: Schema.Array(Schema.String),
})
export type PlanPreview = typeof PlanPreview.Type

export const WrongBindingReceipt = Schema.Struct({
  operation: Schema.String,
  outcome: Schema.String,
  error: Schema.String,
  provenance: Schema.String,
})
export type WrongBindingReceipt = typeof WrongBindingReceipt.Type

export const VolumeContractReceipt = Schema.Struct({
  kind: Schema.String,
  mode: Schema.String,
  outcome: Schema.String,
  maybeError: Schema.Option(Schema.String),
  boundary: Schema.String,
})
export type VolumeContractReceipt = typeof VolumeContractReceipt.Type

export const ClaimResult = Schema.Struct({
  imageDataUrl: Schema.String,
  digest: Schema.String,
  source: Schema.Literals(['browser', 'companion']),
})
export type ClaimResult = typeof ClaimResult.Type

export const FiveAxisRow = Schema.Struct({
  axis: Schema.Literals([
    'volume',
    'substitution',
    'structural-capability',
    'lifecycle',
    'authority',
  ]),
  summary: Schema.String,
  manualEffect: Schema.String,
  nativeAlchemy: Schema.String,
  workflowDiffLines: Schema.Number,
  equal: Schema.Boolean,
})
export type FiveAxisRow = typeof FiveAxisRow.Type

// ROOT MODEL

export const Model = Schema.Struct({
  surface: Schema.Literals(['landing', 'product', 'how', 'central', 'stage', 'claim', 'overview', 'setup', 'album', 'printing']),
  kiosk: Schema.Boolean,
  labHost: Schema.Boolean,
  applicationOnly: Schema.Boolean,
  applicationExpanded: Schema.Boolean,
  festivalPerspective: FestivalPerspective,
  scalingDimension: ScalingDimension,
  companionDelivery: Schema.Boolean,
  companionRoute: Schema.Boolean,
  companionAvailable: Schema.Boolean,
  previewStation: Schema.Option(StationLiteral),
  presence: Schema.Option(Schema.Struct({ stations: Schema.Array(Schema.String), displays: Schema.Number })),
  campaignCounts: Schema.Option(Schema.Array(Schema.Struct({ tenant: Schema.String, saved: Schema.Number, approved: Schema.Number, exampleSeq: Schema.Number }))),
  chapter: Chapter,
  workspaceMode: WorkspaceMode,
  boothStage: BoothStage,
  saveAttempt: Schema.Number,
  countdownMode: CountdownMode,
  sessionScope: Schema.String,
  selectedStation: StationLiteral,
  role: RoleLiteral,
  runtimeBackend: RuntimeBackend,
  companion: CompanionConnection,
  camera: CameraState,
  requestingCamera: Schema.Boolean,
  status: ActivityStatus,
  album: AlbumSnapshot,
  composer: ComposerConfig,
  plan: PlanPreview,
  maybeSelectedGraphNode: Schema.Option(Schema.String),
  claimInput: Schema.String,
  maybeClaimedPhoto: Schema.Option(ClaimResult),
  maybeWrongBinding: Schema.Option(WrongBindingReceipt),
  maybeVolumeReceipt: Schema.Option(VolumeContractReceipt),
  comparisonRows: Schema.Array(FiveAxisRow),
  appliedConfigSignature: Schema.String,
})
export type Model = typeof Model.Type

export const DEFAULT_FIVE_AXIS_ROWS: ReadonlyArray<FiveAxisRow> = [
  {
    axis: 'volume',
    summary: 'Scale from 1 station (A) to 5 stations (A..E) in shared topology',
    manualEffect: 'Update station grants; 0 resource additions; identical SHA-256',
    nativeAlchemy: 'Update stationCount prop; 0 resource additions; identical SHA-256',
    workflowDiffLines: 0,
    equal: true,
  },
  {
    axis: 'substitution',
    summary: 'Substitute storage backend with identity-checked volume fixture',
    manualEffect: 'Swap volume binding in Effect Layer; refuses wrong volume',
    nativeAlchemy: 'Same volume contract fixture + UDisks2/SMB selector proofs',
    workflowDiffLines: 0,
    equal: true,
  },
  {
    axis: 'structural-capability',
    summary: 'Add optional print capability (none -> file-spool -> virtual-ipp)',
    manualEffect: 'Manually create spool dir & bind Layer; identical job receipt',
    nativeAlchemy: 'Declares FRAME.FileSpool or FRAME.VirtualIppSpool + RFC 8010 IPP',
    workflowDiffLines: 0,
    equal: true,
  },
  {
    axis: 'lifecycle',
    summary: 'Plan preview, create, no-op, change, drift, repair, release+retention',
    manualEffect: 'Imperative setup only; no state store, plan diff, or drift repair',
    nativeAlchemy: 'Real Plan.make, Apply.apply, drift detection/repair, retained PNGs',
    workflowDiffLines: 0,
    equal: false,
  },
  {
    axis: 'authority',
    summary: 'Negative scope, cross-event, expiry/revoke, conflict, wrong-binding',
    manualEffect: 'Catalog enforces grants & throws wrong-binding on unbound spool',
    nativeAlchemy: 'Proves plan/runtime/receipt disagreement when spool binding omitted',
    workflowDiffLines: 0,
    equal: true,
  },
]

export const emptyAlbum = (epoch = 'initial'): AlbumSnapshot => ({
  epoch,
  expanded: false,
  consumerReady: true,
  photos: [],
  receipts: [],
})

export const configSignature = (c: ComposerConfig): string =>
  `${c.eventProfile}|${c.storageBackend._tag}|${c.printCapability._tag}|${c.qrClaimEnabled ? 'qr' : 'noqr'}|${c.stationCount}|${c.wiringEngine._tag}`

export const initialComposerFor = (
  chapter: Chapter,
  persistent: boolean,
): ComposerConfig =>
  Chapter.match<ComposerConfig>(chapter, {
    Birthday: () => ({
      eventProfile: 'birthday',
      storageBackend: persistent
        ? StorageBackend.IndexedDb()
        : StorageBackend.Memory(),
      printCapability: PrintCapability.None(),
      qrClaimEnabled: true,
      stationCount: 1,
      wiringEngine: WiringEngine.NativeAlchemy(),
      volumePreview: VolumeContractPreview.None(),
    }),
    Festival: () => ({
      eventProfile: 'festival',
      storageBackend: StorageBackend.IndexedDb(),
      printCapability: PrintCapability.FileSpool(),
      qrClaimEnabled: true,
      stationCount: 5,
      wiringEngine: WiringEngine.NativeAlchemy(),
      volumePreview: VolumeContractPreview.None(),
    }),
  })

export const optionNone = Option.none
export const optionSome = Option.some
