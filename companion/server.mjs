import { Effect, Layer, Scope } from 'effect'
import * as HttpServer from 'effect/http/HttpServer'
import { randomBytes } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { resolve, join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer'

import { applyStack, ensureRetentionSentinel } from './alchemy-ops.mjs'
import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'
import { startVirtualIppServer } from './ipp.mjs'
import { normalizeStackConfig } from './workspace.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const browserDist = resolve(here, '../browser/dist')

export function parseLoopbackPort(raw, fallback) {
  if (!raw) return fallback
  const n = Number(raw)
  if (!Number.isInteger(n) || n < 1024 || n > 65535) {
    throw new Error(`Invalid loopback port: ${raw}`)
  }
  return n
}

export function createCompanionRuntime({
  root,
  port,
  browserPort,
  initialConfig,
  initialApplied,
  catalog,
  scopeLookup,
}) {
  let activeConfig = normalizeStackConfig(initialConfig)
  let lastPlan = initialApplied.plan
  let lastOutputs = initialApplied.sanitizedOutputs
  let ippHandle = null
  let ippScope = null
  const receipts = [
    `alchemy.apply · initial ${activeConfig.profile}/${activeConfig.printCapability} · ops:[${initialApplied.operations.join(',') || 'noop'}]`,
  ]
  const seqCounters = new Map()
  const latestClaims = new Map()
  const printReceipts = new Map()

  const closeIpp = Effect.gen(function* () {
    if (ippScope) {
      yield* Scope.close(ippScope, undefined).pipe(Effect.catch(() => Effect.void))
      ippScope = null
      ippHandle = null
    }
  })

  const ensureIpp = spoolDir =>
    Effect.gen(function* () {
      yield* closeIpp
      if (!spoolDir) return
      const scope = yield* Scope.make()
      const handle = yield* startVirtualIppServer(spoolDir).pipe(
        Scope.provide(scope),
      )
      ippScope = scope
      ippHandle = handle
    })

  return {
    root,
    port,
    browserPort,
    stage: 'companion',
    browserDist,
    allowedOrigins: [
      `http://127.0.0.1:${port}`,
      `http://127.0.0.1:${browserPort}`,
      `http://localhost:${browserPort}`,
    ],
    getConfig: () => activeConfig,
    getLastPlan: () => lastPlan,
    getLastOutputs: () => lastOutputs,
    setLastPlan: plan => {
      lastPlan = plan
    },
    getVirtualIppHandle: () => ippHandle,
    getVirtualIppSummary: () =>
      ippHandle
        ? {
            active: true,
            protocol: 'ipp/2.0',
            loopbackPort: ippHandle.port,
            jobs: ippHandle.getJobs(),
            physicalPrinter: false,
          }
        : {
            active: false,
            protocol: 'ipp/2.0',
            loopbackPort: null,
            jobs: [],
            physicalPrinter: false,
          },
    getScopeKey: (event, role, station) =>
      scopeLookup.get(`${event}:${role}:${station ?? ''}`),
    nextSeq: (event, station) => {
      const key = `${event}:${station}`
      const next = (seqCounters.get(key) ?? 0) + 1
      seqCounters.set(key, next)
      return next
    },
    recordClaim: (event, station, photoId, claim) => {
      latestClaims.set(`${event}:${station}:${photoId}`, claim)
    },
    getLatestClaim: (event, station, photoId) =>
      latestClaims.get(`${event}:${station}:${photoId}`) ?? null,
    recordPrintReceipt: (event, station, photoId, receipt) => {
      printReceipts.set(`${event}:${station}:${photoId}`, receipt)
    },
    getPrintReceipt: (event, station, photoId) =>
      printReceipts.get(`${event}:${station}:${photoId}`) ?? null,
    addReceipt: line => {
      receipts.unshift(line)
      if (receipts.length > 60) receipts.length = 60
    },
    getReceipts: () => [...receipts],
    getPublicLinkHints: () => ({
      stationA: `http://127.0.0.1:${browserPort}/?mode=festival&view=booth&station=A`,
      stationB: `http://127.0.0.1:${browserPort}/?mode=festival&view=booth&station=B`,
      stage: `http://127.0.0.1:${browserPort}/?mode=festival&view=stage`,
      composer: `http://127.0.0.1:${browserPort}/?mode=festival&view=composer`,
    }),
    rebindAfterApply: (cfg, applied) =>
      Effect.gen(function* () {
        activeConfig = cfg
        lastPlan = applied.plan
        lastOutputs = applied.sanitizedOutputs
        catalog.spool =
          cfg.printCapability === 'file-spool' ? applied.outputs?.spool : undefined
        if (cfg.printCapability === 'virtual-ipp' && applied.outputs?.ippSpool) {
          yield* ensureIpp(applied.outputs.ippSpool)
        } else {
          yield* closeIpp
        }
      }),
    rebindAfterRelease: released =>
      Effect.gen(function* () {
        lastPlan = released.plan
        lastOutputs = {}
        catalog.spool = undefined
        yield* closeIpp
      }),
    close: () => closeIpp,
  }
}

export async function main() {
  const root = resolve(
    process.env.FRAME_ROOT || mkdtempSync(join(tmpdir(), 'frame-booth-')),
  )
  const port = parseLoopbackPort(process.env.FRAME_PORT, 41819)
  const browserPort = parseLoopbackPort(process.env.FRAME_BROWSER_PORT, 41820)
  const initialConfig = normalizeStackConfig({
    profile: 'festival',
    printCapability: 'file-spool',
    qrClaim: true,
    stationCount: 5,
    storageBackend: 'local-filesystem',
  })

  const initialApplied = await Effect.runPromise(
    applyStack(root, initialConfig, { stage: 'companion' }),
  )
  await Effect.runPromise(ensureRetentionSentinel(root))

  const origin = 'http://127.0.0.1:' + port
  const scopes = new Map()
  const scopeLookup = new Map()
  const catalog = new Catalog(initialApplied.outputs.directory, {
    scopes,
    spool: initialApplied.outputs.spool,
  })
  const links = []
  for (const event of ['birthday', 'festival']) {
    for (const station of event === 'festival' ? 'ABCDE' : 'A')
      grant(event, 'station', station)
    grant(event, 'operator')
    grant(event, 'display')
  }
  function grant(event, role, station) {
    const key = randomBytes(32).toString('base64url')
    scopes.set(key, { event, role, station })
    scopeLookup.set(`${event}:${role}:${station ?? ''}`, key)
    links.push(
      [
        event,
        role,
        station ?? '',
        origin + '/' + event + '/' + role + '#' + key,
      ].join(' '),
    )
  }

  const runtime = createCompanionRuntime({
    root,
    port,
    browserPort,
    initialConfig,
    initialApplied,
    catalog,
    scopeLookup,
  })

  const server = HttpServer.serve(application(catalog, origin, runtime)).pipe(
    Layer.provide(
      NodeHttpServer.layer(
        () => {
          const listener = createServer()
          listener.once('listening', () => {
            console.log(
              'FRAME local companion listening on',
              origin,
              '(browser proxy port:',
              browserPort + ')',
            )
            console.log('Local operator links (private). Data directory:', root)
            console.log(links.join('\n'))
          })
          return listener
        },
        { host: '127.0.0.1', port },
      ),
    ),
    Layer.launch,
  )

  process.on('SIGINT', async () => {
    await Effect.runPromise(runtime.close())
    catalog.db.close()
    process.exit(0)
  })
  process.on('SIGTERM', async () => {
    await Effect.runPromise(runtime.close())
    catalog.db.close()
    process.exit(0)
  })

  await Effect.runPromise(server)
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  await main()
}
