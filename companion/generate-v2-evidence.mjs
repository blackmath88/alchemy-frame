import { Effect } from 'effect'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { runFiveAxisComparison } from './comparison.mjs'

process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
process.env.DO_NOT_TRACK = '1'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = resolve(here, '../evidence/v2')
mkdirSync(outDir, { recursive: true })

const { comparisonEnvelope, lifecycleEnvelope } = await Effect.runPromise(
  runFiveAxisComparison(),
)

const cmpPath = resolve(outDir, 'frame-v2-comparison.json')
const lifePath = resolve(outDir, 'lifecycle-receipt.json')

const cmpJson = JSON.stringify(comparisonEnvelope, null, 2) + '\n'
const lifeJson = JSON.stringify(lifecycleEnvelope, null, 2) + '\n'

// Sanity check: refuse to write any private host path into public evidence
for (const [name, text] of [
  ['frame-v2-comparison.json', cmpJson],
  ['lifecycle-receipt.json', lifeJson],
]) {
  if (/\/Users\/|\/home\/|\/var\/folders\//i.test(text)) {
    throw new Error(`Private host path detected in ${name}`)
  }
}

writeFileSync(cmpPath, cmpJson, 'utf8')
writeFileSync(lifePath, lifeJson, 'utf8')
console.log('Generated sanitized V2 evidence receipts in evidence/v2/')
