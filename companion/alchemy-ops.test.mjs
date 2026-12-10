import { Effect } from 'effect'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  applyStack,
  ensureRetentionSentinel,
  introduceTestDrift,
  planStack,
  runWrongBindingCheck,
  verifyRetentionSentinel,
} from './alchemy-ops.mjs'

test('Native Alchemy Plan.make previews without applying, Apply.apply reconciles file-spool & virtual-ipp, detects/repairs drift, retains originals on release, and enforces wrong-binding', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-alchemy-ops-'))
  const opts = { stage: 'v2-test' }

  // 1. Plan preview MUST NOT create workspace directory or mutate disk
  const preview = await Effect.runPromise(
    planStack(root, { profile: 'birthday', printCapability: 'none' }, opts),
  )
  assert.equal(preview.source, 'native-alchemy-plan')
  assert.equal(preview.hasChanges, true)
  assert.deepEqual(
    preview.resources.map(r => [r.id, r.action]),
    [
      ['workspace', 'create'],
      ['catalog', 'create'],
    ],
  )
  assert.equal(existsSync(join(root, 'event')), false)

  // 2. First apply creates birthday workspace + catalog
  const firstApply = await Effect.runPromise(
    applyStack(root, { profile: 'birthday', printCapability: 'none' }, opts),
  )
  assert.deepEqual(firstApply.operations, ['register'])
  assert.equal(existsSync(join(root, 'event', 'catalog.sqlite')), true)
  assert.equal(
    await Effect.runPromise(ensureRetentionSentinel(root)),
    true,
  )

  // 3. Second apply is a true no-op
  const noopApply = await Effect.runPromise(
    applyStack(root, { profile: 'birthday', printCapability: 'none' }, opts),
  )
  assert.deepEqual(noopApply.operations, [])
  assert.equal(noopApply.plan.hasChanges, false)

  // 4. Scale shape: festival + file-spool
  const festApply = await Effect.runPromise(
    applyStack(
      root,
      { profile: 'festival', printCapability: 'file-spool', stationCount: 5 },
      opts,
    ),
  )
  assert.equal(festApply.outputs.printCapability, 'file-spool')
  assert.equal(festApply.plan.driftDetected, false)
  assert.ok(festApply.outputs.spool)
  assert.equal(existsSync(festApply.outputs.spool), true)

  // 5. Missing spool binding negative control
  const wrongBinding = await Effect.runPromise(
    runWrongBindingCheck(festApply.outputs.directory),
  )
  assert.equal(wrongBinding.outcome, 'denied')
  assert.equal(wrongBinding.error, 'wrong-binding')

  // 6. Switch print capability to virtual-ipp
  const ippApply = await Effect.runPromise(
    applyStack(
      root,
      { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
      opts,
    ),
  )
  assert.equal(ippApply.outputs.printCapability, 'virtual-ipp')
  assert.ok(ippApply.outputs.ippSpool)
  assert.equal(
    existsSync(join(ippApply.outputs.ippSpool, 'ipp-binding.json')),
    true,
  )

  // 7. Introduce owned drift, verify Plan.make detects it, then repair via Apply.apply
  await Effect.runPromise(introduceTestDrift(root))
  const driftPlan = await Effect.runPromise(
    planStack(
      root,
      { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
      opts,
    ),
  )
  assert.equal(driftPlan.driftDetected, true)
  const repairApply = await Effect.runPromise(
    applyStack(
      root,
      { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
      opts,
    ),
  )
  assert.deepEqual(repairApply.operations, ['register'])

  // 8. Release stack and verify retained original sentinel + owner marker
  const releaseApply = await Effect.runPromise(
    applyStack(
      root,
      { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
      { ...opts, enabled: false },
    ),
  )
  assert.deepEqual(releaseApply.operations, ['release'])
  const retention = await Effect.runPromise(verifyRetentionSentinel(root))
  assert.equal(retention.sentinelRetained, true)
  assert.equal(retention.ownerMarkerRetained, true)

  // 9. Re-apply cleanly re-adopts released workspace while preserving originals
  const readoptApply = await Effect.runPromise(
    applyStack(
      root,
      { profile: 'festival', printCapability: 'file-spool', stationCount: 5 },
      opts,
    ),
  )
  assert.deepEqual(readoptApply.operations, ['adopt', 'register'])
  const retentionAfterReadopt = await Effect.runPromise(
    verifyRetentionSentinel(root),
  )
  assert.equal(retentionAfterReadopt.sentinelRetained, true)

  // 10. Foreign directory with active profile.json from another owner is STILL refused
  const foreignRoot = mkdtempSync(join(tmpdir(), 'frame-foreign-ws-'))
  const foreignEvent = join(foreignRoot, 'event')
  mkdirSync(foreignEvent, { recursive: true })
  writeFileSync(join(foreignEvent, '.owner'), 'other-owner-instance')
  writeFileSync(join(foreignEvent, 'profile.json'), JSON.stringify({ profile: 'festival' }))
  await assert.rejects(
    () =>
      Effect.runPromise(
        applyStack(
          foreignRoot,
          { profile: 'festival', printCapability: 'none' },
          opts,
        ),
      ),
    /unowned workspace/,
  )
})
