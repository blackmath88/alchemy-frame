import { Effect, Layer } from 'effect'
import * as HttpServer from 'effect/http/HttpServer'
import { randomBytes } from 'node:crypto'
import { mkdtempSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

import * as NodeHttpServer from '@effect/platform-node/NodeHttpServer'

import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'

const root = resolve(
  process.env.FRAME_ROOT || mkdtempSync(join(tmpdir(), 'frame-booth-')),
)
process.chdir(root)
const { deploy } = await import('alchemy/Deploy')
const { workspaceStack } = await import('./workspace.mjs')
const { directory, spool } = await Effect.runPromise(
  deploy({ stack: workspaceStack(root, 'festival'), stage: 'companion' }),
)
const port = 41819
const origin = 'http://127.0.0.1:' + port
const scopes = new Map()
const catalog = new Catalog(directory, { scopes, spool })
const links = []
for (const event of ['birthday', 'festival']) {
  for (const station of event === 'festival' ? 'ABCDE' : 'A')
    grant(event, 'station', station)
  grant(event, 'operator')
  grant(event, 'display')
}
function grant(event, role, station) {
  const key = randomBytes(32).toString('base64url')
  scopes.set(key, { event, role, station })
  links.push(
    [
      event,
      role,
      station ?? '',
      origin + '/' + event + '/' + role + '#' + key,
    ].join(' '),
  )
}
const server = HttpServer.serve(application(catalog, origin)).pipe(
  Layer.provide(
    NodeHttpServer.layer(
      () => {
        const listener = createServer()
        listener.once('listening', () => {
          console.log('Local operator links (private). Data directory:', root)
          console.log(links.join('\n'))
        })
        return listener
      },
      { host: '127.0.0.1', port },
    ),
  ),
  Layer.launch,
)
await Effect.runPromise(server)
