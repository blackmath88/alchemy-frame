import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

test('independent writers serialize conflicting captures and a fresh process serves retained bytes', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-processes-'))
  async function run(method, path, body) {
    const args = [
      fileURLToPath(new URL('./process-fixture.mjs', import.meta.url)),
      root,
      method,
      path,
    ]
    if (body) args.push(body.toString('base64'))
    const { stdout } = await promisify(execFile)(process.execPath, args)
    const result = JSON.parse(stdout)
    return { status: result.status, body: Buffer.from(result.body, 'base64') }
  }
  const a = Buffer.from('fixture A'),
    b = Buffer.from('fixture B')
  const responses = await Promise.all(
    [a, b].map(bytes => run('PUT', '/festival/photo/same', bytes)),
  )
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
  const winner = responses[0].status === 200 ? a : b
  const duplicates = await Promise.all(
    [1, 2].map(() => run('PUT', '/festival/photo/same', winner)),
  )
  assert.deepEqual(
    duplicates.map(r => r.status),
    [200, 200],
  )
  const claim = JSON.parse((await run('POST', '/festival/claim/same')).body)
  const result = await run('GET', claim.link)
  assert.equal(result.status, 200)
  assert.deepEqual(result.body, winner)
})
