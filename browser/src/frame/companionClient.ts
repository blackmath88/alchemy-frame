// Thin loopback HTTP adapter for the local FRAME companion (/api/frame/*).
// NEVER called automatically on static build load; invoked only when the user
// explicitly clicks "Connect local companion" or runs companion actions.
import { Option, Schema } from 'effect'
import { companionHeaders, sha256Hex } from './client.ts'
import {
  Chapter,
  ClientPrincipal,
  type CapturedSourceKind,
  DEFAULT_FIVE_AXIS_ROWS,
  PrintCapability,
  StorageBackend,
  initialComposerFor,
  type AlbumSnapshot,
  type ComposerConfig,
  type FiveAxisRow,
  type PhotoRecord,
  type PlanEdge,
  type PlanPreview,
  type PlannedResourceRow,
  type StationId,
  type VolumeContractReceipt,
  type WrongBindingReceipt,
} from './model.ts'
import { renderQrDataUrl } from './qr.ts'

async function fetchJson(path: string, init?: RequestInit): Promise<any> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...companionHeaders(),
      ...(init?.body ? { 'content-type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  })
  const text = await response.text()
  const parsed = text ? JSON.parse(text) : {}
  if (!response.ok) {
    const detail = parsed?.error || `HTTP ${response.status}`
    throw new Error(detail)
  }
  return parsed
}

function toPrintCapString(cap: PrintCapability): 'none' | 'file-spool' | 'virtual-ipp' {
  return PrintCapability.match<'none' | 'file-spool' | 'virtual-ipp'>(cap, {
    None: () => 'none',
    FileSpool: () => 'file-spool',
    VirtualIpp: () => 'virtual-ipp',
  })
}

export function mapCompanionPlan(
  raw: any,
  options?: {
    released?: boolean
    sentinelRetained?: boolean
    outputs?: Record<string, string>
  },
): PlanPreview {
  const resources: Array<PlannedResourceRow> = Array.isArray(raw?.resources)
    ? raw.resources.map((r: any) => ({
        id: String(r.id),
        type: String(r.type || 'FRAME.Resource'),
        action: (r.action || 'noop') as PlannedResourceRow['action'],
      }))
    : []
  const edges: Array<PlanEdge> = Array.isArray(raw?.edges)
    ? raw.edges.map((e: any) => [String(e[0]), String(e[1])] as PlanEdge)
    : []
  const outputsSummary: Array<string> = []
  if (options?.outputs) {
    for (const [key, val] of Object.entries(options.outputs)) {
      if (val) outputsSummary.push(`${key}: ${val}`)
    }
  }
  return {
    source: 'native-alchemy-companion',
    resources,
    edges,
    hasChanges: Boolean(raw?.hasChanges),
    driftDetected: Boolean(raw?.driftDetected),
    released: Boolean(options?.released),
    sentinelRetained: options?.sentinelRetained ?? true,
    provenance: String(
      raw?.provenance || 'alchemy/Plan.make via local companion',
    ),
    outputsSummary,
  }
}

export function mapCompanionStateToAlbum(raw: any): AlbumSnapshot {
  const photos: Array<PhotoRecord> = Array.isArray(raw?.photos)
    ? raw.photos.map((row: any, idx: number) => {
        const claimLink = row.lastClaim?.link || ''
        const claimToken = row.lastClaim?.token || ''
        const qr =
          row.lastClaim?.qr || (claimLink ? renderQrDataUrl(claimLink) : '')
        const printReceipt = row.printReceipt
          ? `${row.printReceipt.implementation}: ${row.printReceipt.job || `job #${row.printReceipt.jobId}`} (${row.printReceipt.status})`
          : undefined
        return {
          id: String(row.id),
          captureInput: row.captureInput ?? undefined,
          mime: row.mime,
          width: row.width ?? undefined,
          height: row.height ?? undefined,
          byteLength: row.length,
          station: (['A', 'B', 'C', 'D', 'E'].includes(row.station)
            ? row.station
            : 'A') as StationId,
          seq: Number(/_(\d+)$/.exec(row.id)?.[1]) || idx + 1,
          digest: 'sha256:' + String(row.digest || ''),
          imageDataUrl: String(row.previewUrl || ''),
          maybeThumbDataUrl: Option.none(),
          maybePrintReceipt: printReceipt ? Option.some(printReceipt) : Option.none(),
          ticket: claimToken,
          claimUrl: claimLink,
          qrDataUrl: qr,
          expires: Number(row.lastClaim?.expires ?? 0),
          revoked: false,
          approved: Boolean(row.approved),
          host: 'companion',
        }
      })
    : []
  return {
    epoch: 'companion-sqlite',
    expanded: true,
    consumerReady: true,
    photos,
    receipts: Array.isArray(raw?.receipts)
      ? raw.receipts.map((r: any) => String(r))
      : [],
  }
}

async function readPrivateAlbum(event: 'birthday' | 'festival') {
  const state = await fetchJson('/api/frame/state?event=' + event)
  await Promise.all(
    state.photos.map(
      async (row: {
        previewUrl: string
        digest: string
        mime: string
        length: number
      }) => {
        const response = await fetch(row.previewUrl, {
          headers: companionHeaders(),
        })
        if (!response.ok)
          throw Error('Original unavailable (' + response.status + ')')
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (
          bytes.length !== row.length ||
          (await sha256Hex(bytes)) !== 'sha256:' + row.digest
        )
          throw Error('Companion original failed its integrity check')
        let binary = ''
        for (const byte of bytes) binary += String.fromCharCode(byte)
        row.previewUrl = 'data:' + row.mime + ';base64,' + btoa(binary)
      },
    ),
  )
  return state
}

const CompanionConfig = Schema.Struct({
  profile: Schema.Literals(['birthday', 'festival']),
  printCapability: Schema.Literals(['none', 'file-spool', 'virtual-ipp']),
  qrClaim: Schema.Boolean,
  stationCount: Schema.Int,
})

export async function connectCompanion(
  event: 'birthday' | 'festival',
): Promise<{
  origin: string
  principal: ClientPrincipal
  album: AlbumSnapshot
  plan: PlanPreview
  virtualIppActive: boolean
  virtualIppPort: Option.Option<number>
  comparisonRows: ReadonlyArray<FiveAxisRow>
  composer: ComposerConfig
}> {
  const status = await fetchJson('/api/frame/status')
  const state = await readPrivateAlbum(event)
  const config = Schema.decodeUnknownSync(CompanionConfig)(status.config)
  const printCapabilities = {
    none: PrintCapability.None(),
    'file-spool': PrintCapability.FileSpool(),
    'virtual-ipp': PrintCapability.VirtualIpp(),
  }
  const plan = mapCompanionPlan(status.lastPlan, {
    sentinelRetained: Boolean(status.retention?.sentinelRetained),
    outputs: status.lastOutputs,
  })
  const virtualIppActive = Boolean(status.virtualIpp?.active)
  const virtualIppPort =
    typeof status.virtualIpp?.loopbackPort === 'number'
      ? Option.some(status.virtualIpp.loopbackPort)
      : Option.none()
  return {
    principal: Schema.decodeUnknownSync(ClientPrincipal)(status.principal),
    origin: String(status.origin || 'http://127.0.0.1:41819'),
    album: mapCompanionStateToAlbum(state),
    plan,
    virtualIppActive,
    virtualIppPort,
    comparisonRows: DEFAULT_FIVE_AXIS_ROWS,
    composer: {
      ...initialComposerFor(config.profile === 'birthday' ? Chapter.Birthday() : Chapter.Festival(), true),
      storageBackend: StorageBackend.LocalFilesystem(),
      printCapability: printCapabilities[config.printCapability],
      qrClaimEnabled: config.qrClaim,
      stationCount: config.stationCount,
    },
  }
}

export async function fetchCompanionState(
  event: 'birthday' | 'festival',
): Promise<AlbumSnapshot> {
  const state = await readPrivateAlbum(event)
  return mapCompanionStateToAlbum(state)
}

export async function captureCompanion(args: {
  event: 'birthday' | 'festival'
  station: StationId
  photoId?: string
  captureInput?: CapturedSourceKind
  pngBase64?: string
  conflict?: boolean
}): Promise<AlbumSnapshot> {
  await fetchJson('/api/frame/capture', {
    method: 'POST',
    body: JSON.stringify(args),
  })
  return fetchCompanionState(args.event)
}

export async function printCompanion(args: {
  event: 'birthday' | 'festival'
  station: StationId
  photoId: string
}): Promise<AlbumSnapshot> {
  await fetchJson('/api/frame/print', {
    method: 'POST',
    body: JSON.stringify(args),
  })
  return fetchCompanionState(args.event)
}

export async function moderateCompanion(args: {
  event: 'birthday' | 'festival'
  station: StationId
  photoId: string
  approved: boolean
}): Promise<AlbumSnapshot> {
  await fetchJson('/api/frame/moderate', {
    method: 'POST',
    body: JSON.stringify(args),
  })
  return fetchCompanionState(args.event)
}

export async function revokeCompanionClaim(args: {
  event: 'birthday' | 'festival'
  token: string
}): Promise<AlbumSnapshot> {
  await fetchJson('/api/frame/claim', {
    method: 'DELETE',
    body: JSON.stringify(args),
  })
  return fetchCompanionState(args.event)
}

export async function previewCompanionPlan(
  config: ComposerConfig,
): Promise<PlanPreview> {
  const res = await fetchJson('/api/frame/alchemy/plan', {
    method: 'POST',
    body: JSON.stringify({
      profile: config.eventProfile,
      printCapability: toPrintCapString(config.printCapability),
      qrClaim: config.qrClaimEnabled,
      stationCount: config.stationCount,
      storageBackend: 'local-filesystem',
    }),
  })
  return mapCompanionPlan(res.plan)
}

export async function applyCompanionPlan(config: ComposerConfig): Promise<{
  plan: PlanPreview
  operations: ReadonlyArray<string>
  virtualIppActive: boolean
  virtualIppPort: Option.Option<number>
}> {
  const res = await fetchJson('/api/frame/alchemy/apply', {
    method: 'POST',
    body: JSON.stringify({
      profile: config.eventProfile,
      printCapability: toPrintCapString(config.printCapability),
      qrClaim: config.qrClaimEnabled,
      stationCount: config.stationCount,
      storageBackend: 'local-filesystem',
    }),
  })
  return {
    plan: mapCompanionPlan(res.plan, { outputs: res.outputs }),
    operations: Array.isArray(res.operations) ? res.operations : [],
    virtualIppActive: Boolean(res.virtualIpp?.active),
    virtualIppPort:
      typeof res.virtualIpp?.loopbackPort === 'number'
        ? Option.some(res.virtualIpp.loopbackPort)
        : Option.none(),
  }
}

export async function introduceCompanionDrift(): Promise<PlanPreview> {
  const res = await fetchJson('/api/frame/alchemy/drift', {
    method: 'POST',
    body: '{}',
  })
  return mapCompanionPlan(res.plan)
}

export async function releaseCompanionStack(): Promise<{
  plan: PlanPreview
  sentinelRetained: boolean
}> {
  const res = await fetchJson('/api/frame/alchemy/release', {
    method: 'POST',
    body: '{}',
  })
  const sentinelRetained = Boolean(res.retention?.sentinelRetained)
  return {
    plan: mapCompanionPlan(res.plan, { released: true, sentinelRetained }),
    sentinelRetained,
  }
}

export async function testCompanionWrongBinding(): Promise<WrongBindingReceipt> {
  const res = await fetchJson('/api/frame/alchemy/wrong-binding', {
    method: 'POST',
    body: '{}',
  })
  const wb = res.wrongBinding
  return {
    operation: String(wb?.operation || 'enqueue'),
    outcome: String(wb?.outcome || 'denied'),
    error: String(wb?.error || 'wrong-binding'),
    provenance: String(wb?.provenance || 'companion negative control'),
  }
}

export async function testCompanionVolumeContract(
  kind: 'usb-udisks2' | 'nas-smb',
  simulateMismatch: boolean,
): Promise<VolumeContractReceipt> {
  const res = await fetchJson('/api/frame/volume-contract', {
    method: 'POST',
    body: JSON.stringify({ kind, simulateMismatch }),
  })
  return {
    kind: String(res.kind || kind),
    mode: String(res.mode || 'preview-fixture-only'),
    outcome: String(res.outcome || 'refused'),
    maybeError: res.error ? Option.some(String(res.error)) : Option.none(),
    boundary: String(res.boundary || ''),
  }
}
