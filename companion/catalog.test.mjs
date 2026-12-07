import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { Catalog } from './catalog.mjs'

test('festival grants, original bytes and moderation survive reopening the database', () => {
  let now = 0
  const event = 'festival'
  const scopes = new Map(
    ['A', 'B', 'C', 'D', 'E'].map(station => [
      station,
      { event, station, role: 'station' },
    ]),
  )
  scopes
    .set('op', { event, role: 'operator' })
    .set('screen', { event, role: 'display' })
  const root = mkdtempSync(join(tmpdir(), 'frame-test-'))
  const open = () => new Catalog(root, { scopes, clock: () => now })
  let app = open()
  const bytes = Buffer.from([0, 255, 22, 83])
  for (const station of 'ABCDE') app.save(station, event, 'first', bytes)
  app.save('E', event, 'first', bytes)
  assert.throws(
    () => app.save('E', event, 'first', Buffer.from('other')),
    /conflict/,
  )
  const claim = app.claim('E', event, 'first')
  assert.throws(() => app.moderate('A', event, 'E', 'first', true), /denied/)
  app.moderate('op', event, 'E', 'first', true)
  app.db.close()
  app = open()
  assert.equal(app.feed('screen', event).length, 1)
  app.moderate('op', event, 'E', 'first', false)
  assert.equal(app.feed('screen', event).length, 0)
  assert.deepEqual(app.retrieve(event, claim), bytes)
  assert.throws(() => app.retrieve('other', claim), /missing/)
  now = 300_000
  assert.throws(() => app.retrieve(event, claim), /missing/)
  const second = app.claim('E', event, 'first')
  app.revoke('op', event, second)
  assert.throws(() => app.retrieve(event, second), /missing/)
  app.db.close()
})
