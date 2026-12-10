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

test('v1 album migration retains the original bytes, ticket and epoch', () => {
  const album = fresh()
  apply(album, 'test', {
    action: 'capture',
    role: 'station',
    station: 'A',
    seq: 1,
    epoch: album.epoch,
  })
  const old = structuredClone(album)
  Object.assign(old, { version: 1 })
  const migrated = checked(old)
  assert.equal(migrated.version, 2)
  assert.equal(migrated.epoch, album.epoch)
  assert.deepEqual(
    redeem(migrated, album.photos[0].ticket).bytes,
    album.photos[0].bytes,
  )
})

test('folder export writes only to the selected handle and finishes before reporting success', async () => {
  const { exportOriginal } = await import('../src/frame/storage.ts')
  const saved: Uint8Array[] = []
  let selected = 0,
    closed = false
  const before = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      async showDirectoryPicker(options: object) {
        selected++
        assert.deepEqual(options, { mode: 'readwrite' })
        return {
          async getFileHandle(name: string) {
            assert.match(name, /^a_b-[-a-f0-9]+\.png$/)
            return {
              async createWritable() {
                return {
                  async write(value: Uint8Array) {
                    saved.push(value)
                  },
                  async close() {
                    closed = true
                  },
                }
              },
            }
          },
        }
      },
    },
  })
  try {
    await exportOriginal('a/b', 'data:image/png;base64,AQID')
    assert.equal(selected, 1)
    assert.equal(closed, true)
    assert.deepEqual(saved, [new Uint8Array([1, 2, 3])])
  } finally {
    if (before) Object.defineProperty(globalThis, 'window', before)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})

test('preparing an artist image does not spool a print or approve it for the stage', () => {
  const album = fresh()
  const operator = { role: 'reviewer', epoch: album.epoch, station: 'E' } as const
  apply(album, 'lakeside-practice', { ...operator, action: 'expand' })
  apply(album, 'lakeside-practice', { ...operator, action: 'capture', role: 'station' })
  const photo = album.photos[0]!
  const reviewedBytes = photo.bytes.slice()
  assert.throws(() => apply(album, 'lakeside-practice', { ...operator, action: 'approve', id: photo.id }), /processed artist/)
  apply(album, 'lakeside-practice', { ...operator, action: 'prepare-review', id: photo.id })
  assert.ok(photo.thumb?.byteLength)
  assert.equal(photo.printReceipt, undefined)
  assert.equal(photo.approved, false)
  assert.deepEqual(reviewedBytes, photo.bytes)
  apply(album, 'lakeside-practice', { ...operator, action: 'approve', id: photo.id })
  assert.equal(photo.approved, true)
})
