import assert from 'node:assert/strict'
import test from 'node:test'

import {
  apply,
  checked,
  fresh,
  redeem,
  type Input,
} from '../src/frame/domain.ts'
test('capture identity, invalid storage, old generations and revoked claims', () => {
  let a = fresh()
  const capture: Input = {
    action: 'capture',
    role: 'station',
    station: 'A',
    seq: 1,
    epoch: a.epoch,
  }
  a = apply(a, 'test', capture)
  const original = a.photos[0]
  apply(a, 'test', capture)
  assert.equal(a.photos.length, 1)
  assert.throws(
    () => apply(a, 'test', { ...capture, action: 'conflict' }),
    /Conflicting/,
  )
  assert.deepEqual(redeem(a, original.ticket).bytes, original.bytes)
  apply(a, 'test', {
    ...capture,
    role: 'reviewer',
    action: 'revoke',
    id: original.id,
  })
  assert.throws(() => redeem(a, original.ticket), /Ticket unavailable/)
  const next = apply(a, 'test', {
    ...capture,
    role: 'reviewer',
    action: 'reset',
  })
  assert.throws(() => apply(next, 'test', capture), /Session retired/)
  original.bytes[0] = 0
  assert.throws(() => checked(a), /Invalid stored/)
})
