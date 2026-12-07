// Launches the loopback companion (default 127.0.0.1:41819) alongside the
// proxied Foldkit UI (default 127.0.0.1:41820) for local interactive testing.
// Stop cleanly with Ctrl-C (SIGINT / SIGTERM).
import { spawn } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const companionPort = process.env.FRAME_PORT || '41819'
const browserPort = process.env.FRAME_BROWSER_PORT || '41820'
const root = resolve(
  process.env.FRAME_ROOT || mkdtempSync(join(tmpdir(), 'frame-local-')),
)

const sharedEnv = {
  ...process.env,
  FRAME_ROOT: root,
  FRAME_PORT: companionPort,
  FRAME_BROWSER_PORT: browserPort,
  ALCHEMY_TELEMETRY_DISABLED: '1',
  DO_NOT_TRACK: '1',
}

console.log('Starting FRAME V2 local stack (loopback only)...')
console.log(`  Data root:     ${root}`)
console.log(`  Companion API: http://127.0.0.1:${companionPort}/`)
console.log(`  Foldkit UI:    http://127.0.0.1:${browserPort}/`)
console.log(
  `  Two clients:   http://127.0.0.1:${browserPort}/?mode=festival&view=booth&station=A`,
)
console.log(
  `                 http://127.0.0.1:${browserPort}/?mode=festival&view=stage`,
)
console.log('Press Ctrl-C to stop both processes cleanly.\n')

const companion = spawn(process.execPath, ['scripts/companion.mjs'], {
  env: sharedEnv,
  stdio: 'inherit',
})

const ui = spawn(
  process.platform === 'win32' ? 'npm.cmd' : 'npm',
  ['run', 'dev', '--prefix', 'browser'],
  {
    env: sharedEnv,
    stdio: 'inherit',
  },
)

let shuttingDown = false
function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
  companion.kill(signal)
  ui.kill(signal)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

companion.on('exit', code => {
  if (!shuttingDown) {
    shutdown('SIGTERM')
    process.exit(code ?? 0)
  }
})
ui.on('exit', code => {
  if (!shuttingDown) {
    shutdown('SIGTERM')
    process.exit(code ?? 0)
  }
})
