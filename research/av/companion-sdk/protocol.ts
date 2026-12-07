import { makeRestProtocol } from '@distilled.cloud/core/protocol-rest'
import { Context, Effect, Redacted } from 'effect'
import type { HttpClient } from 'effect/http/HttpClient'
import type { HttpClientError } from 'effect/http/HttpClientError'

export class Connection extends Context.Service<
  Connection,
  {
    port: number
    key?: Redacted.Redacted<string>
  }
>()('frame/BitfocusLoopback') {}
export type CompanionOpContext = Connection | HttpClient
export type CompanionOpError =
  | HttpClientError
  | {
      _tag:
        | 'AuthenticationRequired'
        | 'InsufficientScope'
        | 'InvalidResponse'
        | 'UnsupportedOperation'
        | 'CompanionFailure'
    }

export const CompanionProtocol = makeRestProtocol<typeof Connection.Service>({
  credentials: Effect.map(Connection, (connection) => connection),
  baseUrl: ({ port }, target) => {
    if (
      !Number.isInteger(port) ||
      port < 42300 ||
      port > 65535 ||
      target.method !== 'GET' ||
      target.uri !== '/surfaces/v1'
    )
      throw { _tag: 'UnsupportedOperation' }
    return 'http://127.0.0.1:' + port + '/api/v2'
  },
  headers: ({ key }): Record<string, string> =>
    key ? { authorization: 'Bearer ' + Redacted.value(key) } : {},
  classifyError: ({ status }) =>
    status === 401
      ? { _tag: 'AuthenticationRequired' }
      : status === 403
        ? { _tag: 'InsufficientScope' }
        : { _tag: 'CompanionFailure' },
  unknownError: () => ({ _tag: 'CompanionFailure' }),
  parseError: () => ({ _tag: 'InvalidResponse' }),
})
