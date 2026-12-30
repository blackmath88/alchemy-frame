import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { loadExperiments } from '../experiments/experiments.mjs'
import { STUDY } from '../validate.mjs'

const excerpts = JSON.parse(readFileSync(join(STUDY, 'experiments/excerpts.json'), 'utf8'))
const companion = join(STUDY, '../../companion')
const lab = loadExperiments({ excerpts })
const step = (experiment, id) => lab.experiments.find(e => e.id === experiment).steps.find(s => s.id === id)

// Loads a copy whose recording was changed.
function withRecording(change) {
  const study = mkdtempSync(join(tmpdir(), 'frame-experiments-'))
  try {
    cpSync(join(STUDY, 'experiments'), join(study, 'experiments'), { recursive: true })
    const file = join(study, 'experiments/recorded.json'), recorded = JSON.parse(readFileSync(file, 'utf8'))
    change(recorded)
    writeFileSync(file, JSON.stringify(recorded))
    return loadExperiments({ study, excerpts, companion })
  } finally { rmSync(study, { recursive: true, force: true }) }
}

test('one booth to five keeps both resources and rewrites one file', () => {
  const [one, five] = [step('capacity', 'one'), step('capacity', 'five')]
  assert.deepEqual(five.resources.map(r => r.id), one.resources.map(r => r.id))
  assert.deepEqual(five.counts, { create: 0, update: 2, noop: 0, delete: 0 })
  assert.deepEqual(five.resources.map(r => r.rewritten), [['profile.json'], []])
  assert.deepEqual(five.access.map(s => s.status), [200, 200, 200, 200, 200])
  assert.deepEqual(step('capacity', 'back').access.map(s => s.status), [200, 403, 403, 403, 403])
})

test('declaring a printer makes a spool and no job', () => {
  assert.deepEqual(step('printing', 'declared').resources.map(r => r.action), ['update', 'update', 'create'])
  assert.equal(step('printing', 'declared').jobs.jobsAfter, 0)
  assert.equal(step('printing', 'used').jobs.physicalPrint, false)
  assert.ok(step('printing', 'used').resources.every(r => r.action === null))
})

test('a contradicting recording stops the build', () => {
  assert.throws(() => withRecording(r => { r.capacity.five.plan.catalog = 'create' }), /no longer true/)
  assert.throws(() => withRecording(r => { r.capacity.five.again.operations = ['register'] }), /asking again does nothing/)
  assert.throws(() => withRecording(r => { r.capacity.five.access.C = 403 }), /five stations let in/)
  assert.throws(() => withRecording(r => { r.printing.used.completion = 'pending' }), /no job until one is sent/)
  assert.throws(() => withRecording(r => { r.missing.twelve.registered.stationCount = 12 }), /unmet requests/)
  assert.throws(() => withRecording(r => { r.printing.used.jobsBefore = 1 }), /no job until one is sent/)
  assert.throws(() => withRecording(r => { r.pins.sources['companion/workspace.mjs'] = '0'.repeat(64) }), /changed after the recording/)
})

test('the replay retains changes in recorded facts and fingerprints the full recording', () => {
  const changed = withRecording(r => {
    r.capacity.five.photosKept = 8
    r.printing.retired.files.untouched = r.printing.retired.files.untouched.map(f => f.replace('ipp-job-1.png', 'another-document/ipp-job-1.png'))
  })
  assert.notEqual(changed.recordingDigest, lab.recordingDigest)
  assert.equal(changed.experiments.find(e => e.id === 'capacity').steps[1].photosKept, 8)
  assert.match(changed.experiments.find(e => e.id === 'printing').steps.at(-1).resources.at(-1).written[0], /another-document/)
})
