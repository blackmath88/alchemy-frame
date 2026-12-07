import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Effect, Redacted } from 'effect'
import * as FetchHttpClient from 'effect/http/FetchHttpClient'
import { strict } from '@distilled.cloud/core/response-validation'
import './setup.mjs'
import { generate, sha } from './generate.mjs'
import { startRestSlice } from './runtime.mjs'
import { getSurfacesV1 } from './generated/companion.ts'
import { Connection } from './protocol.ts'

const service = await startRestSlice()
const observed = []
const execute = (transport, key) =>
  getSurfacesV1({}).pipe(
    Effect.provide(strict),
    Effect.provide(FetchHttpClient.layer),
    Effect.provideService(FetchHttpClient.Fetch, (url, init) =>
      transport(new Request(url, { ...init, redirect: 'error' })),
    ),
    Effect.provideService(Connection, {
      port: Number(new URL(service.origin).port),
      key: key ? Redacted.make(key) : undefined,
    }),
  )
const live = (key) =>
  execute(
    (request) =>
      fetch(request).then((response) => {
        observed.push(response.status)
        return response
      }),
    key,
  )
const failure = async (effect, expected) =>
  assert.equal((await Effect.runPromise(Effect.flip(effect)))._tag, expected)
const expected = {
  data: [
    {
      id: 'frame-demo',
      type: 'Synthetic inventory entry',
      integrationType: 'fixture',
      name: 'Rehearsal',
      displayName: 'Rehearsal (synthetic)',
      isConnected: false,
      size: null,
      brightness: null,
      page: null,
      groupId: 'frame-demo',
    },
  ],
  meta: { total: 1, offset: 0, limit: 1 },
}
let fullGeneration
const schema = readFileSync('openapi.json', 'utf8')
const generated = readFileSync('generated/companion.ts', 'utf8')
try {
  const spec = await (
    await fetch(service.origin + '/api/v2/openapi.json')
  ).json()
  assert.equal(JSON.stringify(spec, null, 2) + '\n', schema)
  for (let i = 0; i < 2; i++) assert.equal(generate(spec).code, generated)
  const full = generate(spec, true)
  assert.equal(generate(spec, true).code, full.code)
  fullGeneration = {
    operations: full.operations,
    sha256: sha(full.code),
    invoked: 0,
  }
  assert.deepEqual(
    await Effect.runPromise(
      execute(async (request) => {
        assert.equal(request.method, 'GET')
        assert.equal(new URL(request.url).pathname, '/api/v2/surfaces/v1')
        return Response.json(expected)
      }),
    ),
    expected,
  )
  await failure(
    execute(async () => Response.json({ wrong: true })),
    'InvalidResponse',
  )
  const reader = service.store.create('isolated reader', ['read'])
  const restricted = service.store.create('connection scope only', [
    'connections',
  ])
  assert.deepEqual(await Effect.runPromise(live(reader.token)), expected)
  await failure(live(), 'AuthenticationRequired')
  await failure(live(restricted.token), 'InsufficientScope')
  assert.equal(service.store.delete(reader.info.id), true)
  await failure(live(reader.token), 'AuthenticationRequired')
} finally {
  await service.close()
}
await failure(live(), 'HttpClientError')
assert.deepEqual(observed, [200, 401, 403, 401])
console.log(
  JSON.stringify(
    {
      runtime:
        'Pinned 5.1.4 REST router and token store, in-memory key table, one disconnected synthetic inventory row',
      specSource: 'GET /api/v2/openapi.json',
      specSha256: sha(schema),
      sdkSha256: sha(generated),
      generations: 2,
      generatedOperations: 1,
      fullSchemaGeneration: fullGeneration,
      operation: 'GET /api/v2/surfaces/v1',
      fixture: { success: true, malformedReply: 'InvalidResponse' },
      live: {
        response: expected,
        reader: 200,
        missing: 401,
        insufficient: 403,
        revoked: 401,
        afterClose: 'HttpClientError',
      },
    },
    null,
    2,
  ),
)
