import { Effect } from 'effect'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

import { runFiveAxisComparison } from './comparison.mjs'

process.env.ALCHEMY_TELEMETRY_DISABLED = '1'
process.env.DO_NOT_TRACK = '1'

const outDir = process.argv[2] ? resolve(process.argv[2]) : mkdtempSync(join(tmpdir(), 'frame-native-evidence-'))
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

writeFileSync(cmpPath, cmpJson, { encoding: 'utf8', flag: 'wx' })
writeFileSync(lifePath, lifeJson, { encoding: 'utf8', flag: 'wx' })
console.log('Generated sanitized V2 evidence receipts in ' + outDir)
