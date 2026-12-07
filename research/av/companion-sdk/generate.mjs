import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import {
  convertOpenApiToSmithy,
  NULLABLE_TRAIT,
} from './.sources/distilled/packages/dev/src/codegen/openapi.ts'
import { generateService } from './.sources/distilled/packages/dev/src/codegen/generator.ts'
import { startRestSlice } from './runtime.mjs'

export const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
export function generate(spec, all = false) {
  const path = '/surfaces/v1'
  const model = convertOpenApiToSmithy(
    all ? spec : { ...spec, paths: { [path]: { get: spec.paths[path].get } } },
    {
      namespace: 'bitfocus.companion',
      serviceName: 'Companion',
      operationNaming: 'as-is',
    },
  )
  const result = generateService(model, {
    nullableTrait: NULLABLE_TRAIT,
    unionStyle: 'untagged',
    schemaType: 'Codec',
    sourceNote: all
      ? 'Bitfocus Companion 5.1.4 full schema'
      : 'Bitfocus Companion 5.1.4 OpenAPI · GET /surfaces/v1',
    operationDecl: {
      contextType: 'CompanionOpContext',
      commonErrorType: 'CompanionOpError',
      serviceErrors: 'CompanionServiceErrors',
      protocol: 'CompanionProtocol',
      retry: 'Retry.Retry',
    },
  })
  return { ...result, code: result.code.trimEnd() + '\n' }
}
if (process.argv.includes('--write')) {
  const server = await startRestSlice()
  try {
    const response = await fetch(server.origin + '/api/v2/openapi.json')
    assert.equal(response.status, 200)
    const spec = await response.json()
    writeFileSync('openapi.json', JSON.stringify(spec, null, 2) + '\n')
    const result = generate(spec)
    assert.equal(result.operations, 1)
    writeFileSync('generated/companion.ts', result.code)
  } finally {
    await server.close()
  }
}
