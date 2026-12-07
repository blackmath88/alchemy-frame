import assert from 'node:assert/strict'
import {
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  renameSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { Catalog } from './catalog.mjs'
import { bindVolume } from './volume.mjs'

test('selected filesystem fixture disconnect and identity mismatch refuse writes', () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-volume-')),
    directory = join(root, 'mounted')
  mkdirSync(directory)
  writeFileSync(join(directory, '.frame-volume'), 'fixture-A')
  const volume = bindVolume({ directory, identity: 'fixture-A' })
  const app = new Catalog(root, {
    volume,
    scopes: new Map([
      ['key', { role: 'station', station: 'A', event: 'birthday' }],
    ]),
  })
  app.save('key', 'birthday', 'retained', Buffer.from('original'))
  const claim = app.claim('key', 'birthday', 'retained')
  renameSync(directory, join(root, 'unplugged'))
  assert.throws(
    () => app.save('key', 'birthday', 'next', Buffer.from('next')),
    /ENOENT/,
  )
  assert.equal(existsSync(join(root, 'originals')), false)
  renameSync(join(root, 'unplugged'), directory)
  writeFileSync(join(directory, '.frame-volume'), 'wrong')
  assert.throws(() => app.retrieve('birthday', claim), /wrong volume/)
  writeFileSync(join(directory, '.frame-volume'), 'fixture-A')
  assert.equal(app.retrieve('birthday', claim).toString(), 'original')
  app.db.close()
})
