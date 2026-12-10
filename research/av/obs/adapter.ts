import { createHash, randomUUID } from 'node:crypto'
import { Effect, Redacted, Schema } from 'effect'

const Version = Schema.Struct({
  obsVersion: Schema.String,
  obsWebSocketVersion: Schema.String,
  rpcVersion: Schema.Number,
  availableRequests: Schema.Array(Schema.String),
  supportedImageFormats: Schema.Array(Schema.String),
  platform: Schema.String,
  platformDescription: Schema.String,
})
const Hello = Schema.Struct({
  rpcVersion: Schema.Number,
  authentication: Schema.Struct({
    salt: Schema.String,
    challenge: Schema.String,
  }),
})
export class ObsReadError extends Schema.TaggedError<ObsReadError>()(
  'ObsReadError',
  { reason: Schema.String },
) {}
const hash = (s: string) => createHash('sha256').update(s).digest('base64')

// Only an owned, authenticated loopback endpoint can be addressed. One request, one socket.
export function readVersion(port: number, password: Redacted.Redacted<string>) {
  return Effect.callback<typeof Version.Type, ObsReadError>((resume) => {
    if (!Number.isInteger(port) || port < 42300 || port > 65535) {
      resume(Effect.fail(new ObsReadError({ reason: 'Invalid study port' })))
      return
    }
    const ws = new WebSocket('ws://127.0.0.1:' + port, 'obswebsocket.json')
    const id = randomUUID()
    let phase: 'hello' | 'identifying' | 'reading' = 'hello'
    const timer = setTimeout(() => fail('Read timed out'), 5000)
    function close() {
      clearTimeout(timer)
      ws.onmessage = null
      ws.onclose = null
      ws.onerror = () => {}
      ws.close()
    }
    function fail(reason: string) {
      close()
      resume(Effect.fail(new ObsReadError({ reason })))
    }
    ws.onerror = () => fail('Connection failed')
    ws.onclose = (event) =>
      fail(event.code === 4009 ? 'Authentication failed' : 'Connection closed')
    ws.onmessage = ({ data }) => {
      try {
        const frame = JSON.parse(data)
        if (phase === 'hello' && frame.op === 0) {
          const hello = Schema.decodeUnknownSync(Hello)(frame.d)
          if (hello.rpcVersion < 1) throw Error()
          const { salt, challenge } = hello.authentication
          const authentication = hash(
            hash(Redacted.value(password) + salt) + challenge,
          )
          phase = 'identifying'
          ws.send(
            JSON.stringify({
              op: 1,
              d: { rpcVersion: 1, eventSubscriptions: 0, authentication },
            }),
          )
        } else if (
          phase === 'identifying' &&
          frame.op === 2 &&
          frame.d.negotiatedRpcVersion === 1
        ) {
          phase = 'reading'
          ws.send(
            JSON.stringify({
              op: 6,
              d: { requestType: 'GetVersion', requestId: id },
            }),
          )
        } else if (
          phase === 'reading' &&
          frame.op === 7 &&
          frame.d.requestId === id &&
          frame.d.requestType === 'GetVersion'
        ) {
          if (frame.d.requestStatus.result !== true)
            return fail('GetVersion refused')
          const version = Schema.decodeUnknownSync(Version)(
            frame.d.responseData,
          )
          close()
          resume(Effect.succeed(version))
        } else fail('Unexpected protocol frame')
      } catch {
        fail('Invalid protocol frame')
      }
    }
    return Effect.sync(close)
  })
}
