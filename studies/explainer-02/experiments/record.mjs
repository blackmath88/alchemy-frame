// Runs the unchanged FRAME stack against a temporary folder and records what each change did.
// node studies/explainer-02/experiments/record.mjs          compares a fresh run with recorded.json
// node studies/explainer-02/experiments/record.mjs --write  replaces recorded.json
// No cloud account, no listener outside loopback, no camera, no printer.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const companion = fileURLToPath(new URL('../../../companion/', import.meta.url))
const target = new URL('./recorded.json', import.meta.url)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const version = name => JSON.parse(readFileSync(join(companion, 'node_modules', name, 'package.json'))).version

process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
process.env.DO_NOT_TRACK = '1'

const { Effect } = await import(pathToFileURL(createRequire(join(companion, 'x.mjs')).resolve('effect')))
const { exerciseStations } = await import(join(companion, 'native05.mjs'))
const { VirtualIppLayer, VirtualIppService } = await import(join(companion, 'ipp.mjs'))
const { syntheticPng } = await import(join(companion, 'png.mjs'))
const run = effect => Effect.runPromise(effect)

// Instance names are random. The PNG digest in a job's file name can differ between platforms.
const anonymous = path => path.replace(/spool-[0-9a-f-]+/g, 'spool-<instance>').replace(/(ipp-job-\d+)-[0-9a-f]+/, '$1')
function snapshot(root) {
  const event = join(root, 'event')
  let names = []
  try { names = readdirSync(event, { recursive: true }) } catch { return new Map() }
  return new Map(names.sort().flatMap(name => {
    const path = join(event, name), stat = statSync(path)
    return stat.isFile() ? [[name, stat.ino + ':' + sha(readFileSync(path))]] : []
  }))
}
function difference(before, after) {
  const list = test => [...test].map(anonymous)
  return {
    written: list([...after.keys()].filter(n => !before.has(n))),
    rewritten: list([...after.keys()].filter(n => before.has(n) && before.get(n) !== after.get(n))),
    removed: list([...before.keys()].filter(n => !after.has(n))),
    untouched: list([...after.keys()].filter(n => before.get(n) === after.get(n) && !n.startsWith('originals'))),
    originalsUntouched: [...after.keys()].filter(n => n.startsWith('originals') && before.get(n) === after.get(n)).length,
  }
}
const actions = plan => Object.fromEntries(plan.resources.map(r => [r.id, r.action]))

// One temporary installation. Every change is planned, applied and then asked for again.
async function installation(modules, work) {
  const { planStack, applyStack } = await import(join(modules, 'alchemy-ops.mjs'))
  const { normalizeStackConfig } = await import(join(modules, 'workspace.mjs'))
  const root = mkdtempSync(join(tmpdir(), 'frame-explainer-02-'))
  const options = { stage: 'explainer-02' }
  let outputs
  const change = async (asked, enabled = true) => {
    const config = normalizeStackConfig(asked), opts = { ...options, enabled }
    const start = snapshot(root)
    const plan = await run(planStack(root, config, opts))
    assert.deepEqual(snapshot(root), start, 'planning must not touch the installation')
    const applied = await run(applyStack(root, config, opts))
    const end = snapshot(root)
    assert.deepEqual(actions(applied.plan), actions(plan))
    const again = await run(applyStack(root, config, opts))
    assert.deepEqual(snapshot(root), end, 'a second identical apply must not touch the installation')
    outputs = enabled ? applied.outputs : outputs
    return {
      asked,
      registered: enabled ? JSON.parse(readFileSync(join(root, 'event', 'profile.json'), 'utf8')) : null,
      plan: actions(plan),
      planTouchedFiles: false,
      files: difference(start, end),
      operations: applied.operations,
      outputs: enabled ? applied.sanitizedOutputs : {},
      again: { plan: actions(again.plan), operations: again.operations, touchedFiles: false },
    }
  }
  try { return await work({ root, change, outputs: () => outputs }) } finally { rmSync(root, { recursive: true, force: true }) }
}

const birthday = extra => ({ profile: 'birthday', stationCount: 1, printCapability: 'none', ...extra })

async function submit(directory) {
  return run(Effect.gen(function* () {
    const ipp = yield* VirtualIppService
    const before = (yield* ipp.getJobs()).length
    const files = () => readdirSync(directory).filter(n => n.endsWith('.png')).length
    const filesBefore = files()
    const job = yield* ipp.printJob({ jobName: 'explainer-02', documentFormat: 'image/png', document: syntheticPng(45, 1) })
    const jobs = yield* ipp.getJobs()
    return { jobsBefore: before, documentsBefore: filesBefore, jobsAfter: jobs.length, documentsAfter: files(), jobState: job.jobState, completion: jobs[0].state, physicalPrint: false }
  }).pipe(Effect.provide(VirtualIppLayer(directory)), Effect.scoped))
}

export async function record() {
  const capacity = await installation(companion, async ({ change, outputs }) => {
    const photos = [], steps = {}
    for (const [id, stationCount] of [['one', 1], ['five', 5], ['back', 1]]) {
      const step = await change(birthday({ stationCount }))
      const seen = await exerciseStations(outputs(), step.registered, photos)
      steps[id] = { ...step, access: seen.status, savedAndReadBack: seen.verified, photosKept: photos.length }
    }
    assert.deepEqual(steps.five.outputs, steps.one.outputs)
    return steps
  })
  const printing = await installation(companion, async ({ change, outputs }) => {
    const before = await change(birthday())
    const declared = await change(birthday({ printCapability: 'virtual-ipp' }))
    const used = await submit(outputs().ippSpool)
    const retired = await change(birthday({ printCapability: 'virtual-ipp' }), false)
    return { before, declared, used, retired }
  })
  // Asking again, then asking again after somebody changed the disk behind Alchemy's back.
  const again = await installation(companion, async ({ root, change }) => {
    const wish = birthday({ printCapability: 'virtual-ipp' }), event = join(root, 'event')
    const applied = await change(wish)
    const repeated = await change(wish)
    writeFileSync(join(event, 'profile.json'), '{}')
    const damaged = await change(wish)
    const spool = readdirSync(event).find(name => name.startsWith('ipp-spool-'))
    rmSync(join(event, spool), { recursive: true })
    const lost = await change(wish)
    assert.equal(existsSync(join(event, spool)), false)
    return { applied, repeated, damaged, lost }
  })
  // Three requests the stack has no implementation for.
  const missing = {}
  for (const [id, asked] of [['twelve', { stationCount: 12 }], ['cabin', { camera: 'professional-cabin' }], ['lab', { printCapability: 'retail-lab' }]])
    missing[id] = await installation(companion, async ({ change }) => { await change(birthday()); return change(birthday(asked)) })
  // The same change with one word more in a temporary copy of the provider: its folder never moves.
  const copy = mkdtempSync(join(tmpdir(), 'frame-explainer-02-provider-'))
  const plain = "return { action: current === JSON.stringify(news) ? 'noop' : 'update' }"
  const hinted = "return { action: current === JSON.stringify(news) ? 'noop' : 'update', stables: ['directory'] }"
  let stable
  try {
    for (const name of readdirSync(companion)) if (name.endsWith('.mjs') || name === 'package.json') copyFileSync(join(companion, name), join(copy, name))
    symlinkSync(join(companion, 'node_modules'), join(copy, 'node_modules'))
    const source = readFileSync(join(copy, 'workspace.mjs'), 'utf8')
    assert.equal(source.split(plain).length, 2)
    writeFileSync(join(copy, 'workspace.mjs'), source.replace(plain, () => hinted))
    stable = await installation(copy, async ({ change }) => {
      await change(birthday())
      return { replaced: plain, with: hinted, five: await change(birthday({ stationCount: 5 })) }
    })
  } finally { rmSync(copy, { recursive: true, force: true }) }
  const result = {
    version: 1,
    mode: 'recorded-native-local',
    recorder: 'studies/explainer-02/experiments/record.mjs',
    pins: {
      alchemy: version('alchemy'),
      effect: version('effect'),
      sources: Object.fromEntries(['workspace.mjs', 'alchemy-ops.mjs', 'native05.mjs', 'handler.mjs', 'server.mjs', 'catalog.mjs', 'ipp.mjs'].map(n => ['companion/' + n, sha(readFileSync(join(companion, n)))])),
    },
    capacity, printing, again, missing, stable,
    limits: [
      'One Mac, one temporary folder, requests one after the other. Nothing here measures speed or load.',
      'Stations A to E are synthetic identities. No physical booth took part.',
      'The spool completed a synthetic document. No paper was printed.',
      'Only the installation folder is watched. Alchemy keeps its own records in a separate folder, and they change too.',
    'The stable run uses a temporary copy of the provider with one changed line. The repository does not contain that change.',
    ],
  }
  assert.doesNotMatch(JSON.stringify(result), /\/Users\/|\/tmp\/|\/var\/|Bearer /)
  return JSON.parse(JSON.stringify(result))
}

if (import.meta.main) {
  const fresh = await record()
  if (process.argv.includes('--write')) {
    writeFileSync(target, JSON.stringify(fresh, null, 2) + '\n')
    console.log('Wrote recorded.json')
  } else {
    assert.deepEqual(fresh, JSON.parse(readFileSync(target, 'utf8')))
    console.log('A fresh run matches recorded.json')
  }
}
