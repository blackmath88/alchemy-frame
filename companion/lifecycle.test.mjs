import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

test('native Alchemy reconciles configuration, repairs drift and releases registration', () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-alchemy-'))
  const output = execFileSync(
    process.execPath,
    [fileURLToPath(new URL('./lifecycle.mjs', import.meta.url))],
    {
      cwd: root,
      env: {
        PATH: process.env.PATH,
        HOME: root,
        ALCHEMY_TELEMETRY_DISABLED: '1',
      },
      encoding: 'utf8',
    },
  )
  const result = JSON.parse(output.trim().split('\n').at(-1))
  assert.ok(result.retained && result.outputConsumed)
  assert.match(output, /action: 'noop'/)
})
