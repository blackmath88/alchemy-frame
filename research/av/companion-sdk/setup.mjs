import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'

export const revisions = {
  distilled: [
    'alchemy-run/distilled',
    'fc948a0d9cc4912e8b029ced81f0531e545dbccc',
  ],
  companion: ['bitfocus/companion', '6b1f1ee943020e6730639dfa132c895604f4a288'],
}
for (const [name, [repo, sha]] of Object.entries(revisions)) {
  const path = '.sources/' + name
  const git = (...args) =>
    execFileSync('git', ['-C', path, ...args], { encoding: 'utf8' }).trim()
  if (!existsSync(path)) {
    mkdirSync(path, { recursive: true })
    git('init', '-q')
    git('fetch', '--depth=1', 'https://github.com/' + repo + '.git', sha)
    git('checkout', '-q', '--detach', 'FETCH_HEAD')
  }
  assert.equal(git('rev-parse', 'HEAD'), sha)
  assert.equal(git('status', '--porcelain'), '')
}
