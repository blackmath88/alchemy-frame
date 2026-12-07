import assert from 'node:assert/strict'
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Effect } from 'effect'
import { reconcileDisplay } from './display-binding.mjs'

test('native Alchemy prepares, repairs and releases a local approved-feed display binding', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-av-'))
  const file = join(root, 'display-binding', 'binding.json')
  const apply = (config) => Effect.runPromise(reconcileDisplay(root, config))
  const fit = { fit: 'fit', credentialRef: 'display/lakeside' }
  const fill = { ...fit, fit: 'fill' }
  const actions = []
  try {
    for (const config of [fit, fit, fill])
      actions.push((await apply(config))[0].action)
    writeFileSync(file, '{}')
    actions.push((await apply(fill))[0].action)
    assert.deepEqual(JSON.parse(readFileSync(file)), {
      source: '/festival/feed',
      ...fill,
    })
    actions.push((await apply(null))[0].action)
    assert.deepEqual(actions, ['create', 'noop', 'update', 'update', 'delete'])
    assert.equal(existsSync(file), false)
    console.log(
      JSON.stringify({
        resource: 'FRAME.ApprovedFeedDisplay',
        actions,
        released: true,
        deviceCommands: 0,
        mediaPublications: 0,
      }),
    )
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
