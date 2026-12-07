import { deploy } from 'alchemy/Deploy'
import { Context, Effect, Layer } from 'effect'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'

import { benchmarkPin } from './benchmark.mjs'
import { Catalog } from './catalog.mjs'
import { workspaceStack } from './workspace.mjs'

const root = resolve('.')
if (readdirSync(root).length)
  throw new Error('Lifecycle proof requires an empty temporary directory')
const operations = []
const apply = (profile, enabled = true) =>
  Effect.runPromise(
    deploy({
      stack: workspaceStack(root, profile, enabled, operations),
      stage: 'fixture',
    }),
  )
const first = await apply('birthday')
const catalog = new Catalog(first.directory)
catalog.db.close()
const sentinel = join(first.directory, 'originals', 'retention-test')
writeFileSync(sentinel, 'retained', { flag: 'wx' })
await apply('birthday')
assert.deepEqual(operations, ['register'])
const festival = await apply('festival')
const scopes = new Map([
  ['fixture', { event: 'festival', station: 'E', role: 'station' }],
])
function workflow(outputs) {
  const app = new Catalog(outputs.directory, { scopes, spool: outputs.spool })
  try {
    const digest = app.save(
      'fixture',
      'festival',
      'comparison',
      Buffer.from([0, 1, 2, 255]),
    )
    const result = app.print('fixture', 'festival', 'comparison')
    return { digest, ...result }
  } finally {
    app.db.close()
  }
}
const native = workflow(festival)
const Bindings = Context.Service('frame/Bindings')
const manualLayer = Layer.effect(
  Bindings,
  Effect.sync(() => {
    const directory = join(root, 'manual')
    const spool = join(directory, 'spool')
    mkdirSync(spool, { recursive: true })
    return { directory, spool }
  }),
)
const manual = await Effect.runPromise(
  Bindings.useSync(workflow).pipe(Effect.provide(manualLayer)),
)
assert.deepEqual(native, manual)
assert.throws(
  () => workflow({ ...festival, spool: undefined }),
  /wrong-binding/,
)
writeFileSync(join(first.directory, 'profile.json'), '{}')
await apply('festival')
await apply('festival', false)
assert.deepEqual(operations, ['register', 'register', 'register', 'release'])
assert.equal(readFileSync(sentinel, 'utf8'), 'retained')
console.log(
  JSON.stringify({
    operations,
    retained: true,
    outputConsumed: true,
    manuallyWiredOutcomeEqual: true,
    miswire: 'wrong-binding',
    evidence: {
      version: 1,
      specimen: 'frame',
      profile: 'festival',
      pins: {
        baseline: 'ca756b58ac7736b87361abf72db0d60c4d4d8412',
        gallery: '34879e9777aa580efa16e2479817196a2d183ba4',
        benchmark: benchmarkPin,
        alchemy: '2.0.0-beta.87',
        effect: '4.1.4',
      },
      owner: 'frame',
      authority: 'station-E',
      capability: 'print',
      implementation: 'file-spool',
      mode: 'native-local',
      plan: {
        resources: ['workspace', 'catalog', 'file-spool'],
        edges: [
          ['catalog', 'workspace'],
          ['file-spool', 'workspace'],
        ],
        outputs: {
          directory: 'event',
          spool: festival.spool
            .replace(root + '/', '')
            .replace(/spool-.+$/, 'spool-<instance>'),
        },
        provenance: 'workspaceStack declarations and resolved apply result',
      },
      runtime: {
        bindings: { print: 'unbound' },
        provenance: 'intentional override of resolved spool in lifecycle.mjs',
      },
      receipt: {
        operation: 'enqueue',
        outcome: 'denied',
        error: 'wrong-binding',
        provenance: 'Catalog.print threw during the miswire check',
      },
      comparison: {
        measured: true,
        manual,
        native,
        unit: 'one four-byte fixture capture and file-spool acceptance per topology',
      },
    },
  }),
)
