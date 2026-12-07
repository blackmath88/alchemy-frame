import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'

export const benchmarkPin = '59b99aef2137c5fc62385821043cc744f5fd4633'
export const benchmarkModule = stripTypeScriptTypes(
  readFileSync(new URL('../browser/src/core/image.ts', import.meta.url), 'utf8'),
)
