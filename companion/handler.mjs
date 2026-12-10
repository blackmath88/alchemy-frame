import { Data, Effect, Schema, Semaphore } from 'effect'
import * as HttpServerRequest from 'effect/http/HttpServerRequest'
import * as HttpServerResponse from 'effect/http/HttpServerResponse'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import QRCode from 'qrcode-terminal/vendor/QRCode/index.js'

import {
  applyStack,
  ensureRetentionSentinel,
  introduceTestDrift,
  planStack,
  runWrongBindingCheck,
  verifyRetentionSentinel,
} from './alchemy-ops.mjs'
import { benchmarkModule } from './benchmark.mjs'
import { originalMetadata } from './catalog.mjs'
import { runFiveAxisComparison } from './comparison.mjs'
import { ippGetPrinterAttributes, ippPrintJob, ippValidateJob } from './ipp.mjs'
import { nasFixture, usbFixture } from './mount-contract.mjs'
import { birthdayRoutes, boundedBytes } from './parties.mjs'
import { isCapturePng, syntheticPng } from './png.mjs'
import { normalizeStackConfig } from './workspace.mjs'

const STATIONS = ['A', 'B', 'C', 'D', 'E']

const EventSchema = Schema.Literals(['birthday', 'festival'])
const StationSchema = Schema.Literals(['A', 'B', 'C', 'D', 'E'])
const PrintCapSchema = Schema.Literals(['none', 'file-spool', 'virtual-ipp'])

const CaptureBodySchema = Schema.Struct({
  event: EventSchema,
  station: StationSchema,
  photoId: Schema.optional(Schema.String),
  seq: Schema.optional(Schema.Int),
  pngBase64: Schema.optional(Schema.String),
  captureInput: Schema.optional(Schema.Literals(['local-replay','webcam','generated'])),
  conflict: Schema.optional(Schema.Boolean),
})

const PrintBodySchema = Schema.Struct({
  event: EventSchema,
  station: StationSchema,
  photoId: Schema.String,
  simulateWrongBinding: Schema.optional(Schema.Boolean),
})

const ModerateBodySchema = Schema.Struct({
  event: EventSchema,
  station: StationSchema,
  photoId: Schema.String,
  approved: Schema.Boolean,
})

const ClaimCreateBodySchema = Schema.Struct({
  event: EventSchema,
  station: StationSchema,
  photoId: Schema.String,
})

const ClaimRevokeBodySchema = Schema.Struct({
  event: EventSchema,
  token: Schema.String,
})

const ComposerConfigSchema = Schema.Struct({
  profile: EventSchema,
  printCapability: PrintCapSchema,
  qrClaim: Schema.optional(Schema.Boolean),
  stationCount: Schema.optional(Schema.Int),
  storageBackend: Schema.optional(Schema.String),
})

const VolumeContractBodySchema = Schema.Struct({
  kind: Schema.Literals(['usb-udisks2', 'nas-smb']),
  simulateMismatch: Schema.optional(Schema.Boolean),
})

export function qrSvg(url) {
  const matrix = new QRCode(-1, 1)
  matrix.addData(url)
  matrix.make()
  const size = matrix.getModuleCount() + 8
  const modules = matrix.modules
    .flatMap((row, y) =>
      row.map((dark, x) =>
        dark ? 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z' : '',
      ),
    )
    .join('')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
    size +
    ' ' +
    size +
    '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="' +
    modules +
    '"/></svg>'
  )
}

export function qrDataUrl(url) {
  return 'data:image/svg+xml;base64,' + Buffer.from(qrSvg(url)).toString('base64')
}

class RequestBodyError extends Data.TaggedError('RequestBodyError') {}

const decodeJsonBody = Effect.fnUntraced(function* (req, schema, limit = 4096) {
  const bytes = yield* boundedBytes(req, limit).pipe(
    Effect.mapError(error => new RequestBodyError({ status: error.status ?? 400 })),
  )
  return yield* Effect.try({
    try: () => Schema.decodeUnknownSync(schema)(JSON.parse(bytes.toString() || '{}')),
    catch: () => new RequestBodyError({ status: 400 }),
  })
})

export function application(catalog, origin, runtime) {
  const parties = runtime && birthdayRoutes(catalog, runtime, origin, qrDataUrl)
  const recentClients = new Map()
  const lifecycle = Semaphore.makeUnsafe(1)
  const allowedOrigins = new Set([origin])
  if (runtime?.allowedOrigins) {
    for (const o of runtime.allowedOrigins) allowedOrigins.add(o)
  }
  const originHost = new URL(origin).host
  const claimEnabled = event => {
    const config = runtime?.getConfig?.()
    return config?.profile !== event || config.qrClaim
  }
  const stationEnabled = principal => {
    const config = runtime?.getConfig?.()
    return principal.role !== 'station' || config?.profile !== principal.event ||
      STATIONS.indexOf(principal.station) < config.stationCount
  }
  const allowedHosts = new Set([originHost])
  for (const o of allowedOrigins) {
    try {
      allowedHosts.add(new URL(o).host)
    } catch {
      // ignore invalid origin string
    }
  }

  return Effect.gen(function* () {
    const req = yield* HttpServerRequest.HttpServerRequest
    const url = new URL(req.url, origin)
    const parts = url.pathname.split('/').slice(1)
    const [event, action, id, station] = parts
    const secret = /^Bearer ([A-Za-z0-9_-]+)$/.exec(
      req.headers.authorization ?? '',
    )?.[1]
    const headers = {
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'x-content-type-options': 'nosniff',
      'content-security-policy':
        "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'",
    }
    if (
      url.origin !== origin ||
      (req.headers.host && !allowedHosts.has(req.headers.host)) ||
      (req.headers.origin && !allowedOrigins.has(req.headers.origin))
    )
      return HttpServerResponse.empty({ status: 403 })
    const json = (value, status = 200) =>
      HttpServerResponse.text(JSON.stringify(value), {
        status,
        contentType: 'application/json',
        headers,
      })

    try {
      // Only the curated capture fixtures are served. Native video elements can
      // seek and replay via byte ranges without loading an inactive clip.
      if (runtime?.browserDist && ['GET', 'HEAD'].includes(req.method) &&
          /^\/scenery\/(garden|gate|lakeshore|market|meadow|lounge)\.(jpg|mp4)$/.test(url.pathname)) {
        const file = join(runtime.browserDist, url.pathname.slice(1))
        if (!existsSync(file)) return HttpServerResponse.empty({status: 404})
        const size = statSync(file).size
        const options = { ...headers, 'accept-ranges': 'bytes', 'content-type': file.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg' }
        const range = req.headers.range
        let start = 0, end = size - 1
        if (range) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(range)
          if (match && (match[1] || match[2])) {
            start = match[1] ? Number(match[1]) : Math.max(size - Number(match[2]), 0)
            end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1
          } else start = size
          if (start > end || start >= size) return HttpServerResponse.empty({status: 416, headers: {...options, 'content-range': 'bytes */' + size}})
          options['content-range'] = 'bytes ' + start + '-' + end + '/' + size
        }
        const length = end - start + 1
        const response = {status: range ? 206 : 200, headers: {...options, 'content-length': String(length)}}
        if (req.method === 'HEAD') return HttpServerResponse.empty(response)
        return yield* HttpServerResponse.file(file, {...response, offset: start, bytesToRead: length})
      }

      // --- Unified Foldkit UI same-origin serving when browser/dist exists ---
      if (runtime?.browserDist && req.method === 'GET') {
        const dist = runtime.browserDist
        if (url.pathname === '/' || url.pathname === '/index.html') {
          const appJsPath = join(dist, 'app.js')
          if (existsSync(appJsPath)) {
            const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="frame-runtime" content="local-companion"><title>FRAME · Local Companion</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./style.css"></head><body><div id="root">Opening FRAME…</div><script defer src="./app.js"></script></body></html>`
            return HttpServerResponse.text(html, {
              contentType: 'text/html',
              headers,
            })
          }
        }
        const staticMap = {
          '/app.js': 'text/javascript',
          '/source/cameraSources.txt': 'text/plain',
          '/docs/CAMERA-SOURCES.md': 'text/plain',
          '/provenance/scenic-sources.json': 'application/json',
          '/THIRD-PARTY-NOTICES.md': 'text/plain',
          '/dependency-licenses.md': 'text/plain',
          '/style.css': 'text/css',
          '/garden.svg': 'image/svg+xml',
          '/grounds.svg': 'image/svg+xml',
        }
        if (/^\/worlds\/(birthday|festival|campaign|sports|retail)\.svg$/.test(url.pathname)) staticMap[url.pathname] = 'image/svg+xml'
        if (/^\/evidence\/(v[12]|recorded)\/[a-z0-9.-]+\.json$/.test(url.pathname)) staticMap[url.pathname] = 'application/json'
        if (staticMap[url.pathname]) {
          const filePath = join(dist, url.pathname.slice(1))
          if (existsSync(filePath)) {
            return HttpServerResponse.text(readFileSync(filePath, 'utf8'), {
              contentType: staticMap[url.pathname],
              headers,
            })
          }
        }
      }

      if (url.pathname.startsWith('/api/frame/account-study/')) {
        if (!runtime?.accountStudy) return json({ code: 'StudyDisabled' }, 404)
        const principal = catalog.scopes.get(secret)
        const body = ['GET', 'HEAD'].includes(req.method) ? undefined :
          yield* boundedBytes(req, 16_384).pipe(Effect.catch(() => Effect.succeed(null)))
        if (body === null) return json({ code: 'TooLarge' }, 413)
        const web = new Request(url, { method: req.method, headers: req.headers, body })
        const response = yield* Effect.promise(() => runtime.accountStudy(web,
          principal?.event === 'birthday' && principal.role === 'operator'))
        response.headers.set('cache-control', 'no-store')
        return HttpServerResponse.fromWeb(response)
      }
      if (parties && parts[0] === 'api' && parts[1] === 'frame' && parts[2] === 'parties')
        return yield* parties({ req, parts, secret, headers, json })

      // --- V2 Local Operator API (/api/frame/*) ---
      if (parts[0] === 'api' && parts[1] === 'frame' && runtime) {
        const sub = parts[2] || ''
        const sub2 = parts[3] || ''

        const principal = catalog.scopes.get(secret)
        if (!principal || !stationEnabled(principal))
          return json({ error: 'Scoped client grant required' }, 403)
        const requireScope = (event, roles, station) => {
          if (
            catalog.scopes.get(secret) !== principal ||
            principal.event !== event ||
            !roles.includes(principal.role) ||
            (station &&
              principal.role === 'station' &&
              principal.station !== station)
          )
            throw Error('denied')
        }
        if (req.method === 'POST' && sub === 'presence') {
          const client = req.headers['x-frame-display']
          if (typeof client !== 'string' || !/^[a-f0-9-]{36}$/i.test(client)) return json({error: 'Invalid display id'}, 400)
          const now = Date.now()
          for (const [key, item] of recentClients) {
            if (now - item.seen > 20000) recentClients.delete(key)
          }
          const key = [principal.event, principal.role, principal.station ?? '', client].join('/')
          if (!recentClients.has(key) && recentClients.size >= 512) return json({error:'Display capacity reached'}, 429)
          recentClients.set(key, { ...principal, seen: now })
          if (principal.role !== 'operator') return json({stations: [], displays: 0})
          const clients = [...recentClients.values()].filter(item => item.event === principal.event)
          return json({latestReceipt: runtime.getReceipts(principal)[0], stations: clients.filter(item => item.role === 'station').map(item => item.station),
            displays: clients.filter(item => item.role === 'display').length})
        }
        const activeConfig = runtime.getConfig()
        const activeEvent = activeConfig.profile
        const observedConfig = {
          ...activeConfig,
          printCapability: runtime.getVirtualIppHandle() ? 'virtual-ipp' : catalog.spool ? 'file-spool' : 'none',
        }
        const isActiveOperator =
          principal.event === activeEvent && principal.role === 'operator'
        if (
          [
            'alchemy',
            'ipp-attributes',
            'volume-contract',
            'comparison',
          ].includes(sub)
        ) {
          requireScope(activeEvent, ['operator'])
        }
        if (req.method === 'POST' && sub === 'rotate-grant') {
          requireScope(principal.event, ['operator'])
          const body = yield* decodeJsonBody(
            req,
            Schema.Struct({
              event: EventSchema,
              role: Schema.Literals(['station', 'display', 'operator']),
              station: Schema.optional(StationSchema),
            }),
          )
          requireScope(body.event, ['operator'])
          if ((body.role === 'station') !== Boolean(body.station))
            return json({ error: 'Invalid grant scope' }, 400)
          return json({
            grant: runtime.rotateGrant(body.event, body.role, body.station),
          })
        }

        if (req.method === 'GET' && sub === 'status') {
          if (!isActiveOperator)
            return json({
              ok: true,
              mode: 'local-companion',
              origin,
              principal,
              config: principal.event === activeEvent ? observedConfig : {
                profile: principal.event, printCapability: 'none', qrClaim: true,
                stationCount: principal.event === 'birthday' ? 1 : 5,
              },
              ...(principal.event === activeEvent
                ? { lastPlan: runtime.getLastPlan() }
                : {}),
            })
          const retention = yield* verifyRetentionSentinel(runtime.root)
          return json({
            ok: true,
            mode: 'local-companion',
            principal,
            origin,
            browserPort: runtime.browserPort,
            companionPort: runtime.port,
            config: observedConfig,
            lastPlan: runtime.getLastPlan(),
            lastOutputs: runtime.getLastOutputs(),
            virtualIpp: { ...runtime.getVirtualIppSummary(), jobs: [] },
            retention,
            stations: STATIONS,
            receipts: runtime.getReceipts(principal),
            links: runtime.getPublicLinkHints(),
          })
        }

        if (req.method === 'GET' && sub === 'state') {
          const ev = url.searchParams.get('event')
          requireScope(ev, ['station', 'display', 'operator'])
          const photos = catalog
            .listPhotos(ev, principal.station, principal.role === 'display')
            .map(row => ({
              ...row,
              ...originalMetadata(
                catalog.readOriginalBytes(ev, row.station, row.id).bytes,
              ),
              previewUrl: `/api/frame/photo/${ev}/${row.station}/${encodeURIComponent(row.id)}`,
              lastClaim:
                principal.role === 'display' || !claimEnabled(ev)
                  ? null
                  : runtime.getLatestClaim(ev, row.station, row.id),
              printReceipt:
                principal.role === 'display'
                  ? null
                  : runtime.getPrintReceipt(ev, row.station, row.id),
            }))
          return json({
            event: ev,
            photos,
            receipts: runtime.getReceipts(principal),
          })
        }

        if (req.method === 'GET' && sub === 'photo' && parts.length === 6) {
          const [, , , ev, st, photoId] = parts
          if (!['birthday', 'festival'].includes(ev) || !STATIONS.includes(st)) {
            return HttpServerResponse.empty({ status: 404, headers })
          }
          requireScope(ev, ['operator', 'station', 'display'], st)
          const bytes =
            principal.role === 'display'
              ? catalog.stagePhoto(secret, ev, st, photoId)
              : catalog.readOriginalBytes(ev, st, photoId).bytes
          return HttpServerResponse.uint8Array(bytes, {
            contentType: originalMetadata(bytes).mime,
            headers,
          })
        }

        if (req.method === 'POST' && sub === 'capture') {
          requireScope(principal.event, ['station'])
          const body = yield* decodeJsonBody(req, CaptureBodySchema, 10_672_000)
          requireScope(body.event, ['station'], body.station)
          const grantKey = secret
          const seq = body.seq ?? runtime.nextSeq(body.event, body.station)
          const photoId =
            body.photoId || `${body.event}_${body.station}_${String(seq).padStart(4, '0')}`
          const hue =
            38 + STATIONS.indexOf(body.station) * 58 + (body.conflict ? 30 : 0)
          const bytes =
            body.pngBase64 !== undefined
              ? Buffer.from(body.pngBase64, 'base64')
              : body.photoId && !body.conflict
                ? catalog.readOriginalBytes(body.event, body.station, photoId)
                    .bytes
                : syntheticPng(hue, seq)
          if (body.pngBase64 !== undefined && !isCapturePng(bytes)) throw Error('invalid upload')
          const metadata = originalMetadata(bytes)
          const digest = catalog.save(grantKey, body.event, photoId, bytes, body.pngBase64 ? body.captureInput : undefined)
          let claim = null
          if (claimEnabled(body.event)) {
            const token = runtime.getLatestClaim(body.event, body.station, photoId)?.token ??
              catalog.claim(grantKey, body.event, photoId)
            const link = new URL(`/${body.event}/original/${token}`, origin).href
            claim = { token, link, qr: qrDataUrl(link) }
            runtime.recordClaim(body.event, body.station, photoId, claim)
          }
          runtime.addReceipt(
            `companion.capture · ${body.event}/${body.station}/${photoId} · sha256:${digest.slice(0, 12)}`,
            body.event,
            body.station,
          )
          return json({
            event: body.event,
            station: body.station,
            photoId,
            seq,
            digest,
            ...metadata,
            claim,
            previewUrl: `/api/frame/photo/${body.event}/${body.station}/${encodeURIComponent(photoId)}`,
          })
        }

        if (req.method === 'POST' && sub === 'print') {
          const body = yield* decodeJsonBody(req, PrintBodySchema)
          requireScope(activeEvent, ['station', 'operator'], body.station)
          requireScope(body.event, ['station', 'operator'], body.station)
          const grantKey =
            principal.role === 'operator'
              ? runtime.getScopeKey(body.event, 'station', body.station)
              : secret
          if (body.simulateWrongBinding) {
            requireScope(activeEvent, ['operator'])
            const check = yield* runWrongBindingCheck(
              catalog.originalsRoot,
            )
            runtime.addReceipt(
              `companion.print · wrong-binding negative control · ${check.outcome} (${check.error})`,
              body.event,
              body.station,
            )
            return json(check, 503)
          }
          const cfg = runtime.getConfig()
          if (STATIONS.indexOf(body.station) >= cfg.stationCount) throw Error('denied')
          if (cfg.printCapability === 'virtual-ipp') {
            const ipp = runtime.getVirtualIppHandle()
            if (!ipp) {
              runtime.addReceipt(
                `companion.print · virtual-ipp unbound · wrong-binding`,
                body.event,
                body.station,
              )
              return json(
                {
                  error: 'wrong-binding',
                  detail: 'Virtual IPP server is not bound in current runtime',
                },
                503,
              )
            }
            const { bytes } = catalog.readOriginalBytes(
              body.event,
              body.station,
              body.photoId,
            )
            yield* ippValidateJob(ipp.httpUrl, ipp.ippUri, {
              jobName: `${body.event}-${body.station}-${body.photoId}`,
              documentFormat: 'image/png',
            })
            const result = yield* ippPrintJob(ipp.httpUrl, ipp.ippUri, {
              jobName: `${body.event}-${body.station}-${body.photoId}`,
              documentFormat: 'image/png',
              document: bytes,
            })
            runtime.recordPrintReceipt(body.event, body.station, body.photoId, result)
            runtime.addReceipt(
              `companion.print · virtual-ipp job #${result.jobId} · ${body.photoId} · sha256:${result.digest.slice(0, 12)}`,
              body.event,
              body.station,
            )
            return json(result)
          }
          const result = catalog.print(grantKey, body.event, body.photoId)
          runtime.recordPrintReceipt(body.event, body.station, body.photoId, result)
          runtime.addReceipt(
            `companion.print · file-spool · ${body.photoId} · job:${result.job.slice(0, 12)}`,
            body.event,
            body.station,
          )
          return json(result)
        }

        if (req.method === 'POST' && sub === 'moderate') {
          requireScope(principal.event, ['operator'])
          const body = yield* decodeJsonBody(req, ModerateBodySchema)
          requireScope(body.event, ['operator'])
          const opKey = secret
          catalog.moderate(
            opKey,
            body.event,
            body.station,
            body.photoId,
            body.approved,
          )
          runtime.addReceipt(
            `companion.moderate · ${body.approved ? 'approved' : 'withdrawn'} · ${body.event}/${body.station}/${body.photoId}`,
            body.event,
            body.station,
          )
          return json({ approved: body.approved })
        }

        if (req.method === 'POST' && sub === 'claim') {
          const body = yield* decodeJsonBody(req, ClaimCreateBodySchema)
          requireScope(body.event, ['station'], body.station)
          if (!claimEnabled(body.event)) throw Error('denied')
          const grantKey = secret
          const claimToken = catalog.claim(grantKey, body.event, body.photoId)
          const link = new URL(`/${body.event}/original/${claimToken}`, origin).href
          const claimObj = { token: claimToken, link, qr: qrDataUrl(link) }
          runtime.recordClaim(body.event, body.station, body.photoId, claimObj)
          runtime.addReceipt(
            `companion.claim · minted scoped link · ${body.event}/${body.station}/${body.photoId}`,
            body.event,
            body.station,
          )
          return json(claimObj)
        }

        if (req.method === 'DELETE' && sub === 'claim') {
          const body = yield* decodeJsonBody(req, ClaimRevokeBodySchema)
          requireScope(body.event, ['operator'])
          const opKey = secret
          catalog.revoke(opKey, body.event, body.token)
          runtime.addReceipt(
            `companion.claim · revoked token · ${body.event}`,
            body.event,
          )
          return json({ revoked: true })
        }

        if (req.method === 'POST' && sub === 'alchemy' && sub2 === 'plan') {
          const body = yield* decodeJsonBody(req, ComposerConfigSchema)
          requireScope(body.profile, ['operator'])
          const cfg = normalizeStackConfig(body)
          const plan = yield* lifecycle.withPermit(planStack(runtime.root, cfg, {
            stage: runtime.stage,
          }))
          runtime.setLastPlan(plan)
          runtime.addReceipt(
            `alchemy.plan · ${cfg.profile}/${cfg.printCapability} · ${plan.resources.map(r => `${r.id}:${r.action}`).join(', ')}`,
          )
          return json({ plan })
        }

        if (req.method === 'POST' && sub === 'alchemy' && sub2 === 'apply') {
          const body = yield* decodeJsonBody(req, ComposerConfigSchema)
          requireScope(body.profile, ['operator'])
          const cfg = normalizeStackConfig(body)
          const applied = yield* lifecycle.withPermit(Effect.gen(function* () {
            const applied = yield* applyStack(runtime.root, cfg, { stage: runtime.stage })
            yield* ensureRetentionSentinel(runtime.root)
            yield* runtime.rebindAfterApply(cfg, applied)
            return applied
          }).pipe(Effect.uninterruptible))
          runtime.addReceipt(
            `alchemy.apply · ${cfg.profile}/${cfg.printCapability} · ops:[${applied.operations.join(',') || 'noop'}]`,
          )
          return json({
            plan: applied.plan,
            outputs: applied.sanitizedOutputs,
            operations: applied.operations,
            virtualIpp: runtime.getVirtualIppSummary(),
          })
        }

        if (req.method === 'POST' && sub === 'alchemy' && sub2 === 'drift') {
          const { drift, plan } = yield* lifecycle.withPermit(Effect.gen(function* () {
            const drift = yield* introduceTestDrift(runtime.root)
            const plan = yield* planStack(runtime.root, runtime.getConfig(), { stage: runtime.stage })
            return { drift, plan }
          }))
          runtime.setLastPlan(plan)
          runtime.addReceipt(
            `alchemy.drift · introduced test-owned drift in ${drift.driftedFile} · plan detected drift=${plan.driftDetected}`,
          )
          return json({ drift, plan })
        }

        if (req.method === 'POST' && sub === 'alchemy' && sub2 === 'release') {
          const { released, retention } = yield* lifecycle.withPermit(Effect.gen(function* () {
            yield* ensureRetentionSentinel(runtime.root)
            const released = yield* applyStack(runtime.root, runtime.getConfig(), {
              stage: runtime.stage,
              enabled: false,
            })
            const retention = yield* verifyRetentionSentinel(runtime.root)
            yield* runtime.rebindAfterRelease(released)
            return { released, retention }
          }).pipe(Effect.uninterruptible))
          runtime.addReceipt(
            `alchemy.release · ops:[${released.operations.join(',')}] · originals retained=${retention.sentinelRetained}`,
          )
          return json({
            plan: released.plan,
            operations: released.operations,
            retention,
          })
        }

        if (
          req.method === 'POST' &&
          sub === 'alchemy' &&
          sub2 === 'wrong-binding'
        ) {
          const check = yield* runWrongBindingCheck(
            catalog.originalsRoot,
          )
          runtime.addReceipt(
            `alchemy.wrong-binding · ${check.operation} -> ${check.outcome} (${check.error})`,
          )
          return json({ wrongBinding: check })
        }

        if (req.method === 'POST' && sub === 'volume-contract') {
          const body = yield* decodeJsonBody(req, VolumeContractBodySchema)
          const scratch = mkdtempSync(join(tmpdir(), 'frame-vol-preview-'))
          try {
            const identity = 'frame-preview-vol'
            writeFileSync(join(scratch, '.frame-volume'), identity, {
              mode: 0o600,
            })
            if (body.kind === 'usb-udisks2') {
              const snapshot = {
                '/device/preview': {
                  'org.freedesktop.UDisks2.Block': { IdUUID: identity },
                  'org.freedesktop.UDisks2.Filesystem': {
                    MountPoints: [
                      Array.from(
                        Buffer.concat([Buffer.from(scratch), Buffer.from([0])]),
                      ),
                    ],
                  },
                },
              }
              try {
                usbFixture(snapshot, {
                  uuid: body.simulateMismatch ? 'mismatched-uuid' : identity,
                  directory: scratch,
                })
                runtime.addReceipt(
                  `volume.contract · usb-udisks2 preview fixture verified (no OS mount/D-Bus)`,
                )
                return json({
                  kind: 'usb-udisks2',
                  mode: 'preview-fixture-only',
                  outcome: 'verified',
                  error: null,
                  boundary:
                    'Evaluated owner-supplied UDisks2 JSON snapshot against a temporary directory marker; no D-Bus or OS mount performed.',
                })
              } catch (err) {
                runtime.addReceipt(
                  `volume.contract · usb-udisks2 refused · ${err.message}`,
                )
                return json({
                  kind: 'usb-udisks2',
                  mode: 'preview-fixture-only',
                  outcome: 'refused',
                  error: err.message,
                  boundary:
                    'Typed refusal on mismatched device identity; no physical USB device touched.',
                })
              }
            }
            const response = {
              jsonrpc: '2.0',
              id: 1,
              result: [
                {
                  name: identity,
                  path: '/mnt/frame/originals',
                  enabled: true,
                },
              ],
            }
            try {
              nasFixture(response, {
                share: identity,
                remotePath: body.simulateMismatch
                  ? '/mnt/other/share'
                  : '/mnt/frame/originals',
                directory: scratch,
              })
              runtime.addReceipt(
                `volume.contract · nas-smb preview fixture verified (no SMB socket)`,
              )
              return json({
                kind: 'nas-smb',
                mode: 'preview-fixture-only',
                outcome: 'verified',
                error: null,
                boundary:
                  'Evaluated owner-supplied NAS JSON-RPC share fixture against a temporary directory marker; no SMB socket or appliance contacted.',
              })
            } catch (err) {
              runtime.addReceipt(
                `volume.contract · nas-smb refused · ${err.message}`,
              )
              return json({
                kind: 'nas-smb',
                mode: 'preview-fixture-only',
                outcome: 'refused',
                error: err.message,
                boundary:
                  'Typed refusal on mismatched share path; no NAS appliance contacted.',
              })
            }
          } finally {
            rmSync(scratch, { recursive: true, force: true })
          }
        }

        if (req.method === 'GET' && sub === 'comparison') {
          const result = yield* runFiveAxisComparison()
          return json(result.comparisonEnvelope)
        }

        if (req.method === 'GET' && sub === 'ipp-attributes') {
          const ipp = runtime.getVirtualIppHandle()
          if (!ipp) {
            return json({ active: false, reason: 'virtual-ipp not active' })
          }
          const attrs = yield* ippGetPrinterAttributes(ipp.httpUrl, ipp.ippUri)
          return json({ active: true, attrs, jobs: ipp.getJobs() })
        }

        return HttpServerResponse.empty({ status: 404, headers })
      }

      // --- Existing V1 Companion Booth Assets & Scoped Private-Link API ---
      if (req.method === 'GET' && url.pathname === '/booth.css')
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.css', import.meta.url), 'utf8'),
          { contentType: 'text/css', headers },
        )
      if (req.method === 'GET' && url.pathname === '/image.js')
        return HttpServerResponse.text(benchmarkModule, {
          contentType: 'text/javascript',
          headers,
        })
      if (req.method === 'GET' && url.pathname === '/booth.js')
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.js', import.meta.url), 'utf8'),
          { contentType: 'text/javascript', headers },
        )
      if (!['festival', 'birthday'].includes(event))
        return HttpServerResponse.empty({ status: 404 })
      const legacyPrincipal = catalog.scopes?.get(secret)
      if (legacyPrincipal && !stationEnabled(legacyPrincipal)) throw Error('denied')
      if (
        req.method === 'GET' &&
        ['station', 'operator', 'display'].includes(action) &&
        !id
      )
        return HttpServerResponse.text(
          readFileSync(new URL('./booth.html', import.meta.url), 'utf8'),
          { contentType: 'text/html', headers },
        )
      if (req.method === 'PUT' && action === 'photo') {
        catalog.authorize(secret, event, 'station')
        const length = Number(req.headers['content-length'])
        if (!Number.isSafeInteger(length) || length <= 0 || length > 8_000_000)
          return HttpServerResponse.empty({ status: 413 })
        const bytes = Buffer.from(yield* req.arrayBuffer)
        return json({ digest: catalog.save(secret, event, id, bytes) })
      }
      if (req.method === 'POST' && action === 'print')
        return json(catalog.print(secret, event, id))
      if (req.method === 'POST' && action === 'claim') {
        if (!claimEnabled(event)) throw Error('denied')
        const key = catalog.claim(secret, event, id)
        const link = new URL('/' + event + '/original/' + key, origin).href
        return json({
          link,
          qr: qrDataUrl(link),
        })
      }
      if (req.method === 'GET' && action === 'original') {
        if (!claimEnabled(event)) throw Error('missing')
        const bytes = catalog.retrieve(event, id)
        return HttpServerResponse.uint8Array(bytes, {
          contentType: originalMetadata(bytes).mime,
          headers: {
            ...headers,
            'content-disposition': 'attachment; filename="frame-photo.png"',
          },
        })
      }
      if (req.method === 'DELETE' && action === 'claim') {
        catalog.revoke(secret, event, id)
        return json({ revoked: true })
      }
      if (req.method === 'GET' && action === 'stage')
        return HttpServerResponse.uint8Array(
          catalog.stagePhoto(secret, event, station, id),
          { contentType: 'image/png', headers },
        )
      if (req.method === 'GET' && action === 'feed')
        return json(catalog.feed(secret, event))
      if (['PUT', 'DELETE'].includes(req.method) && action === 'stage') {
        catalog.moderate(secret, event, station, id, req.method === 'PUT')
        return json({ approved: req.method === 'PUT' })
      }
      return HttpServerResponse.empty({ status: 404 })
    } catch (error) {
      const status =
        {
          denied: 403,
          missing: 404,
          conflict: 409,
          'unowned workspace': 409,
          'wrong-binding': 503,
          'invalid upload': 400,
        }[error?.message] ?? 500
      return HttpServerResponse.text(
        JSON.stringify({ error: status === 500 ? 'Companion operation failed' : error.message }),
        { status, contentType: 'application/json', headers },
      )
    }
  }).pipe(Effect.catchTag('RequestBodyError', error => Effect.succeed(HttpServerResponse.jsonUnsafe(
    { error: error.status === 413 ? 'Request exceeds the byte limit' : 'Invalid request body' },
    { status: error.status, headers: { 'cache-control': 'no-store' } },
  ))))
}
