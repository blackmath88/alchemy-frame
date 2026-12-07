import { Effect, Option, Schema } from 'effect'
import { Command, Mount } from 'foldkit'

import { capture, digest, toDataUrl } from '../core/image.ts'
import { access, claim } from './client.ts'
import {
  applyCompanionPlan,
  captureCompanion,
  connectCompanion,
  fetchCompanionState,
  introduceCompanionDrift,
  moderateCompanion,
  previewCompanionPlan,
  printCompanion,
  releaseCompanionStack,
  revokeCompanionClaim,
  testCompanionVolumeContract,
  testCompanionWrongBinding,
} from './companionClient.ts'
import { stations, type Action, type Album, type Input } from './domain.ts'
import { Message } from './message.ts'
import {
  ComposerConfig,
  RoleLiteral,
  StationLiteral,
  configSignature,
  type AlbumSnapshot,
  type PhotoRecord,
} from './model.ts'
import { renderQrDataUrl } from './qr.ts'
import {
  attachWebcamToVideo,
  captureWebcamPngBase64,
  detachWebcamFromVideo,
  startWebcam,
  stopWebcam,
} from './webcam.ts'

// HELPERS

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function sha256ShortHex(bytes: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const copy = new Uint8Array(bytes.byteLength)
    copy.set(bytes)
    const buf = await crypto.subtle.digest('SHA-256', copy)
    const hex = Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('')
    return `sha256:${hex.slice(0, 12)}`
  }
  return digest(bytes)
}

export function albumToSnapshot(album: Album, scope: string): AlbumSnapshot {
  const photos: Array<PhotoRecord> = album.photos.map(p => {
    const claimUrl = `?mode=${scope === 'leni-garden' ? 'birthday' : 'festival'}&view=claim&ticket=${encodeURIComponent(p.ticket)}`
    return {
      id: p.id,
      station: p.station,
      seq: p.seq,
      digest: digest(p.bytes),
      imageDataUrl: toDataUrl(p.bytes),
      maybeThumbDataUrl: p.thumb ? Option.some(toDataUrl(p.thumb)) : Option.none(),
      maybePrintReceipt: p.printReceipt
        ? Option.some(p.printReceipt)
        : Option.none(),
      ticket: p.ticket,
      claimUrl,
      qrDataUrl: renderQrDataUrl(`frame://${scope}/claim/${p.ticket}`),
      expires: p.expires,
      revoked: p.revoked,
      approved: p.approved,
      host: 'browser',
    }
  })
  return {
    epoch: album.epoch,
    expanded: album.expanded,
    consumerReady: album.consumer,
    photos,
    receipts: [...album.receipts],
  }
}

const BrowserActionSchema = Schema.Literals([
  'read',
  'capture',
  'retry',
  'conflict',
  'process',
  'approve',
  'withdraw',
  'revoke',
  'expire',
  'reset',
  'expand',
  'pause',
  'resume',
])

// MOUNTS

export const AttachWebcamPreview = Mount.define('AttachWebcamPreview', {
  messages: [Message.CompletedAttachWebcamPreview],
  execute: ({ element }) =>
    Effect.gen(function* () {
      yield* Effect.acquireRelease(
        Effect.sync(() => attachWebcamToVideo(element)),
        () => Effect.sync(() => detachWebcamFromVideo(element)),
      )
      return Message.CompletedAttachWebcamPreview()
    }),
})

// COMMANDS

export const CaptureDraftPhoto = Command.define('CaptureDraftPhoto', {
  args: {
    station: StationLiteral,
    seq: Schema.Number,
    useWebcam: Schema.Boolean,
  },
  messages: [Message.CompletedCaptureDraft, Message.FailedCaptureDraft],
  execute: ({ station, seq, useWebcam }) =>
    Effect.tryPromise({
      try: async () => {
        if (useWebcam) {
          const b64 = await captureWebcamPngBase64()
          if (b64) {
            const binary = atob(b64)
            const bytes = new Uint8Array(binary.length)
            for (let i = 0; i < binary.length; i++) {
              bytes[i] = binary.charCodeAt(i)
            }
            const fingerprint = await sha256ShortHex(bytes)
            return Message.CompletedCaptureDraft({
              seq,
              station,
              imageDataUrl: `data:image/png;base64,${b64}`,
              digest: fingerprint,
              maybeWebcamPngBase64: Option.some(b64),
            })
          }
        }
        const hue = 38 + stations.indexOf(station) * 58
        const bytes = capture(hue, seq)
        const fingerprint = await sha256ShortHex(bytes)
        return Message.CompletedCaptureDraft({
          seq,
          station,
          imageDataUrl: toDataUrl(bytes),
          digest: fingerprint,
          maybeWebcamPngBase64: Option.none(),
        })
      },
      catch: error =>
        Message.FailedCaptureDraft({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const AccessBrowserAlbum = Command.define('AccessBrowserAlbum', {
  args: {
    scope: Schema.String,
    persistent: Schema.Boolean,
    action: BrowserActionSchema,
    role: RoleLiteral,
    station: StationLiteral,
    epoch: Schema.String,
    photoId: Schema.String,
    seq: Schema.Number,
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ scope, persistent, action, role, station, epoch, photoId, seq }) =>
    Effect.tryPromise({
      try: async () => {
        const input: Input | undefined =
          action === 'read'
            ? undefined
            : {
                action: action as Action,
                role,
                station,
                epoch,
                ...(photoId ? { id: photoId } : {}),
                ...(seq > 0 ? { seq } : {}),
              }
        const album = await access(scope, persistent, input)
        const snapshot = albumToSnapshot(album, scope)
        return Message.SucceededLoadAlbum({
          album: snapshot,
          statusMessage:
            action === 'read'
              ? `Browser album ready (${persistent ? 'IndexedDB' : 'Memory'})`
              : snapshot.receipts[0] || 'Browser session reset',
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const RedeemBrowserTicket = Command.define('RedeemBrowserTicket', {
  args: {
    scope: Schema.String,
    persistent: Schema.Boolean,
    ticket: Schema.String,
  },
  messages: [Message.SucceededRetrieveClaim, Message.FailedRetrieveClaim],
  execute: ({ scope, persistent, ticket }) =>
    Effect.tryPromise({
      try: async () => {
        const trimmed = ticket.trim()
        const photo = await claim(scope, persistent, trimmed)
        return Message.SucceededRetrieveClaim({
          result: {
            imageDataUrl: toDataUrl(photo.bytes),
            digest: digest(photo.bytes),
            source: 'browser',
          },
        })
      },
      catch: error =>
        Message.FailedRetrieveClaim({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const RedeemCompanionTicket = Command.define('RedeemCompanionTicket', {
  args: {
    event: Schema.Literals(['birthday', 'festival']),
    ticket: Schema.String,
  },
  messages: [Message.SucceededRetrieveClaim, Message.FailedRetrieveClaim],
  execute: ({ event, ticket }) =>
    Effect.tryPromise({
      try: async () => {
        const trimmed = ticket.trim()
        const token = trimmed.includes('/original/')
          ? trimmed.split('/original/').pop() || trimmed
          : trimmed
        const res = await fetch(`/${event}/original/${encodeURIComponent(token)}`)
        if (!res.ok) {
          throw new Error(`Claim unavailable (HTTP ${res.status})`)
        }
        const bytes = new Uint8Array(await res.arrayBuffer())
        const sha = await sha256ShortHex(bytes)
        let bin = ''
        for (const b of bytes) {
          bin += String.fromCharCode(b)
        }
        return Message.SucceededRetrieveClaim({
          result: {
            imageDataUrl: `data:image/png;base64,${btoa(bin)}`,
            digest: sha,
            source: 'companion',
          },
        })
      },
      catch: error =>
        Message.FailedRetrieveClaim({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const EnableWebcam = Command.define('EnableWebcam', {
  messages: [Message.CompletedEnableCamera, Message.FailedEnableCamera],
  execute: Effect.tryPromise({
    try: async () => {
      const label = await startWebcam()
      return Message.CompletedEnableCamera({ label })
    },
    catch: error =>
      Message.FailedEnableCamera({ reason: toErrorMessage(error) }),
  }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const DisableWebcam = Command.define('DisableWebcam', {
  messages: [Message.CompletedDisableCamera],
  execute: Effect.sync(() => {
    stopWebcam()
    return Message.CompletedDisableCamera()
  }),
})

export const ConnectLocalCompanion = Command.define('ConnectLocalCompanion', {
  args: { event: Schema.Literals(['birthday', 'festival']) },
  messages: [Message.SucceededConnectCompanion, Message.FailedConnectCompanion],
  execute: ({ event }) =>
    Effect.tryPromise({
      try: async () => {
        const connected = await connectCompanion(event)
        return Message.SucceededConnectCompanion({
          origin: connected.origin,
          album: connected.album,
          plan: connected.plan,
          virtualIppActive: connected.virtualIppActive,
          virtualIppPort: connected.virtualIppPort,
          comparisonRows: [...connected.comparisonRows],
        })
      },
      catch: error =>
        Message.FailedConnectCompanion({
          reason: `Local companion unreachable (${toErrorMessage(error)}). Static browser mode stays offline.`,
        }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const RefreshCompanionAlbum = Command.define('RefreshCompanionAlbum', {
  args: { event: Schema.Literals(['birthday', 'festival']) },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ event }) =>
    Effect.tryPromise({
      try: async () => {
        const album = await fetchCompanionState(event)
        return Message.SucceededLoadAlbum({
          album,
          statusMessage: `Local companion synced (${album.photos.length} photos in SQLite)`,
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const CaptureCompanionPhoto = Command.define('CaptureCompanionPhoto', {
  args: {
    event: Schema.Literals(['birthday', 'festival']),
    station: StationLiteral,
    photoId: Schema.String,
    conflict: Schema.Boolean,
    useWebcam: Schema.Boolean,
    maybePngBase64: Schema.Option(Schema.String),
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ event, station, photoId, conflict, useWebcam, maybePngBase64 }) =>
    Effect.tryPromise({
      try: async () => {
        const pngBase64 = Option.isSome(maybePngBase64)
          ? maybePngBase64.value
          : useWebcam
            ? await captureWebcamPngBase64()
            : undefined
        const album = await captureCompanion({
          event,
          station,
          ...(photoId ? { photoId } : {}),
          ...(pngBase64 ? { pngBase64 } : {}),
          conflict,
        })
        return Message.SucceededLoadAlbum({
          album,
          statusMessage: album.receipts[0] || 'Captured to companion SQLite',
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const PrintCompanionPhoto = Command.define('PrintCompanionPhoto', {
  args: {
    event: Schema.Literals(['birthday', 'festival']),
    station: StationLiteral,
    photoId: Schema.String,
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ event, station, photoId }) =>
    Effect.tryPromise({
      try: async () => {
        const album = await printCompanion({ event, station, photoId })
        return Message.SucceededLoadAlbum({
          album,
          statusMessage: album.receipts[0] || 'Submitted to companion spool',
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const ModerateCompanionPhoto = Command.define('ModerateCompanionPhoto', {
  args: {
    event: Schema.Literals(['birthday', 'festival']),
    station: StationLiteral,
    photoId: Schema.String,
    approved: Schema.Boolean,
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ event, station, photoId, approved }) =>
    Effect.tryPromise({
      try: async () => {
        const album = await moderateCompanion({
          event,
          station,
          photoId,
          approved,
        })
        return Message.SucceededLoadAlbum({
          album,
          statusMessage:
            album.receipts[0] || (approved ? 'Approved for stage' : 'Withdrawn'),
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const RevokeCompanionClaim = Command.define('RevokeCompanionClaim', {
  args: {
    event: Schema.Literals(['birthday', 'festival']),
    token: Schema.String,
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ event, token }) =>
    Effect.tryPromise({
      try: async () => {
        const album = await revokeCompanionClaim({ event, token })
        return Message.SucceededLoadAlbum({
          album,
          statusMessage: album.receipts[0] || 'Claim revoked in SQLite',
        })
      },
      catch: error => Message.FailedLoadAlbum({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const PreviewCompanionAlchemyPlan = Command.define(
  'PreviewCompanionAlchemyPlan',
  {
    args: { config: ComposerConfig },
    messages: [Message.SucceededPreviewPlan, Message.FailedPreviewPlan],
    execute: ({ config }) =>
      Effect.tryPromise({
        try: async () => {
          const plan = await previewCompanionPlan(config)
          return Message.SucceededPreviewPlan({
            plan,
            statusMessage: `Native Alchemy Plan.make computed (${plan.resources.length} resources, hasChanges=${plan.hasChanges})`,
          })
        },
        catch: error =>
          Message.FailedPreviewPlan({ error: toErrorMessage(error) }),
      }).pipe(Effect.catch(msg => Effect.succeed(msg))),
  },
)

export const ApplyCompanionAlchemyPlan = Command.define(
  'ApplyCompanionAlchemyPlan',
  {
    args: { config: ComposerConfig },
    messages: [Message.SucceededApplyPlan, Message.FailedApplyPlan],
    execute: ({ config }) =>
      Effect.tryPromise({
        try: async () => {
          const applied = await applyCompanionPlan(config)
          const ops = applied.operations.join(', ') || 'noop'
          return Message.SucceededApplyPlan({
            plan: applied.plan,
            appliedSignature: configSignature(config),
            statusMessage: `Native Alchemy Apply.apply complete (ops: ${ops})`,
            virtualIppActive: applied.virtualIppActive,
            virtualIppPort: applied.virtualIppPort,
          })
        },
        catch: error =>
          Message.FailedApplyPlan({ error: toErrorMessage(error) }),
      }).pipe(Effect.catch(msg => Effect.succeed(msg))),
  },
)

export const IntroduceCompanionDrift = Command.define(
  'IntroduceCompanionDrift',
  {
    messages: [Message.SucceededPreviewPlan, Message.FailedLifecycleOperation],
    execute: Effect.tryPromise({
      try: async () => {
        const plan = await introduceCompanionDrift()
        return Message.SucceededPreviewPlan({
          plan,
          statusMessage: `Test-owned drift introduced in event/profile.json (driftDetected=${plan.driftDetected})`,
        })
      },
      catch: error =>
        Message.FailedLifecycleOperation({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
  },
)

export const ReleaseCompanionStack = Command.define('ReleaseCompanionStack', {
  messages: [Message.SucceededPreviewPlan, Message.FailedLifecycleOperation],
  execute: Effect.tryPromise({
    try: async () => {
      const { plan, sentinelRetained } = await releaseCompanionStack()
      return Message.SucceededPreviewPlan({
        plan,
        statusMessage: `Native Alchemy release complete · originals retained=${sentinelRetained}`,
      })
    },
    catch: error =>
      Message.FailedLifecycleOperation({ error: toErrorMessage(error) }),
  }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})

export const RunCompanionWrongBinding = Command.define(
  'RunCompanionWrongBinding',
  {
    messages: [
      Message.SucceededWrongBindingCheck,
      Message.FailedLifecycleOperation,
    ],
    execute: Effect.tryPromise({
      try: async () => {
        const receipt = await testCompanionWrongBinding()
        return Message.SucceededWrongBindingCheck({
          receipt,
          statusMessage: `Negative control verified: ${receipt.operation} -> ${receipt.outcome} (${receipt.error})`,
        })
      },
      catch: error =>
        Message.FailedLifecycleOperation({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
  },
)

export const RunCompanionVolumeContract = Command.define(
  'RunCompanionVolumeContract',
  {
    args: {
      kind: Schema.Literals(['usb-udisks2', 'nas-smb']),
      simulateMismatch: Schema.Boolean,
    },
    messages: [
      Message.SucceededVolumeContractCheck,
      Message.FailedLifecycleOperation,
    ],
    execute: ({ kind, simulateMismatch }) =>
      Effect.tryPromise({
        try: async () => {
          const receipt = await testCompanionVolumeContract(
            kind,
            simulateMismatch,
          )
          return Message.SucceededVolumeContractCheck({
            receipt,
            statusMessage: `Preview contract (${receipt.kind}): ${receipt.outcome}`,
          })
        },
        catch: error =>
          Message.FailedLifecycleOperation({ error: toErrorMessage(error) }),
      }).pipe(Effect.catch(msg => Effect.succeed(msg))),
  },
)
