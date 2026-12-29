// This is a local evidence generator. No native code is loaded by the exhibit.
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Effect, Schema } from 'effect'
import { evalStack } from 'alchemy/EvalStack'
import * as Plan from 'alchemy/Plan'
import { toWebHandler } from 'effect/http/HttpEffect'
import { applyStack, introduceTestDrift, planStack } from './alchemy-ops.mjs'
import { Catalog, CatalogLayer, CatalogService } from './catalog.mjs'
import { application } from './handler.mjs'
import { VirtualIppLayer, VirtualIppService } from './ipp.mjs'
import { syntheticPng } from './png.mjs'
import { normalizeStackConfig, workspaceStack } from './workspace.mjs'

const file = (path) => new URL(path, import.meta.url)
const input = readFileSync(file('../studies/frame-04/shared/party.webp'))
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
const run = Effect.runPromise
const stations = [...'ABCDE']
const identities = new Map()
function key(event, station) {
  const slot = event + '/' + station
  if (!identities.has(slot)) identities.set(slot, randomUUID())
  return identities.get(slot)
}

// prettier-ignore
export const saveRetrieve05 = Effect.fn('FRAME05.saveRetrieve')(function* (event, station, id, bytes) {
  const catalog = yield* CatalogService
  const digest = yield* catalog.save(key(event, station), event, id, bytes)
  const ticket = yield* catalog.claim(key(event, station), event, id)
  const retrieved = yield* catalog.retrieve(event, ticket)
  assert.deepEqual(retrieved, bytes)
  assert.equal(digest, sha(retrieved))
  return { event, station, id, digest }
})

function scopesFor(event) {
  return new Map(
    stations.map((station) => [
      key(event, station),
      { event, station, role: 'station' },
    ]),
  )
}

// Ask the actual Request handler whether each station identity is enabled.
// Use in-process Requests, without an HTTP listener or real launcher credentials.
async function stationAccess(catalog, config) {
  const origin = 'http://127.0.0.1'
  const handler = toWebHandler(
    application(catalog, origin, {
      getConfig: () => config,
      getLatestClaim: () => null,
      getPrintReceipt: () => null,
      getReceipts: () => [],
      getVirtualIppHandle: () => null,
    }),
  )
  const status = {}
  for (const station of stations) {
    const res = await handler(
      new Request(origin + '/api/frame/state?event=' + config.profile, {
        headers: { authorization: 'Bearer ' + key(config.profile, station) },
      }),
    )
    status[station] = res.status
    assert.equal(
      res.status,
      stations.indexOf(station) < config.stationCount ? 200 : 403,
    )
    if (res.ok)
      assert.ok((await res.json()).photos.every((p) => p.station === station))
  }
  return status
}

// A second open verifies the rows through the actual output, including older identities.
function retained(directory, records) {
  const reader = new Catalog(directory)
  try {
    for (const { event, station, id, digest } of records) {
      const photo = reader.readOriginalBytes(event, station, id)
      assert.equal(photo.digest, digest)
      assert.deepEqual(photo.bytes, input)
    }
    return records.length
  } finally {
    reader.db.close()
  }
}

export async function exerciseStations(outputs, config, records) {
  const event = config.profile
  const catalog = new Catalog(outputs.directory, { scopes: scopesFor(event) })
  try {
    const status = await stationAccess(catalog, config)
    const accepted = stations.filter((s) => status[s] === 200)
    const photos = []
    for (const station of accepted) {
      const id =
        'photo_' +
        String(
          records.filter((p) => p.event === event && p.station === station)
            .length + 1,
        ).padStart(4, '0')
      const capture = () =>
        run(
          saveRetrieve05(event, station, id, input).pipe(
            Effect.provide(CatalogLayer(catalog)),
          ),
        )
      const result = await capture()
      assert.deepEqual(await capture(), result)
      photos.push(result)
    }
    records.push(...photos)
    assert.equal(
      catalog.listPhotos(event).length,
      records.filter((p) => p.event === event).length,
    )
    // Catalog.authorize alone has no stationCount check. The handler gates these identities.
    catalog.authorize(key(event, 'E'), event, 'station')
    return { stations: accepted, status, verified: photos.length, photos }
  } finally {
    catalog.db.close()
  }
}

async function activations(directory) {
  const states = []
  const events = ['music', 'sports', 'retail']
  let firstTicket
  for (const event of events) {
    const scopes = scopesFor(event)
    const operator = randomUUID(),
      display = randomUUID()
    scopes.set(operator, { event, role: 'operator' })
    scopes.set(display, { event, role: 'display' })
    const app = new Catalog(directory, { scopes })
    try {
      const row = await run(
        saveRetrieve05(event, 'A', 'photo_0001', input).pipe(
          Effect.provide(CatalogLayer(app)),
        ),
      )
      if (firstTicket)
        assert.throws(() => app.retrieve(event, firstTicket), {
          _tag: 'ResourceMissingError',
        })
      else firstTicket = app.claim(key(event, 'A'), event, row.id)
      if (event !== 'music')
        assert.throws(() => app.claim(key('music', 'A'), event, row.id), {
          _tag: 'AccessDeniedError',
        })
      assert.throws(
        () => app.moderate(key(event, 'A'), event, 'A', row.id, true),
        { _tag: 'AccessDeniedError' },
      )
      if (event === 'music') app.moderate(operator, event, 'A', row.id, true)
      states.push({
        event,
        id: row.id,
        saved: app.listPhotos(event).length,
        approved: app.feed(display, event).length,
      })
    } finally {
      app.db.close()
    }
  }
  assert.deepEqual(
    states.map((s) => s.approved),
    [1, 0, 0],
  )
  return {
    states,
    refusedCrossEventReads: 2,
    storage: 'one local Catalog, logical event keys',
  }
}

function stickerCopy(directory) {
  const app = new Catalog(directory, { scopes: scopesFor('birthday') })
  try {
    const original = app.readOriginalBytes('birthday', 'A', 'photo_0001').bytes
    const copy = Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1536 1024"><image href="data:image/webp;base64,${original.toString('base64')}" width="1536" height="1024"/><path fill="#ffcf00" d="M140 20l30 80 90 4-70 56 24 86-74-48-74 48 24-86-70-56 90-4z"/></svg>`,
    )
    app.save(key('birthday', 'A'), 'birthday', 'star_copy', copy)
    const read = app.readOriginalBytes('birthday', 'A', 'star_copy').bytes
    assert.deepEqual(read, copy)
    assert.notEqual(sha(read), sha(original))
    assert.deepEqual(
      app.readOriginalBytes('birthday', 'A', 'photo_0001').bytes,
      input,
    )
    return {
      originalSha256: sha(original),
      derivativeSha256: sha(read),
      format: 'SVG with embedded WebP + star',
    }
  } finally {
    app.db.close()
  }
}

const virtualPrint = Effect.fn('FRAME05.virtualPrint')(function* (directory) {
  const ipp = yield* VirtualIppService
  const document = syntheticPng(45, 1)
  const request = { jobName: 'frame05', documentFormat: 'image/png' }
  const validation = yield* ipp.validateJob(request)
  const before = yield* ipp.getJobs()
  assert.equal(validation.valid, true)
  assert.equal(before.length, 0)
  assert.equal(
    readdirSync(directory).filter((n) => n.endsWith('.png')).length,
    0,
  )
  const job = yield* ipp.printJob({ ...request, document })
  const after = yield* ipp.getJobs()
  assert.equal(after.length, 1)
  assert.equal(job.jobState, 9)
  assert.equal(after[0].state, 'completed')
  assert.deepEqual(readFileSync(join(directory, after[0].filename)), document)
  return {
    fixture: 'syntheticPng(45,1)',
    validated: validation.valid,
    jobsBefore: before.length,
    jobsAfter: after.length,
    status: job.status,
    jobState: job.jobState,
    completion: after[0].state,
    digest: sha(document),
    physicalPrint: false,
  }
})

// Conventional implementation with its own idempotent config writer and drift repair.
// Its root is exclusively held by this process for the duration of the comparison.
function reconcile(directory, config) {
  const path = join(directory, 'profile.json')
  const desired = JSON.stringify(config)
  if (existsSync(path) && readFileSync(path, 'utf8') === desired) return 'noop'
  writeFileSync(path + '.tmp', desired, { flag: 'wx', mode: 0o600 })
  renameSync(path + '.tmp', path)
  return 'register'
}

async function compareManual(directory, runs) {
  mkdirSync(directory)
  const records = [],
    steps = []
  for (const row of runs.slice(0, 3)) {
    const operation = reconcile(directory, row.config)
    const result = await exerciseStations({ directory }, row.config, records)
    assert.deepEqual(result.photos, row.photos)
    assert.deepEqual(result.status, row.status)
    assert.equal(reconcile(directory, row.config), 'noop')
    steps.push({
      id: row.id,
      operation,
      verified: result.verified,
      retained: retained(directory, records),
    })
  }
  writeFileSync(join(directory, 'profile.json'), '{}')
  assert.equal(reconcile(directory, runs[2].config), 'register')
  assert.equal(reconcile(directory, runs[2].config), 'noop')
  return {
    steps,
    samePhotosAndAccess: true,
    manualDriftRepair: true,
    retained: retained(directory, records),
  }
}

// The legacy summary reads row.type, but beta.87 calls this property resourceType.
// Record the serializable native rows and compare actions with the apply-time plan.
async function nativeRows(root, config, options) {
  return run(
    evalStack(
      workspaceStack(root, config, options.enabled),
      (compiled) =>
        Plan.make(compiled).pipe(
          Effect.map((plan) =>
            Plan.describePlan(plan).resources.map((row) => ({
              id: row.logicalId,
              type: row.resourceType,
              action: row.action,
            })),
          ),
        ),
      { stage: options.stage },
    ),
  )
}

async function festivalPolicy(root) {
  mkdirSync(root)
  const records = []
  const options = { stage: 'close05', enabled: true }
  async function provision(count) {
    const config = normalizeStackConfig({
      profile: 'festival',
      stationCount: count,
      printCapability: 'none',
    })
    const resources = await nativeRows(root, config, options)
    const applied = await run(applyStack(root, config, options))
    assert.deepEqual(
      resources.map(({ id, action }) => ({ id, action })),
      applied.plan.resources.map(({ id, action }) => ({ id, action })),
    )
    assert.deepEqual(
      JSON.parse(
        readFileSync(join(applied.outputs.directory, 'profile.json'), 'utf8'),
      ),
      config,
    )
    const repeat = await run(planStack(root, config, options))
    assert.equal(repeat.hasChanges, false)
    return {
      config,
      resources,
      applied: applied.plan.resources,
      outputs: applied.sanitizedOutputs,
      operations: applied.operations,
      converged: true,
      binding: applied.outputs,
    }
  }
  const { binding: full, ...open } = await provision(5)
  Object.assign(open, await exerciseStations(full, open.config, records))
  const event = 'festival',
    scopes = scopesFor(event)
  const operator = randomUUID(),
    display = randomUUID()
  scopes.set(operator, { event, role: 'operator' })
  scopes.set(display, { event, role: 'display' })
  const id = 'photo_0001',
    station = 'E'
  const app = new Catalog(full.directory, { scopes })
  let claim
  const feedCounts = []
  try {
    claim = app.claim(key(event, station), event, id)
    for (const approve of [null, true, false]) {
      if (approve !== null) app.moderate(operator, event, station, id, approve)
      feedCounts.push(app.feed(display, event).length)
      if (approve)
        assert.deepEqual(app.stagePhoto(display, event, station, id), input)
    }
    assert.deepEqual(feedCounts, [0, 1, 0])
  } finally {
    app.db.close()
  }
  const { binding: small, ...close } = await provision(1)
  const reopened = new Catalog(small.directory, { scopes })
  try {
    close.status = await stationAccess(reopened, close.config)
    close.retained = retained(small.directory, records)
    assert.deepEqual(reopened.retrieve(event, claim), input)
    reopened.revoke(operator, event, claim)
    assert.throws(() => reopened.retrieve(event, claim), {
      _tag: 'ResourceMissingError',
    })
  } finally {
    reopened.db.close()
  }
  await run(applyStack(root, close.config, { ...options, enabled: false }))
  return {
    open,
    close,
    feedCounts,
    claimSurvivedReduction: true,
    explicitRevocation: true,
  }
}

export async function runNative05() {
  const root = mkdtempSync(join(tmpdir(), 'frame05-'))
  const runs = [],
    records = []
  const registration = join(root, 'event', 'profile.json')
  const profile = (count) =>
    normalizeStackConfig({
      profile: 'birthday',
      stationCount: count,
      printCapability: 'none',
    })
  const one = profile(1),
    five = profile(5)
  const printer = normalizeStackConfig({
    ...one,
    printCapability: 'virtual-ipp',
  })
  const options = { stage: 'frame05' }
  let previous
  async function transition(id, config, capture = false) {
    const enabled = id !== 'release'
    const opts = { ...options, enabled }
    const resources = await nativeRows(root, config, opts)
    const proposed = await run(planStack(root, config, opts))
    assert.deepEqual(
      resources.map(({ id, action }) => ({ id, action })),
      proposed.resources.map(({ id, action }) => ({ id, action })),
    )
    const applied = await run(applyStack(root, config, opts))
    assert.deepEqual(applied.plan.resources, proposed.resources)
    const observed = enabled
      ? JSON.parse(readFileSync(registration, 'utf8'))
      : null
    if (enabled) {
      assert.deepEqual(observed, config)
      assert.equal(applied.outputs.directory, join(root, 'event'))
      assert.ok(existsSync(join(applied.outputs.directory, 'catalog.sqlite')))
    } else assert.equal(existsSync(registration), false)
    const outputs = enabled ? applied.outputs : previous
    const runtime = capture
      ? await exerciseStations(outputs, observed, records)
      : { stations: [], verified: 0 }
    const repeat = await run(planStack(root, config, opts))
    assert.equal(repeat.hasChanges, false)
    const row = {
      id,
      config: enabled ? config : null,
      resources,
      edges: proposed.edges,
      driftDetected: proposed.driftDetected,
      applied: applied.plan.resources,
      operations: applied.operations,
      outputs: enabled ? applied.sanitizedOutputs : {},
      registration: observed,
      ...runtime,
      retained: retained(outputs.directory, records),
      repeat: repeat.resources,
      converged: !repeat.hasChanges,
    }
    runs.push(row)
    previous = outputs
    return applied.outputs
  }
  try {
    const initial = await transition('one', one, true)
    const expanded = await transition('five', five, true)
    assert.deepEqual(expanded, initial)
    assert.deepEqual(
      runs[1].resources.map((r) => r.id + ':' + r.action).sort(),
      ['catalog:update', 'workspace:update'],
    )
    const reduced = await transition('back', one, true)
    const comparison = await compareManual(join(root, 'manual'), runs)
    const copy = stickerCopy(reduced.directory)
    const copyPlan = await run(planStack(root, one, options))
    assert.equal(copyPlan.hasChanges, false)
    const sticker = {
      ...copy,
      resources: copyPlan.resources,
      hasChanges: copyPlan.hasChanges,
    }
    const campaign = await activations(reduced.directory)
    const campaignPlan = await run(planStack(root, one, options))
    assert.equal(campaignPlan.hasChanges, false)
    campaign.resources = campaignPlan.resources
    const prepared = await transition('printer', printer)
    const print = await run(
      virtualPrint(prepared.ippSpool).pipe(
        Effect.provide(VirtualIppLayer(prepared.ippSpool)),
        Effect.scoped,
      ),
    )
    const unrelated = join(root, 'leave-alone')
    writeFileSync(unrelated, 'unchanged', { flag: 'wx' })
    await run(introduceTestDrift(root))
    const observed = JSON.parse(readFileSync(registration, 'utf8'))
    await transition('repair', printer)
    const repair = runs.at(-1)
    assert.ok(repair.driftDetected)
    assert.deepEqual(repair.registration, printer)
    const drift = {
      expected: printer,
      observed,
      detected: repair.driftDetected,
      repaired: repair.registration,
      converged: repair.converged,
    }
    await transition('release', printer)
    assert.equal(readFileSync(unrelated, 'utf8'), 'unchanged')
    assert.ok(existsSync(join(root, 'event', '.owner')))
    const festival = await festivalPolicy(join(root, 'festival'))
    const evidence = {
      version: 1,
      specimen: 'FRAME',
      profile: 'frame-05',
      mode: 'recorded-native-local',
      pins: {
        base: 'caa9f9e4e631fa8e90b3a50dc8fea6326e43e2ba',
        effect: '4.1.4',
        alchemy: '2.0.0-beta.87',
        runner: 'companion/native05.mjs',
        sourceSha256: sha(readFileSync(file('./native05.mjs'))),
        input: 'studies/frame-04/shared/party.webp',
        inputSha256: sha(input),
      },
      capability: 'save, claim, retrieve, verify',
      authority: 'temporary station, operator and display roles',
      owner: 'owned temporary workspace',
      implementation:
        'saveRetrieve05 via CatalogLayer (Effect), Catalog + SQLite + content-addressed files',
      plan: {
        resources: runs[1].resources,
        edges: runs[1].edges,
        outputs: runs[1].outputs,
        provenance: 'planStack and applyStack, one → five',
      },
      runtime: {
        bindings: ['CatalogService', 'VirtualIppService'],
        provenance:
          'exerciseStations opens each Apply result. The test reads stationCount from the registration.',
      },
      receipt: {
        operation: 'one → five → one',
        outcome: 'passed',
        error: null,
        provenance: 'node companion/native05.mjs',
        sameOutputValues: true,
      },
      runs,
      comparison,
      sticker,
      campaign,
      print,
      drift,
      festival,
      limits: [
        'Sequential requests, no throughput measurement',
        'Birthday profile, synthetic station identities A–E',
        'Catalog alone does not gate station count',
        'Print uses a separate PNG and a loopback listener',
        'Campaign is a local Catalog experiment outside the HTTP event schema',
      ],
    }
    assert.ok(!JSON.stringify(evidence).includes(root))
    Schema.decodeUnknownSync(NativeEvidence)(evidence)
    return evidence
  } finally {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  }
}

const Resource = Schema.Struct({
  id: Schema.String,
  type: Schema.String,
  action: Schema.String,
})
const Run = Schema.Struct({
  id: Schema.String,
  resources: Schema.Array(Resource),
  operations: Schema.Array(Schema.String),
  stations: Schema.Array(Schema.String),
  verified: Schema.Int,
  retained: Schema.Int,
  converged: Schema.Boolean,
})
export const NativeEvidence = Schema.Struct({
  version: Schema.Literal(1),
  mode: Schema.Literal('recorded-native-local'),
  runs: Schema.Array(Run),
  sticker: Schema.Struct({
    hasChanges: Schema.Boolean,
    originalSha256: Schema.String,
    derivativeSha256: Schema.String,
  }),
  print: Schema.Struct({
    validated: Schema.Boolean,
    jobState: Schema.Int,
    jobsAfter: Schema.Int,
  }),
  drift: Schema.Struct({ detected: Schema.Boolean, converged: Schema.Boolean }),
  festival: Schema.Struct({
    feedCounts: Schema.Array(Schema.Int),
    claimSurvivedReduction: Schema.Boolean,
  }),
  campaign: Schema.Struct({ refusedCrossEventReads: Schema.Int }),
})

if (import.meta.main) {
  process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
  process.env.DO_NOT_TRACK = '1'
  const result = await runNative05()
  writeFileSync(
    file('../studies/frame-05/native.json'),
    JSON.stringify(result, null, 2) + '\n',
  )
  console.log(
    result.runs.map(({ id, verified, retained, converged }) => ({
      id,
      verified,
      retained,
      converged,
    })),
  )
}
