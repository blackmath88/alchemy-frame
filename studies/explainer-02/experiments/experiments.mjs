// Joins the written explanation with the recorded run. Every number, action and file name the visitor sees comes from recorded.json.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = fileURLToPath(new URL('.', import.meta.url))
const STATIONS = [...'ABCDE']
const sha = value => createHash('sha256').update(value).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const fail = (at, why) => { throw Error(`experiments ${at}: ${why}`) }

const owner = file => file === 'catalog.sqlite' ? 'catalog' : file.startsWith('ipp-spool') ? 'virtual-ipp' : 'workspace'

function facts(recorded, path) {
  if (path === 'capacity.five.again') {
    const { five } = recorded.capacity
    return { ...five, plan: five.again.plan, operations: five.again.operations, files: { written: [], rewritten: [], removed: [], untouched: ['.owner', 'catalog.sqlite', 'profile.json'], originalsUntouched: five.photosKept } }
  }
  if (path === 'printing.used') {
    const { declared, used } = recorded.printing
    return { ...declared, plan: null, operations: [], files: { written: ['ipp-spool-<instance>/ipp-job-1.png'], rewritten: [], removed: [], untouched: ['.owner', 'catalog.sqlite', 'profile.json', 'ipp-spool-<instance>/ipp-binding.json'], originalsUntouched: 0 }, jobs: used }
  }
  const [group, step] = path.split('.')
  return recorded[group]?.[step] ?? fail(path, 'is not in recorded.json')
}

function step(recorded, words, property, value) {
  const run = facts(recorded, value.from)
  const ids = run.plan ? Object.keys(run.plan) : ['workspace', 'catalog', 'virtual-ipp']
  const resources = ['workspace', 'catalog', 'virtual-ipp'].filter(id => ids.includes(id)).map(id => {
    const files = kind => run.files[kind].filter(file => owner(file) === id && file !== '.owner')
    return { id, ...words.resources[id], action: run.plan?.[id] ?? null, written: files('written'), rewritten: files('rewritten'), removed: files('removed'), untouched: files('untouched') }
  })
  const count = action => resources.filter(r => r.action === action).length
  const settings = run.registered
  return {
    ...value,
    value: property === 'stationCount' || property === 'printCapability' ? settings?.[property] : undefined,
    asked: run.asked ?? null,
    registered: settings,
    stations: settings?.stationCount ?? 0,
    resources,
    counts: { create: count('create'), update: count('update'), noop: count('noop'), delete: count('delete') },
    filesChanged: run.files.written.length + run.files.rewritten.length + run.files.removed.length,
    access: run.access ? STATIONS.map(id => ({ id, status: run.access[id], admitted: run.access[id] === 200 })) : null,
    savedAndReadBack: run.savedAndReadBack ?? null,
    photosKept: run.photosKept ?? null,
    jobs: run.jobs ?? (value.from === 'printing.declared' ? { jobsAfter: recorded.printing.used.jobsBefore, documentsAfter: recorded.printing.used.documentsBefore } : null),
  }
}

export function loadExperiments({ study = resolve(HERE, '..'), excerpts, companion = resolve(HERE, '../../../companion') } = {}) {
  const recorded = read(join(study, 'experiments/recorded.json')), text = read(join(study, 'experiments/experiments.json'))
  const engine = read(join(study, 'experiments/engine-excerpts.json'))
  // A changed companion file means the recording no longer describes the repository.
  for (const [path, digest] of Object.entries(recorded.pins.sources))
    if (sha(readFileSync(resolve(companion, '..', path))) !== digest) fail(path, 'changed after the recording. Run experiments/record.mjs --write and read the difference')
  if (recorded.pins.alchemy !== engine.version) fail('engine', 'quotes another Alchemy version than the recording used')
  for (const [id, entry] of Object.entries(engine.excerpts)) {
    if (sha(entry.text) !== entry.sha256) fail(id, 'quoted text was edited')
    const file = join(companion, 'node_modules/alchemy', entry.path)
    if (existsSync(file) && readFileSync(file, 'utf8').split('\n').slice(entry.lines[0] - 1, entry.lines[1]).join('\n') !== entry.text) fail(id, 'differs from the installed package')
  }
  const known = (id, at) => { if (id && !excerpts[id]) fail(at, 'unknown excerpt ' + id) }
  const quoted = (id, at) => { if (id && !engine.excerpts[id]) fail(at, 'unknown engine excerpt ' + id) }
  const experiments = text.experiments.map(value => {
    known(value.declaration, value.id)
    const steps = value.steps.map(item => { known(item.excerpt, value.id + '.' + item.id); return step(recorded, text.words, value.property, item) })
    if (!steps.some(item => item.id === value.initial)) fail(value.id, 'unknown first step')
    return { ...value, steps }
  })
  text.roles.forEach(role => known(role.excerpt, role.id))
  text.deeper.steps.forEach((item, i) => { known(item.excerpt, 'deeper ' + i); quoted(item.engine, 'deeper ' + i) })
  quoted(text.deeper.test.engine, 'deeper test')
  known(text.simpler.excerpt, 'simpler')
  // The sentences below are written by hand, so the facts behind them are asserted here.
  const by = id => experiments.find(value => value.id === id).steps
  const claim = (condition, what) => { if (!condition) fail('claim', what + ' is no longer true') }
  const [one, five, back] = by('capacity')
  claim(five.counts.create === 0 && five.counts.update === 2 && five.filesChanged === 1, 'one to five: two updates, no new resource, one file')
  claim(JSON.stringify(one.resources.map(r => r.id)) === JSON.stringify(five.resources.map(r => r.id)), 'the same two resources')
  claim(five.stations === 5 && five.savedAndReadBack === 5 && back.photosKept === 7 && back.access.filter(s => s.admitted).length === 1, 'five stations let in, seven pictures kept')
  const [before, declared, used] = by('printing')
  claim(before.resources.length === 2 && declared.counts.create === 1 && declared.jobs.jobsAfter === 0 && used.jobs.jobsAfter === 1 && used.jobs.physicalPrint === false, 'one new resource, no job until one is sent')
  const again = by('same')[1]
  claim(again.filesChanged === 0 && again.counts.noop === 2 && recorded.capacity.five.again.operations.length === 0 && recorded.capacity.five.again.touchedFiles === false, 'asking again does nothing')
  const removed = by('retire')[1]
  claim(removed.counts.delete === 3 && removed.filesChanged === 1 && recorded.printing.retired.files.untouched.some(f => f.endsWith('ipp-job-1.png')), 'three resources removed, one file deleted, the document kept')
  const [twelve, cabin, lab] = by('missing')
  claim(twelve.registered.stationCount === 5 && cabin.filesChanged === 0 && !('camera' in cabin.registered) && lab.registered.printCapability === 'retail-lab' && !lab.resources.some(r => r.id === 'virtual-ipp'), 'the three unmet requests')
  claim(recorded.stable.five.plan.workspace === 'update' && recorded.stable.five.plan.catalog === 'noop', 'one hint leaves the catalogue alone')
  return { ...text, experiments, engine, pins: { alchemy: recorded.pins.alchemy, effect: recorded.pins.effect }, limits: recorded.limits, stable: { plan: recorded.stable.five.plan, replaced: recorded.stable.replaced, with: recorded.stable.with } }
}
