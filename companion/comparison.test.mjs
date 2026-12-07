import { Effect } from 'effect'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import { runFiveAxisComparison } from './comparison.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const schema = JSON.parse(
  readFileSync(resolve(here, '../evidence/v1/schema.json'), 'utf8'),
)

function assertConformsToEvidenceSchema(doc, label) {
  for (const field of schema.required) {
    assert.ok(
      Object.hasOwn(doc, field),
      `${label} missing required schema field: ${field}`,
    )
  }
  assert.equal(doc.version, 1, `${label} version must be 1`)
  for (const field of schema.properties.plan.required) {
    assert.ok(
      Object.hasOwn(doc.plan, field),
      `${label}.plan missing required field: ${field}`,
    )
  }
  for (const field of schema.properties.runtime.required) {
    assert.ok(
      Object.hasOwn(doc.runtime, field),
      `${label}.runtime missing required field: ${field}`,
    )
  }
  for (const field of schema.properties.receipt.required) {
    assert.ok(
      Object.hasOwn(doc.receipt, field),
      `${label}.receipt missing required field: ${field}`,
    )
  }
  const serialized = JSON.stringify(doc)
  assert.equal(
    /\/Users\/|\/home\/|\/var\/folders\//i.test(serialized),
    false,
    `${label} must not contain private host paths`,
  )
}

test('Paired five-axis comparison runs Manual Effect vs Native Alchemy with 0 workflow diffs and conforms to evidence/v1/schema.json', async () => {
  const { comparisonEnvelope, lifecycleEnvelope } = await Effect.runPromise(
    runFiveAxisComparison(),
  )
  assertConformsToEvidenceSchema(comparisonEnvelope, 'frame-v2-comparison')
  assertConformsToEvidenceSchema(lifecycleEnvelope, 'lifecycle-receipt')

  const axes = comparisonEnvelope.comparison.axes
  assert.deepEqual(Object.keys(axes), [
    'volume',
    'substitution',
    'structural-capability',
    'lifecycle',
    'authority',
  ])
  assert.equal(comparisonEnvelope.comparison.workflowDiffLines, 0)
  assert.equal(axes.volume.equal, true)
  assert.equal(axes.substitution.equal, true)
  assert.equal(axes['structural-capability'].equal, true)
  assert.equal(axes['structural-capability'].virtualIppLoopback.jobId, 1)
  assert.equal(axes.authority.wrongBindingReceipt.error, 'wrong-binding')

  // Verify committed V2 evidence files on disk also conform
  for (const file of [
    '../evidence/v2/frame-v2-comparison.json',
    '../evidence/v2/lifecycle-receipt.json',
  ]) {
    const diskDoc = JSON.parse(readFileSync(resolve(here, file), 'utf8'))
    assertConformsToEvidenceSchema(diskDoc, file)
  }
})
