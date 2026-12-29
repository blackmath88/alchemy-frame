import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { Schema } from 'effect'
import { NativeEvidence, runNative05 } from './native05.mjs'

const read = (path) => readFileSync(new URL(path, import.meta.url))
const recorded = JSON.parse(read('../studies/frame-05/native.json'))

// The repository v1 envelope uses object, string, required and const.
function validate(schema, value) {
  if (schema.type) assert.equal(typeof value, schema.type)
  if (schema.type === 'object')
    assert.ok(value !== null && !Array.isArray(value))
  if ('const' in schema) assert.equal(value, schema.const)
  for (const key of schema.required ?? [])
    assert.ok(Object.hasOwn(value, key), key)
  for (const [key, spec] of Object.entries(schema.properties ?? {}))
    validate(spec, value[key])
}

test('FRAME 05 · native receipt satisfies v1, resolves source and input, excludes private fields', () => {
  validate(JSON.parse(read('../evidence/v1/schema.json')), recorded)
  Schema.decodeUnknownSync(NativeEvidence)(recorded)
  const hash = (path) =>
    createHash('sha256')
      .update(read('../' + path))
      .digest('hex')
  assert.equal(hash(recorded.pins.runner), recorded.pins.sourceSha256)
  assert.equal(hash(recorded.pins.input), recorded.pins.inputSha256)
  assert.doesNotMatch(
    JSON.stringify(recorded),
    /https?:|Bearer |"(?:grant|ticket|token|secret|uri|url|jobUri)"|\/tmp\/|\/home\/|\/Users\/|[a-f0-9]{8}-[a-f0-9]{4}-/i,
  )
})

test('FRAME 05 · fresh plan, apply, runtime and release reproduce the public receipt', async () => {
  const fresh = await runNative05()
  assert.deepEqual(JSON.parse(JSON.stringify(fresh)), recorded)
  const [one, five, back, printer, repair, release] = fresh.runs
  assert.deepEqual(five.outputs, one.outputs)
  assert.equal(five.config.stationCount, 5)
  assert.deepEqual(five.verified, 5)
  assert.equal(back.status.E, 403)
  assert.equal(release.retained, 7)
  assert.ok(
    printer.resources.some(
      (r) => r.id === 'virtual-ipp' && r.action === 'create',
    ),
  )
  assert.equal(fresh.print.jobState, 9)
  assert.equal(repair.driftDetected, true)
  assert.deepEqual(release.operations, ['release'])
  assert.equal(fresh.festival.close.retained, 5)
  assert.equal(fresh.festival.claimSurvivedReduction, true)
  assert.equal(fresh.comparison.samePhotosAndAccess, true)
})
