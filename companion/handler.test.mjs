import { toWebHandler } from 'effect/http/HttpEffect'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'

test('Web Request boundary enforces grants and delivers exactly the uploaded PNG', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-requests-')),
    spool = join(root, 'spool')
  mkdirSync(spool)
  const scopes = new Map([
    ['key', { event: 'festival', role: 'station', station: 'A' }],
  ])
  const origin = 'http://127.0.0.1:41819'
  let catalog, handler
  function start(binding) {
    catalog = new Catalog(root, { scopes, spool: binding })
    handler = toWebHandler(application(catalog, origin))
  }
  start(spool)
  const bytes = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+yX2QAAAAASUVORK5CYII=',
    'base64',
  )
  const call = (path, method = 'GET', key = '', body) =>
    handler(
      new Request(new URL(path, origin), {
        method,
        body,
        headers: {
          authorization: 'Bearer ' + key,
          ...(body ? { 'content-length': String(body.length) } : {}),
        },
      }),
    )
  assert.equal(
    (await call('/festival/photo/id', 'PUT', 'invalid', bytes)).status,
    403,
  )
  const uploads = await Promise.all(
    [1, 2].map(() => call('/festival/photo/id', 'PUT', 'key', bytes)),
  )
  assert.deepEqual(
    uploads.map(r => r.status),
    [200, 200],
  )
  const claim = await (await call('/festival/claim/id', 'POST', 'key')).json()
  assert.match(
    Buffer.from(claim.qr.split(',')[1], 'base64').toString(),
    /<path d="M/,
  )
  const first = await (await call('/festival/print/id', 'POST', 'key')).json()
  const retry = await (await call('/festival/print/id', 'POST', 'key')).json()
  assert.deepEqual(first, retry)
  assert.deepEqual(readFileSync(join(spool, first.job + '.png')), bytes)
  catalog.db.close()
  start(undefined)
  assert.equal((await call('/festival/print/id', 'POST', 'key')).status, 503)
  assert.deepEqual(
    Buffer.from(await (await call(claim.link)).arrayBuffer()),
    bytes,
  )
  assert.equal(
    (await call(claim.link.replace('festival', 'birthday'))).status,
    404,
  )
  catalog.db.close()
})
