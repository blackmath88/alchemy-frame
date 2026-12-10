import { Effect, Option, Schema } from 'effect'
import { Command, Mount } from 'foldkit'

import { digest, toDataUrl } from '../core/image.ts'
import { access, claim, sha256Hex } from './client.ts'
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
import { type Photo, type Action, type Album, type Input } from './domain.ts'
import { Message } from './message.ts'
import {
  ComposerConfig,
  CapturedSourceKind,
  RoleLiteral,
  StationLiteral,
  configSignature,
  type AlbumSnapshot,
  type PhotoRecord,
} from './model.ts'
import { CaptureInput, ScenicId, captureInputLayer, mountScenicReplay, type BoothInput } from './cameraSources.ts'
import { renderQrDataUrl } from './qr.ts'
import { exportOriginal } from './storage.ts'
import {
  attachWebcamToVideo,
  detachWebcamFromVideo,
  startWebcam,
  decodeDraft,
  fixturePng,
  stopWebcam,
} from './webcam.ts'

// HELPERS

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function originalUrl(photo: Photo) {
  if (!photo.original) return toDataUrl(photo.bytes)
  let binary = ''
  for (const byte of photo.bytes) binary += String.fromCharCode(byte)
  return 'data:image/png;base64,' + btoa(binary)
}

export function albumToSnapshot(album: Album, scope: string): AlbumSnapshot {
  const photos: Array<PhotoRecord> = album.photos.map(p => {
    const params = new URLSearchParams(
      typeof location === 'undefined' ? '' : location.search,
    )
    params.delete('host')
    if (!params.has('mode'))
      params.set('mode', scope === 'leni-garden' ? 'birthday' : 'festival')
    params.set('view', 'claim')
    params.set('ticket', p.ticket)
    const claimUrl = '?' + params.toString()
    return {
      id: p.id,
      captureInput: p.captureInput,
      station: p.station,
      seq: p.seq,
      ...(p.original
        ? {
            mime: p.original.mime,
            width: p.original.width,
            height: p.original.height,
            byteLength: p.bytes.length,
          }
        : {}),
      digest: p.original?.digest ?? digest(p.bytes),
      imageDataUrl: originalUrl(p),
      maybeThumbDataUrl: p.thumb
        ? Option.some(toDataUrl(p.thumb))
        : Option.none(),
      maybePrintReceipt: p.printReceipt
        ? Option.some(p.printReceipt)
        : Option.none(),
      ticket: p.ticket,
      claimUrl,
      qrDataUrl: renderQrDataUrl(p.ticket),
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
  'prepare-review',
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

export const AttachFixturePreview = Mount.define('AttachFixturePreview', {
  args: { station: StationLiteral, seq: Schema.Number, loop: Schema.Boolean },
  messages: [Message.CompletedAttachWebcamPreview],
  execute: ({ element, station, seq, loop }) => Effect.gen(function* () {
    let phase = 0
    const draw = () => {
      element.setAttribute('src', 'data:image/png;base64,' + fixturePng(station, seq + phase))
      phase = (phase + 1) % 8
    }
    draw()
    if (loop) {
      yield* Effect.acquireRelease(
        Effect.sync(() => window.setInterval(draw, 500)),
        timer => Effect.sync(() => window.clearInterval(timer)),
      )
    }
    return Message.CompletedAttachWebcamPreview()
  }),
})

export const AttachScenicPreview = Mount.define('AttachScenicPreview', {
  args: { source: ScenicId },
  messages: [Message.CompletedAttachWebcamPreview],
  execute: ({ element, source }) => Effect.acquireRelease(
    Effect.sync(() => mountScenicReplay(element, source)),
    release => Effect.sync(release),
  ).pipe(Effect.as(Message.CompletedAttachWebcamPreview())),
})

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

export const ToggleBoothFullscreen = Command.define('ToggleBoothFullscreen', {
  messages: [Message.CompletedDisplayAction, Message.FailedDisplayAction],
  execute: Effect.tryPromise({
    try: async () => {
      const display = document.getElementById('booth-display')
      if (!display) throw Error('Booth display unavailable')
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (display.classList.contains('expanded-display')) display.classList.remove('expanded-display')
      else {
        try {
          if (!document.fullscreenEnabled) throw Error('Embedded display')
          await display.requestFullscreen()
        } catch {
          display.classList.add('expanded-display')
        }
      }
      return Message.CompletedDisplayAction()
    },
    catch: error => Message.FailedDisplayAction({reason: String(error)}),
  }).pipe(Effect.catch(message => Effect.succeed(message))),
})

export const OpenPrintDialog = Command.define('OpenPrintDialog', {
  messages: [Message.CompletedDisplayAction, Message.FailedDisplayAction],
  execute: Effect.tryPromise({
    try: async () => {
      const photo = document.querySelector<HTMLImageElement>('#booth-display .review-photo')
      if (!photo?.complete || !photo.naturalWidth) throw Error('Wait for the original to load before printing.')
      const sheet = new Image()
      sheet.id = 'frame-print-sheet'
      sheet.alt = photo.alt
      sheet.src = photo.src
      await sheet.decode()
      document.getElementById(sheet.id)?.remove()
      document.body.appendChild(sheet)
      const cleanup = () => sheet.remove()
      window.addEventListener('afterprint', cleanup, {once: true})
      try {
        window.print()
      } catch (error) {
        window.removeEventListener('afterprint', cleanup)
        cleanup()
        throw error
      }
      return Message.CompletedDisplayAction()
    },
    catch: error => Message.FailedDisplayAction({reason: String(error)}),
  }).pipe(Effect.catch(message => Effect.succeed(message))),
})

// COMMANDS

export const CaptureDraftPhoto = Command.define('CaptureDraftPhoto', {
  args: {
    station: StationLiteral,
    seq: Schema.Number,
    useWebcam: Schema.Boolean,
    scenic: Schema.optional(ScenicId),
  },
  messages: [Message.CompletedCaptureDraft, Message.FailedCaptureDraft],
  execute: ({ station, seq, useWebcam, scenic }) => {
    const input: BoothInput = useWebcam ? {kind:'local-webcam'}
      : scenic ? {kind:'local-replay', source:scenic} : {kind:'generated'}
    return Effect.gen(function* () {
      const camera = yield* CaptureInput
      const png = yield* camera.framePng
      const bytes = Uint8Array.from(atob(png), c => c.charCodeAt(0))
      const digest = yield* Effect.tryPromise({
        try: () => sha256Hex(bytes),
        catch: error => ({reason: toErrorMessage(error)}),
      })
      return Message.CompletedCaptureDraft({
        seq, station, digest,
        captureInput: input.kind === 'local-webcam' ? 'webcam' : input.kind,
        imageDataUrl: 'data:image/png;base64,' + png,
        maybeWebcamPngBase64: Option.some(png),
      })
    }).pipe(
      Effect.provide(captureInputLayer(input)),
      Effect.catch(error => Effect.succeed(Message.FailedCaptureDraft({error: error.reason}))),
    )
  },
})

export const AccessBrowserAlbum = Command.define('AccessBrowserAlbum', {
  args: {
    attempt: Schema.optional(Schema.Number),
    captureInput: Schema.optional(CapturedSourceKind),
    scope: Schema.String,
    persistent: Schema.Boolean,
    action: BrowserActionSchema,
    pngBase64: Schema.optional(Schema.String),
    role: RoleLiteral,
    station: StationLiteral,
    epoch: Schema.String,
    photoId: Schema.String,
    seq: Schema.Number,
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({
    attempt,
    captureInput,
    scope,
    persistent,
    action,
    role,
    station,
    epoch,
    photoId,
    seq,
    pngBase64,
  }) =>
    Effect.tryPromise({
      try: async () => {
        if (attempt !== undefined && !pngBase64)
          throw Error('Draft original unavailable')
        const input: Input | undefined =
          action === 'read'
            ? undefined
            : {
                action: action as Action,
                captureInput,
                ...(pngBase64
                  ? { original: await decodeDraft(pngBase64) }
                  : {}),
                role,
                station,
                epoch,
                ...(photoId ? { id: photoId } : {}),
                ...(seq > 0 ? { seq } : {}),
              }
        const album = await access(scope, persistent, input)
        if (input && persistent && typeof BroadcastChannel !== 'undefined') {
          const updates = new BroadcastChannel('frame/' + scope)
          updates.postMessage('album-changed')
          updates.close()
        }
        const snapshot = albumToSnapshot(album, scope)
        return Message.SucceededLoadAlbum({
          attempt,
          album: snapshot,
          statusMessage:
            action === 'read'
              ? `Browser album ready (${persistent ? 'IndexedDB' : 'Memory'})`
              : snapshot.receipts[0] || 'Browser session reset',
        })
      },
      catch: error =>
        Message.FailedLoadAlbum({ attempt, error: toErrorMessage(error) }),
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
            imageDataUrl: originalUrl(photo),
            digest: photo.original?.digest ?? digest(photo.bytes),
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
        const sha = await sha256Hex(bytes)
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
          principal: connected.principal,
          composer: connected.composer,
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
    attempt: Schema.optional(Schema.Number),
    captureInput: Schema.optional(CapturedSourceKind),
    event: Schema.Literals(['birthday', 'festival']),
    station: StationLiteral,
    photoId: Schema.String,
    conflict: Schema.Boolean,
    maybePngBase64: Schema.Option(Schema.String),
  },
  messages: [Message.SucceededLoadAlbum, Message.FailedLoadAlbum],
  execute: ({ attempt, captureInput, event, station, photoId, conflict, maybePngBase64 }) =>
    Effect.tryPromise({
      try: async () => {
        const pngBase64 = Option.getOrUndefined(maybePngBase64)
        if (attempt !== undefined && !pngBase64)
          throw Error('Draft original unavailable')
        const album = await captureCompanion({
          event,
          station,
          ...(photoId ? { photoId } : {}),
          ...(pngBase64 ? { pngBase64, captureInput } : {}),
          conflict,
        })
        return Message.SucceededLoadAlbum({
          attempt,
          album,
          statusMessage: album.receipts[0] || 'Captured to companion SQLite',
        })
      },
      catch: error =>
        Message.FailedLoadAlbum({ attempt, error: toErrorMessage(error) }),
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

export const ExportPhoto = Command.define('ExportPhoto', {
  args: { photoId: Schema.String, imageDataUrl: Schema.String },
  messages: [Message.CompletedExportPhoto, Message.FailedExportPhoto],
  execute: ({ photoId, imageDataUrl }) =>
    Effect.tryPromise({
      try: async () => {
        const filename = await exportOriginal(photoId, imageDataUrl)
        return Message.CompletedExportPhoto({ filename })
      },
      catch: error =>
        Message.FailedExportPhoto({ error: toErrorMessage(error) }),
    }).pipe(Effect.catch(msg => Effect.succeed(msg))),
})
