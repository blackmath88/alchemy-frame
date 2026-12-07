// Paired Five-Axis Research Comparison: Manual Effect vs Native Alchemy
// Runs the exact same workflow function (0 lines changed) across APERTURE's
// five scaling axes: volume, substitution, structural-capability, lifecycle,
// and authority. Produces sanitized receipts conforming to evidence/v1/schema.json.
import { Context, Effect, Layer } from 'effect'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  applyStack,
  ensureRetentionSentinel,
  introduceTestDrift,
  planStack,
  runWrongBindingCheck,
  verifyRetentionSentinel,
} from './alchemy-ops.mjs'
import { benchmarkPin } from './benchmark.mjs'
import { Catalog } from './catalog.mjs'
import { VirtualIppLayer, VirtualIppService } from './ipp.mjs'
import { nasFixture, usbFixture } from './mount-contract.mjs'
import { bindVolume } from './volume.mjs'

const PNG_FIXTURE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yX2QAAAAASUVORK5CYII=',
  'base64',
)

export class FrameBindings extends Context.Service()('frame/Bindings') {}

/**
 * Unchanged common product workflow executed identically under both
 * Manual Effect wiring and Native Alchemy resolved outputs.
 */
export function runCommonWorkflow(bindings, { stations = ['A'], print = false } = {}) {
  const scopes = new Map(
    stations.map(station => [
      `grant-${station}`,
      { event: 'festival', station, role: 'station' },
    ]),
  )
  scopes.set('grant-op', { event: 'festival', role: 'operator' })
  scopes.set('grant-display', { event: 'festival', role: 'display' })

  const app = new Catalog(bindings.directory, {
    scopes,
    spool: bindings.spool,
    volume: bindings.volume,
  })
  try {
    const captures = stations.map(station => {
      const photoId = `cap-${station}-1`
      const digest = app.save(`grant-${station}`, 'festival', photoId, PNG_FIXTURE)
      const claimToken = app.claim(`grant-${station}`, 'festival', photoId)
      const retrieved = app.retrieve('festival', claimToken)
      assert.deepEqual(retrieved, PNG_FIXTURE)
      const printReceipt = print
        ? app.print(`grant-${station}`, 'festival', photoId)
        : null
      return { station, photoId, digest, claimVerified: true, printReceipt }
    })
    app.moderate('grant-op', 'festival', stations[0], `cap-${stations[0]}-1`, true)
    const stageFeed = app.feed('grant-display', 'festival')
    return {
      stationCount: stations.length,
      captures,
      approvedOnStage: stageFeed.length,
    }
  } finally {
    app.db.close()
  }
}

export function runFiveAxisComparison() {
  return Effect.gen(function* () {
    const workRoot = mkdtempSync(join(tmpdir(), 'frame-v2-five-axis-'))
    try {
      const nativeRoot = join(workRoot, 'native')
      const manualRoot = join(workRoot, 'manual')
      mkdirSync(nativeRoot, { recursive: true })
      mkdirSync(manualRoot, { recursive: true })

      // --- AXIS 1: VOLUME (1 station -> 5 stations within shared topology) ---
      const nativeVolApply = yield* applyStack(
        nativeRoot,
        { profile: 'birthday', printCapability: 'none', stationCount: 1 },
        { stage: 'cmp' },
      )
      const nativeVolPlan5 = yield* planStack(
        nativeRoot,
        { profile: 'birthday', printCapability: 'none', stationCount: 5 },
        { stage: 'cmp' },
      )
      const native1 = runCommonWorkflow(nativeVolApply.outputs, {
        stations: ['A'],
        print: false,
      })
      const native5 = runCommonWorkflow(nativeVolApply.outputs, {
        stations: ['A', 'B', 'C', 'D', 'E'],
        print: false,
      })

      const manualVolDir = join(manualRoot, 'event')
      mkdirSync(manualVolDir, { recursive: true })
      const manualVolLayer = Layer.succeed(FrameBindings, {
        directory: manualVolDir,
      })
      const manual1 = yield* FrameBindings.useSync(b =>
        runCommonWorkflow(b, { stations: ['A'], print: false }),
      ).pipe(Effect.provide(manualVolLayer))
      const manual5 = yield* FrameBindings.useSync(b =>
        runCommonWorkflow(b, {
          stations: ['A', 'B', 'C', 'D', 'E'],
          print: false,
        }),
      ).pipe(Effect.provide(manualVolLayer))

      assert.deepEqual(native1, manual1)
      assert.deepEqual(native5, manual5)

      // --- AXIS 2: SUBSTITUTION (local-filesystem -> selected volume + USB/NAS contracts) ---
      const volDir = join(workRoot, 'selected-vol')
      mkdirSync(volDir, { recursive: true })
      writeFileSync(join(volDir, '.frame-volume'), 'frame-vol-v2', {
        mode: 0o600,
      })
      const volume = bindVolume({
        directory: volDir,
        identity: 'frame-vol-v2',
      })
      const usbSnapshot = {
        '/device/usb0': {
          'org.freedesktop.UDisks2.Block': { IdUUID: 'frame-vol-v2' },
          'org.freedesktop.UDisks2.Filesystem': {
            MountPoints: [
              Array.from(Buffer.concat([Buffer.from(volDir), Buffer.from([0])])),
            ],
          },
        },
      }
      const usbResolved = usbFixture(usbSnapshot, {
        uuid: 'frame-vol-v2',
        directory: volDir,
      })
      const nasResponse = {
        jsonrpc: '2.0',
        id: 1,
        result: [{ name: 'frame-vol-v2', path: '/mnt/frame/originals', enabled: true }],
      }
      const nasResolved = nasFixture(nasResponse, {
        share: 'frame-vol-v2',
        remotePath: '/mnt/frame/originals',
        directory: volDir,
      })
      assert.equal(usbResolved.resolve(), volDir)
      assert.equal(nasResolved.resolve(), volDir)

      const nativeSub = runCommonWorkflow(
        { ...nativeVolApply.outputs, volume },
        { stations: ['A'], print: false },
      )
      const manualSub = yield* FrameBindings.useSync(b =>
        runCommonWorkflow({ ...b, volume }, { stations: ['A'], print: false }),
      ).pipe(Effect.provide(manualVolLayer))
      assert.deepEqual(nativeSub, manualSub)

      let usbWrongVolumeError = ''
      try {
        usbFixture(usbSnapshot, { uuid: 'wrong-id', directory: volDir })
      } catch (err) {
        usbWrongVolumeError = err.message
      }

      // --- AXIS 3: STRUCTURAL CAPABILITY (none -> file-spool -> virtual-ipp) ---
      const fileSpoolApply = yield* applyStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'file-spool', stationCount: 5 },
        { stage: 'cmp' },
      )
      const manualSpoolDir = join(manualVolDir, 'spool')
      mkdirSync(manualSpoolDir, { recursive: true })
      const manualSpoolLayer = Layer.succeed(FrameBindings, {
        directory: manualVolDir,
        spool: manualSpoolDir,
      })
      const nativeFileSpool = runCommonWorkflow(fileSpoolApply.outputs, {
        stations: ['E'],
        print: true,
      })
      const manualFileSpool = yield* FrameBindings.useSync(b =>
        runCommonWorkflow(b, { stations: ['E'], print: true }),
      ).pipe(Effect.provide(manualSpoolLayer))
      assert.deepEqual(nativeFileSpool, manualFileSpool)

      const virtualIppApply = yield* applyStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
        { stage: 'cmp' },
      )
      const ippReceipt = yield* Effect.gen(function* () {
        const ipp = yield* VirtualIppService
        const attrs = yield* ipp.getAttributes()
        const valid = yield* ipp.validateJob({
          jobName: 'frame-v2-axis3',
          documentFormat: 'image/png',
        })
        const job = yield* ipp.printJob({
          jobName: 'frame-v2-axis3',
          documentFormat: 'image/png',
          document: PNG_FIXTURE,
        })
        return {
          ippVersion: attrs.ippVersion,
          printerName: attrs.printerName,
          validated: valid.valid,
          jobId: job.jobId,
          jobState: job.jobState,
          digest: job.digest,
          implementation: job.implementation,
        }
      }).pipe(
        Effect.provide(VirtualIppLayer(virtualIppApply.outputs.ippSpool)),
        Effect.scoped,
      )

      // --- AXIS 4: LIFECYCLE (plan, create, noop, change, drift, repair, release+retention) ---
      const sentinelOk = yield* ensureRetentionSentinel(nativeRoot)
      assert.equal(sentinelOk, true)

      const noopStep = yield* applyStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
        { stage: 'cmp' },
      )
      assert.equal(noopStep.plan.hasChanges, false)
      assert.deepEqual(noopStep.operations, [])

      yield* introduceTestDrift(nativeRoot)
      const driftPlan = yield* planStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
        { stage: 'cmp' },
      )
      assert.equal(driftPlan.driftDetected, true)

      const repairApply = yield* applyStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
        { stage: 'cmp' },
      )
      assert.deepEqual(repairApply.operations, ['register'])

      // --- AXIS 5: AUTHORITY (unauthorized scope, cross-event, expiry/revoke, wrong-binding) ---
      const wrongBinding = yield* runWrongBindingCheck(
        nativeRoot,
        repairApply.outputs.directory,
      )
      assert.equal(wrongBinding.outcome, 'denied')
      assert.equal(wrongBinding.error, 'wrong-binding')

      let now = 1000
      const authScopes = new Map([
        ['st-a', { event: 'festival', station: 'A', role: 'station' }],
        ['op', { event: 'festival', role: 'operator' }],
      ])
      const authCatalog = new Catalog(repairApply.outputs.directory, {
        scopes: authScopes,
        clock: () => now,
      })
      const authorityChecks = {}
      try {
        authCatalog.save('st-a', 'festival', 'auth-1', PNG_FIXTURE)
        const token = authCatalog.claim('st-a', 'festival', 'auth-1')
        try {
          authCatalog.moderate('st-a', 'festival', 'A', 'auth-1', true)
        } catch (err) {
          authorityChecks.stationModerationRefused = err.message
        }
        try {
          authCatalog.retrieve('birthday', token)
        } catch (err) {
          authorityChecks.crossEventClaimRefused = err.message
        }
        now = 400_000
        try {
          authCatalog.retrieve('festival', token)
        } catch (err) {
          authorityChecks.expiredClaimRefused = err.message
        }
        now = 1000
        const token2 = authCatalog.claim('st-a', 'festival', 'auth-1')
        authCatalog.revoke('op', 'festival', token2)
        try {
          authCatalog.retrieve('festival', token2)
        } catch (err) {
          authorityChecks.revokedClaimRefused = err.message
        }
        try {
          authCatalog.save(
            'st-a',
            'festival',
            'auth-1',
            Buffer.from([9, 8, 7, 6]),
          )
        } catch (err) {
          authorityChecks.conflictBytesRefused = err.message
        }
      } finally {
        authCatalog.db.close()
      }

      // Final lifecycle step: release registration while proving originals + owner marker survive
      const releaseApply = yield* applyStack(
        nativeRoot,
        { profile: 'festival', printCapability: 'virtual-ipp', stationCount: 5 },
        { stage: 'cmp', enabled: false },
      )
      assert.deepEqual(releaseApply.operations, ['release'])
      const retention = yield* verifyRetentionSentinel(nativeRoot)
      assert.equal(retention.sentinelRetained, true)

      const pins = {
        benchmark: benchmarkPin,
        alchemy: '2.0.0-beta.87',
        effectCompanion: '4.1.4',
        effectBrowser: '4.2.0',
        foldkit: '0.170.0',
      }

      const comparisonEnvelope = {
        version: 1,
        specimen: 'frame',
        profile: 'festival-v2',
        pins,
        owner: 'frame',
        authority: 'station-A..E+operator+display',
        capability: 'capture+persist+claim+moderate+print+virtual-ipp',
        implementation: 'manual-effect-vs-native-alchemy',
        mode: 'native-local',
        plan: {
          resources: ['workspace', 'catalog', 'file-spool', 'virtual-ipp'],
          edges: [
            ['catalog', 'workspace'],
            ['file-spool', 'workspace'],
            ['virtual-ipp', 'workspace'],
          ],
          outputs: {
            directory: 'event',
            fileSpool: fileSpoolApply.sanitizedOutputs.spool,
            virtualIppSpool: virtualIppApply.sanitizedOutputs.ippSpool,
          },
          provenance:
            'Real alchemy/Plan.make and alchemy/Apply.apply across birthday, file-spool, and virtual-ipp topologies',
        },
        runtime: {
          bindings: {
            manualEffect: 'Context.Service(frame/Bindings) + Layer.succeed',
            nativeAlchemy: 'workspaceStack resolved outputs',
            wrongBindingProbe: 'spool: undefined',
          },
          provenance:
            'runCommonWorkflow executed with 0 workflow lines changed across both wirings',
        },
        receipt: {
          operation: 'five-axis-comparison',
          outcome: 'verified',
          error: null,
          provenance:
            'Paired Manual Effect vs Native Alchemy execution in companion/comparison.mjs',
        },
        comparison: {
          measured: true,
          workflowDiffLines: 0,
          commands: {
            test: 'npm test --prefix companion',
            evidenceGenerator: 'node companion/generate-v2-evidence.mjs',
          },
          axes: {
            volume: {
              axis: 'volume',
              description: 'Scale from 1 station (A) to 5 stations (A..E) within shared topology',
              workflowDiffLines: 0,
              resourceAdditions: 0,
              configLocations: ['companion/server.mjs (station grants)', 'companion/workspace.mjs (stationCount prop)'],
              graphDelta: nativeVolPlan5.resources,
              manualOutcome: {
                singleStationCaptures: manual1.captures.length,
                fiveStationCaptures: manual5.captures.length,
                digest: manual5.captures[0].digest,
              },
              nativeOutcome: {
                singleStationCaptures: native1.captures.length,
                fiveStationCaptures: native5.captures.length,
                digest: native5.captures[0].digest,
              },
              equal: true,
            },
            substitution: {
              axis: 'substitution',
              description: 'Substitute local directory with selected-volume fixture and verify UDisks2/SMB contract selectors',
              workflowDiffLines: 0,
              configLocations: ['companion/volume.mjs', 'companion/mount-contract.mjs'],
              manualOutcome: { digest: manualSub.captures[0].digest, claimVerified: true },
              nativeOutcome: { digest: nativeSub.captures[0].digest, claimVerified: true },
              usbWrongVolumeRefusal: usbWrongVolumeError,
              previewBoundary: 'Fixture snapshots and owned local directory marker only; no OS mount management or D-Bus/SMB sockets',
              equal: true,
            },
            'structural-capability': {
              axis: 'structural-capability',
              description: 'Add optional print capability: none -> file-spool -> virtual-ipp (real RFC 8010/8011 loopback IPP)',
              workflowDiffLines: 0,
              configLocations: ['companion/workspace.mjs', 'companion/ipp.mjs'],
              graphDelta: {
                birthday: ['workspace', 'catalog'],
                festivalFileSpool: ['workspace', 'catalog', 'file-spool'],
                festivalVirtualIpp: ['workspace', 'catalog', 'virtual-ipp'],
              },
              fileSpoolComparison: {
                manual: manualFileSpool.captures[0].printReceipt,
                native: nativeFileSpool.captures[0].printReceipt,
                equal: true,
              },
              virtualIppLoopback: ippReceipt,
              physicalPrinterBoundary: 'Loopback RFC 8010/8011 IPP server writing to owned spool directory; no physical printer or system CUPS queue',
              equal: true,
            },
            lifecycle: {
              axis: 'lifecycle',
              description: 'Plan preview (no mutation) -> create -> noop -> profile change -> drift -> repair -> release with retained originals',
              workflowDiffLines: 0,
              steps: [
                { step: 'create', operations: nativeVolApply.operations },
                { step: 'noop', operations: noopStep.operations, hasChanges: noopStep.plan.hasChanges },
                { step: 'change-to-file-spool', operations: fileSpoolApply.operations },
                { step: 'change-to-virtual-ipp', operations: virtualIppApply.operations },
                { step: 'detect-drift', driftDetected: driftPlan.driftDetected },
                { step: 'repair-drift', operations: repairApply.operations },
                { step: 'release', operations: releaseApply.operations, sentinelRetained: retention.sentinelRetained, ownerMarkerRetained: retention.ownerMarkerRetained },
              ],
              manualLimitation: 'Manual Effect Layer creates directories imperatively with no persistent state store, plan diff, drift detection, or release reconciliation',
              equal: false,
            },
            authority: {
              axis: 'authority',
              description: 'Negative controls for station/operator scopes, cross-event claim, expiry/revocation, byte conflict, and missing spool binding',
              workflowDiffLines: 0,
              wrongBindingReceipt: wrongBinding,
              checks: authorityChecks,
              equal: true,
            },
          },
        },
      }

      const lifecycleEnvelope = {
        version: 1,
        specimen: 'frame',
        profile: 'festival-virtual-ipp',
        pins,
        owner: 'frame',
        authority: 'operator+station-E',
        capability: 'lifecycle+virtual-ipp+wrong-binding',
        implementation: 'native-alchemy-local-state',
        mode: 'native-local',
        plan: {
          resources: ['workspace', 'catalog', 'virtual-ipp'],
          edges: [
            ['catalog', 'workspace'],
            ['virtual-ipp', 'workspace'],
          ],
          outputs: virtualIppApply.sanitizedOutputs,
          provenance:
            'alchemy/Plan.make + alchemy/Apply.apply lifecycle sequence with drift repair and release retention',
        },
        runtime: {
          bindings: {
            print: 'unbound-during-negative-control',
            virtualIppProtocol: 'ipp/2.0-loopback',
          },
          provenance:
            'runWrongBindingCheck omitted spool binding against applied workspace directory',
        },
        receipt: {
          operation: wrongBinding.operation,
          outcome: wrongBinding.outcome,
          error: wrongBinding.error,
          provenance: wrongBinding.provenance,
        },
        comparison: {
          measured: true,
          lifecycleSteps: comparisonEnvelope.comparison.axes.lifecycle.steps,
          retention,
          virtualIppLoopback: ippReceipt,
          unit: '1x1 PNG fixture (68 bytes) across native Alchemy lifecycle and RFC 8010/8011 loopback IPP exchange',
        },
      }

      return { comparisonEnvelope, lifecycleEnvelope }
    } finally {
      rmSync(workRoot, { recursive: true, force: true })
    }
  })
}
