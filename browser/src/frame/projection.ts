// Pure evidence-driven state projections for FRAME V2.
// Every SVG diagram node, festival station state, capability requirement, and
// authority boundary badge is derived directly from Model state — never decorative.
import { Array, Option } from 'effect'

import {
  Chapter,
  ComposerConfig,
  CompanionConnection,
  PrintCapability,
  RuntimeBackend,
  StorageBackend,
  VolumeContractPreview,
  WiringEngine,
  type Model,
  type PlanEdge,
  type PlanPreview,
  type PlannedResourceRow,
  type StationId,
} from './model.ts'

export type GraphNodeState =
  | 'active'
  | 'planned-create'
  | 'planned-update'
  | 'noop'
  | 'drifted'
  | 'released'
  | 'missing-binding'
  | 'preview-only'
  | 'inactive'

export interface GraphNodeProjection {
  readonly id: string
  readonly label: string
  readonly resourceType: string
  readonly x: number
  readonly y: number
  readonly state: GraphNodeState
  readonly detail: string
  readonly outputHint: string
  readonly activeInConfig: boolean
  readonly selected: boolean
}

export interface GraphEdgeProjection {
  readonly from: string
  readonly to: string
  readonly active: boolean
  readonly dashed: boolean
}

export interface GraphProjection {
  readonly nodes: ReadonlyArray<GraphNodeProjection>
  readonly edges: ReadonlyArray<GraphEdgeProjection>
  readonly sourceLabel: string
  readonly hasDrift: boolean
  readonly hasWrongBinding: boolean
  readonly wiringLabel: string
}

export interface StationProjection {
  readonly id: StationId
  readonly name: string
  readonly x: number
  readonly y: number
  readonly enabled: boolean
  readonly registered: boolean
  readonly selected: boolean
  readonly photoCount: number
  readonly approvedCount: number
  readonly printedCount: number
  readonly authorityScope: string
}

export interface FestivalMapProjection {
  readonly stations: ReadonlyArray<StationProjection>
  readonly stageApprovedCount: number
  readonly spoolQueuedCount: number
  readonly spoolActiveLabel: string
  readonly activeStationCount: number
}

export interface EffectCapabilityRow {
  readonly service: string
  readonly contract: string
  readonly activeImplementation: string
  readonly owner: string
  readonly status: 'bound' | 'optional-off' | 'unbound-error' | 'preview-only'
}

export interface AuthorityScopeRow {
  readonly scope: string
  readonly capability: string
  readonly boundary: string
  readonly verification: string
}

export function buildOfflinePlan(
  config: ComposerConfig,
  appliedSignature: string,
  currentSignature: string,
  options?: { drift?: boolean; released?: boolean; sentinelRetained?: boolean },
): PlanPreview {
  const sameAsApplied = appliedSignature === currentSignature
  const released = options?.released ?? false
  const drift = options?.drift ?? false

  if (released) {
    const releasedRows: Array<PlannedResourceRow> = [
      { id: 'workspace', type: 'FRAME.Workspace', action: 'delete' },
      { id: 'catalog', type: 'FRAME.Catalog', action: 'delete' },
    ]
    if (config.printCapability._tag === 'FileSpool') {
      releasedRows.push({
        id: 'file-spool',
        type: 'FRAME.FileSpool',
        action: 'delete',
      })
    } else if (config.printCapability._tag === 'VirtualIpp') {
      releasedRows.push({
        id: 'virtual-ipp',
        type: 'FRAME.VirtualIppSpool',
        action: 'delete',
      })
    }
    return {
      source: 'browser-simulation',
      resources: releasedRows,
      edges: [],
      hasChanges: true,
      driftDetected: false,
      released: true,
      sentinelRetained: options?.sentinelRetained ?? true,
      provenance:
        'BROWSER SIMULATION (OFFLINE) — connect local companion for live alchemy/Plan.make',
      outputsSummary: ['registration released; originals retained'],
    }
  }

  const wsAction: PlannedResourceRow['action'] = drift
    ? 'update'
    : appliedSignature === 'unapplied'
      ? 'create'
      : sameAsApplied
        ? 'noop'
        : 'update'

  const catalogAction: PlannedResourceRow['action'] =
    appliedSignature === 'unapplied' ? 'create' : 'noop'

  const resources: Array<PlannedResourceRow> = [
    { id: 'workspace', type: 'FRAME.Workspace', action: wsAction },
    { id: 'catalog', type: 'FRAME.Catalog', action: catalogAction },
  ]
  const edges: Array<PlanEdge> = [['catalog', 'workspace']]
  const outputsSummary: Array<string> = [
    `directory: event (${config.storageBackend._tag})`,
    `profile: ${config.eventProfile} (${config.stationCount} station${config.stationCount === 1 ? '' : 's'})`,
  ]

  PrintCapability.match(config.printCapability, {
    None: () => undefined,
    FileSpool: () => {
      resources.push({
        id: 'file-spool',
        type: 'FRAME.FileSpool',
        action: sameAsApplied && !drift ? 'noop' : 'create',
      })
      edges.push(['file-spool', 'workspace'])
      outputsSummary.push('spool: event/spool-<instance> (digital file spool)')
    },
    VirtualIpp: () => {
      resources.push({
        id: 'virtual-ipp',
        type: 'FRAME.VirtualIppSpool',
        action: sameAsApplied && !drift ? 'noop' : 'create',
      })
      edges.push(['virtual-ipp', 'workspace'])
      outputsSummary.push(
        'ippSpool: event/ipp-spool-<instance> (loopback RFC 8010/8011)',
      )
    },
  })

  return {
    source: 'browser-simulation',
    resources,
    edges,
    hasChanges: resources.some(r => r.action !== 'noop'),
    driftDetected: drift,
    released: false,
    sentinelRetained: options?.sentinelRetained ?? true,
    provenance:
      'BROWSER SIMULATION (OFFLINE) — connect local companion for live alchemy/Plan.make',
    outputsSummary,
  }
}

function actionToNodeState(
  action: PlannedResourceRow['action'] | undefined,
  plan: PlanPreview,
): GraphNodeState {
  if (plan.released) {
    return 'released'
  }
  if (!action) {
    return 'inactive'
  }
  if (action === 'noop') {
    return 'active'
  }
  if (action === 'create') {
    return 'planned-create'
  }
  if (action === 'update') {
    return plan.driftDetected ? 'drifted' : 'planned-update'
  }
  if (action === 'delete' || action === 'orphaned') {
    return 'released'
  }
  return 'active'
}

export function graphStateOf(model: Model): GraphProjection {
  const selectedId = Option.getOrElse(model.maybeSelectedGraphNode, () => '')
  const byId = new Map(model.plan.resources.map(r => [r.id, r]))
  const hasWrongBinding = Option.isSome(model.maybeWrongBinding)

  const wsRow = byId.get('workspace')
  const catalogRow = byId.get('catalog')
  const fileSpoolRow = byId.get('file-spool')
  const ippRow = byId.get('virtual-ipp')

  const storageLabel = StorageBackend.match(model.composer.storageBackend, {
    Memory: () => 'Browser Memory (volatile)',
    IndexedDb: () => 'Browser IndexedDB (40-photo cap)',
    LocalFilesystem: () => 'Companion SQLite + Originals Dir',
  })

  const fileSpoolActive = model.composer.printCapability._tag === 'FileSpool'
  const ippActive = model.composer.printCapability._tag === 'VirtualIpp'
  const volumePreviewActive = model.composer.volumePreview._tag !== 'None'

  const nodes: Array<GraphNodeProjection> = [
    {
      id: 'workspace',
      label: 'FRAME.Workspace',
      resourceType: 'FRAME.Workspace',
      x: 340,
      y: 44,
      state: actionToNodeState(wsRow?.action, model.plan),
      detail: `Owner marker .owner + profile.json (${model.composer.eventProfile})`,
      outputHint: model.plan.released
        ? 'released (originals retained)'
        : `event/ (${model.composer.stationCount} station scope${model.composer.stationCount === 1 ? '' : 's'})`,
      activeInConfig: true,
      selected: selectedId === 'workspace',
    },
    {
      id: 'catalog',
      label: 'FRAME.Catalog',
      resourceType: 'FRAME.Catalog',
      x: 130,
      y: 168,
      state: actionToNodeState(catalogRow?.action, model.plan),
      detail: storageLabel,
      outputHint: `${model.album.photos.length} stored photo${model.album.photos.length === 1 ? '' : 's'}`,
      activeInConfig: true,
      selected: selectedId === 'catalog',
    },
    {
      id: 'file-spool',
      label: 'FRAME.FileSpool',
      resourceType: 'FRAME.FileSpool',
      x: 340,
      y: 168,
      state:
        hasWrongBinding && fileSpoolActive
          ? 'missing-binding'
          : fileSpoolActive
            ? actionToNodeState(fileSpoolRow?.action, model.plan)
            : 'inactive',
      detail: hasWrongBinding
        ? 'Runtime spool binding omitted (wrong-binding 503)'
        : 'Durable digital PNG spool (no physical printer)',
      outputHint: fileSpoolActive
        ? 'event/spool-<instance>'
        : 'not declared in current profile',
      activeInConfig: fileSpoolActive,
      selected: selectedId === 'file-spool',
    },
    {
      id: 'virtual-ipp',
      label: 'FRAME.VirtualIpp',
      resourceType: 'FRAME.VirtualIppSpool',
      x: 550,
      y: 168,
      state:
        hasWrongBinding && ippActive
          ? 'missing-binding'
          : ippActive
            ? actionToNodeState(ippRow?.action, model.plan)
            : 'inactive',
      detail: 'RFC 8010/8011 IPP/2.0 loopback server (no CUPS queue)',
      outputHint: CompanionConnection.match(model.companion, {
        Connected: c =>
          c.virtualIppActive
            ? `127.0.0.1:${Option.getOrElse(c.virtualIppPort, () => 0)}/ipp/print`
            : 'ready to apply virtual-ipp',
        OfflineStatic: () => 'loopback IPP requires companion',
        Connecting: () => 'connecting…',
        Unavailable: () => 'loopback IPP requires companion',
      }),
      activeInConfig: ippActive,
      selected: selectedId === 'virtual-ipp',
    },
    {
      id: 'qr-claim',
      label: 'QR Claim Gate',
      resourceType: 'Runtime Capability',
      x: 130,
      y: 282,
      state: model.composer.qrClaimEnabled ? 'active' : 'inactive',
      detail: 'Scoped bearer ticket -> exact original bytes (5m TTL)',
      outputHint: model.composer.qrClaimEnabled
        ? 'SVG QR + scoped link active'
        : 'disabled in composer',
      activeInConfig: model.composer.qrClaimEnabled,
      selected: selectedId === 'qr-claim',
    },
    {
      id: 'usb-nas-preview',
      label: 'USB / NAS Fixture',
      resourceType: 'Preview Contract Only',
      x: 550,
      y: 282,
      state: volumePreviewActive ? 'preview-only' : 'inactive',
      detail: VolumeContractPreview.match(model.composer.volumePreview, {
        None: () => 'Optional preview selector off',
        UsbUdisks2: () =>
          'PREVIEW ONLY: UDisks2 JSON snapshot + .frame-volume marker (no OS mount)',
        NasSmb: () =>
          'PREVIEW ONLY: SMB share JSON-RPC fixture + .frame-volume marker (no socket)',
      }),
      outputHint: 'Never mounts host devices',
      activeInConfig: volumePreviewActive,
      selected: selectedId === 'usb-nas-preview',
    },
  ]

  const edges: Array<GraphEdgeProjection> = [
    { from: 'catalog', to: 'workspace', active: true, dashed: false },
    {
      from: 'file-spool',
      to: 'workspace',
      active: fileSpoolActive,
      dashed: !fileSpoolActive || hasWrongBinding,
    },
    {
      from: 'virtual-ipp',
      to: 'workspace',
      active: ippActive,
      dashed: !ippActive || hasWrongBinding,
    },
    {
      from: 'qr-claim',
      to: 'catalog',
      active: model.composer.qrClaimEnabled,
      dashed: !model.composer.qrClaimEnabled,
    },
    {
      from: 'usb-nas-preview',
      to: 'catalog',
      active: volumePreviewActive,
      dashed: true,
    },
  ]

  const sourceLabel =
    model.plan.source === 'native-alchemy-companion'
      ? 'LIVE NATIVE ALCHEMY PLAN (alchemy/Plan.make)'
      : 'BROWSER SIMULATION (OFFLINE)'

  const wiringLabel = WiringEngine.match(model.composer.wiringEngine, {
    ManualEffect: () => 'Manual Effect Layer (Context.Service + Layer)',
    NativeAlchemy: () => 'Native Alchemy Stack (Resource + Provider + localState)',
  })

  return {
    nodes,
    edges,
    sourceLabel,
    hasDrift: model.plan.driftDetected,
    hasWrongBinding,
    wiringLabel,
  }
}

const STATION_META: ReadonlyArray<{
  readonly id: StationId
  readonly name: string
  readonly x: number
  readonly y: number
}> = [
  { id: 'A', name: 'Main Gate', x: 100, y: 80 },
  { id: 'B', name: 'Sound Meadow', x: 250, y: 58 },
  { id: 'C', name: 'Craft Alley', x: 410, y: 80 },
  { id: 'D', name: 'Lakefront', x: 180, y: 186 },
  { id: 'E', name: 'Artist Lounge', x: 350, y: 186 },
]

export function festivalMapOf(model: Model): FestivalMapProjection {
  const isBirthday = Chapter.guards.Birthday(model.chapter)
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)

  const stations = Array.map(STATION_META, (meta, index) => {
    const withinCount = isBirthday
      ? meta.id === 'A'
      : index < model.composer.stationCount
    const registered =
      meta.id !== 'E' || model.album.expanded || isCompanion
    const photosForStation = Array.filter(
      model.album.photos,
      p => p.station === meta.id,
    )
    const approvedCount = Array.filter(photosForStation, p => p.approved).length
    const printedCount = Array.filter(photosForStation, p =>
      Option.isSome(p.maybePrintReceipt),
    ).length
    return {
      id: meta.id,
      name: isBirthday && meta.id === 'A' ? 'Garden Camera' : meta.name,
      x: meta.x,
      y: meta.y,
      enabled: withinCount,
      registered,
      selected: model.selectedStation === meta.id,
      photoCount: photosForStation.length,
      approvedCount,
      printedCount,
      authorityScope: isCompanion
        ? `companion bearer grant · station-${meta.id}`
        : `synthetic browser role · station-${meta.id}`,
    }
  })

  const stageApprovedCount = Array.filter(
    model.album.photos,
    p => p.approved,
  ).length
  const spoolQueuedCount = Array.filter(
    model.album.photos,
    p => Option.isNone(p.maybePrintReceipt),
  ).length

  const spoolActiveLabel = PrintCapability.match(
    model.composer.printCapability,
    {
      None: () => 'Print off (birthday topology)',
      FileSpool: () => 'Digital File Spool (no paper)',
      VirtualIpp: () => 'Virtual IPP/2.0 Loopback',
    },
  )

  return {
    stations,
    stageApprovedCount,
    spoolQueuedCount,
    spoolActiveLabel,
    activeStationCount: Array.filter(stations, s => s.enabled && s.registered)
      .length,
  }
}

export function effectCapabilitiesOf(
  model: Model,
): ReadonlyArray<EffectCapabilityRow> {
  const hasWrongBinding = Option.isSome(model.maybeWrongBinding)
  const storageImpl = RuntimeBackend.match(model.runtimeBackend, {
    BrowserMemory: () => 'MemoryStore (volatile browser Map)',
    BrowserIndexedDb: () => 'IndexedDB atomic readwrite tx (40-photo cap)',
    LocalCompanion: () => 'SQLite Catalog + atomic linkSync originals',
  })

  const printImpl = PrintCapability.match(model.composer.printCapability, {
    None: () => 'Not installed (PrintUnavailable)',
    FileSpool: () =>
      hasWrongBinding
        ? 'UNBOUND (wrong-binding 503 negative control)'
        : 'FRAME.FileSpool digital PNG writer',
    VirtualIpp: () =>
      hasWrongBinding
        ? 'UNBOUND (wrong-binding 503 negative control)'
        : 'FRAME.VirtualIppSpool RFC 8010/8011 loopback server',
  })

  return [
    {
      service: 'PhotoStore',
      contract: 'putIfAbsent / put / get / list',
      activeImplementation: storageImpl,
      owner: RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
        ? 'FRAME.Catalog'
        : 'browser',
      status: 'bound',
    },
    {
      service: 'JobQueue',
      contract: 'send(Job) -> idempotent thumbnail/caption',
      activeImplementation: 'LocalJobQueue (in-process Effect Layer)',
      owner: 'browser/src/core/local.ts',
      status: 'bound',
    },
    {
      service: 'Registry',
      contract: 'event / booth lookup (A..E)',
      activeImplementation: `${model.composer.eventProfile} (${model.composer.stationCount} station scopes)`,
      owner: 'FRAME.Workspace',
      status: 'bound',
    },
    {
      service: 'PrintSpooler',
      contract: 'submit(PrintJob) -> durable receipt',
      activeImplementation: printImpl,
      owner:
        model.composer.printCapability._tag === 'VirtualIpp'
          ? 'FRAME.VirtualIppSpool'
          : 'FRAME.FileSpool',
      status: hasWrongBinding
        ? 'unbound-error'
        : model.composer.printCapability._tag === 'None'
          ? 'optional-off'
          : 'bound',
    },
    {
      service: 'VolumeContract (Preview)',
      contract: 'UDisks2 / SMB snapshot -> .frame-volume marker',
      activeImplementation: VolumeContractPreview.match(
        model.composer.volumePreview,
        {
          None: () => 'Not selected',
          UsbUdisks2: () => 'usbFixture (JSON snapshot only; no D-Bus)',
          NasSmb: () => 'nasFixture (JSON-RPC fixture only; no SMB)',
        },
      ),
      owner: 'companion/mount-contract.mjs',
      status:
        model.composer.volumePreview._tag === 'None'
          ? 'optional-off'
          : 'preview-only',
    },
  ]
}

export function authorityMatrixOf(
  model: Model,
): ReadonlyArray<AuthorityScopeRow> {
  const isCompanion = RuntimeBackend.guards.LocalCompanion(model.runtimeBackend)
  return [
    {
      scope: `Station A–${(['A', 'B', 'C', 'D', 'E'] as const)[Math.max(0, model.composer.stationCount - 1)]}`,
      capability: 'capture original, mint visitor claim, submit print job',
      boundary: isCompanion
        ? 'Server-issued rotating bearer grant on 127.0.0.1'
        : 'Synthetic browser role (same-origin tab)',
      verification: 'Conflicting bytes refused (409); station cannot moderate (403)',
    },
    {
      scope: 'Operator / Reviewer',
      capability: 'register artist station E, approve/withdraw stage, revoke claims, run Alchemy lifecycle',
      boundary: isCompanion
        ? 'Companion operator scope + owned workspace .owner marker'
        : 'Synthetic reviewer toggle (browser-only state)',
      verification: 'Unapproved photos hidden from stage; revoked tokens return 404',
    },
    {
      scope: 'Stage Display',
      capability: 'read approved stage feed only',
      boundary: isCompanion
        ? 'Display-scoped bearer grant'
        : 'Read-only view over approved browser photos',
      verification: 'Withdrawing a photo immediately removes it from stage',
    },
    {
      scope: 'Visitor QR Claim',
      capability: 'retrieve exact byte-for-byte original PNG/BMP',
      boundary: isCompanion
        ? 'Opaque SHA-256-hashed token in SQLite; 5-minute TTL; loopback only'
        : 'Browser-local ticket scoped to current session & origin',
      verification: 'Cross-event, expired, and revoked tokens refused (404)',
    },
  ]
}
