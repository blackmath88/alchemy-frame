import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { usbFixture, nasFixture } from './mount-contract.mjs'

test('UDisks2 and SMB query contract fixtures select only the configured volume and share', () => {
  const directory = mkdtempSync(join(tmpdir(), 'frame-mount-'))
  const identity = 'frame-fixture'
  writeFileSync(join(directory, '.frame-volume'), identity)
  const device = {
    '/device/test': {
      'org.freedesktop.UDisks2.Block': { IdUUID: identity },
      'org.freedesktop.UDisks2.Filesystem': {
        MountPoints: [
          Array.from(Buffer.concat([Buffer.from(directory), Buffer.from([0])])),
        ],
      },
    },
  }
  assert.equal(
    usbFixture(device, { uuid: identity, directory }).resolve(),
    directory,
  )
  assert.throws(
    () => usbFixture(device, { uuid: 'other', directory }),
    /wrong volume/,
  )
  const remotePath = '/mnt/example/originals'
  const response = {
    jsonrpc: '2.0',
    id: 1,
    result: [{ name: identity, path: remotePath, enabled: true }],
  }
  assert.equal(
    nasFixture(response, { share: identity, remotePath, directory }).resolve(),
    directory,
  )
  assert.throws(
    () =>
      nasFixture(response, {
        share: identity,
        remotePath: '/different',
        directory,
      }),
    /wrong share/,
  )
})
