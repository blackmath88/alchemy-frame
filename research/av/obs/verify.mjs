import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { Effect, Redacted } from 'effect'
import { WebSocketServer } from 'ws'
import { readVersion } from './adapter.ts'

const password = randomBytes(32).toString('base64')
const fixture = {
  obsVersion: 'synthetic',
  obsWebSocketVersion: 'fixture',
  rpcVersion: 1,
  availableRequests: ['GetVersion'],
  supportedImageFormats: [],
  platform: 'fixture',
  platformDescription: 'Owned protocol peer',
}
const server = new WebSocketServer({ host: '127.0.0.1', port: 0 })
await once(server, 'listening')
const port = server.address().port
const requests = []
server.on('connection', (ws) => {
  const salt = randomBytes(16).toString('base64'),
    challenge = randomBytes(16).toString('base64')
  const hash = (s) => createHash('sha256').update(s).digest('base64')
  let identified = false
  ws.send(
    JSON.stringify({
      op: 0,
      d: {
        rpcVersion: 1,
        obsWebSocketVersion: 'fixture',
        authentication: { salt, challenge },
      },
    }),
  )
  ws.on('message', (bytes) => {
    const { op, d } = JSON.parse(bytes)
    if (op === 1 && !identified) {
      if (d.authentication !== hash(hash(password + salt) + challenge))
        return ws.close(4009)
      assert.equal(d.eventSubscriptions, 0)
      identified = true
      ws.send(JSON.stringify({ op: 2, d: { negotiatedRpcVersion: 1 } }))
    } else {
      assert.equal(identified, true)
      assert.equal(op, 6)
      assert.equal(d.requestType, 'GetVersion')
      requests.push(d.requestType)
      ws.send(
        JSON.stringify({
          op: 7,
          d: {
            ...d,
            requestStatus: { result: true, code: 100 },
            responseData: fixture,
          },
        }),
      )
    }
  })
})
const call = (key) => readVersion(port, Redacted.make(key))
try {
  assert.deepEqual(await Effect.runPromise(call(password)), fixture)
  assert.equal(
    (await Effect.runPromise(Effect.flip(call('invalid')))).reason,
    'Authentication failed',
  )
} finally {
  for (const ws of server.clients) ws.terminate()
  await new Promise((resolve) => server.close(resolve))
}
assert.deepEqual(requests, ['GetVersion'])
assert.equal(
  (await Effect.runPromise(Effect.flip(call(password)))).reason,
  'Connection failed',
)
console.log(
  JSON.stringify(
    {
      runtime: 'Authenticated synthetic OBS v5 WebSocket peer on loopback',
      protocolRevision: 'bbd1ef0af54598f3f9f105b2d1a79986afcfa910',
      requests,
      invalidCredential: 'Authentication failed',
      closedListener: 'Connection failed',
      obsStudio: false,
    },
    null,
    2,
  ),
)
