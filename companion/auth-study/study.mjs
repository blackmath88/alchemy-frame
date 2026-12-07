import { BetterAuth } from '@alchemy.run/better-auth/BetterAuth'
import { Memory } from '@alchemy.run/better-auth/Memory'
import { Effect, Schema } from 'effect'
import { randomBytes } from 'node:crypto'

const prefix = '/api/frame/account-study'
const permissions = {
  host: ['manage-event', 'contribute', 'moderate', 'display', 'route-av'],
  guest: ['contribute'],
  moderator: ['moderate'],
  display: ['display'],
  'av-operator': ['route-av'],
}
const Membership = Schema.Struct({
  event: Schema.String,
  userId: Schema.String,
  role: Schema.Literals(['host', 'guest', 'moderator', 'display', 'av-operator']),
})
const Check = Schema.Struct({
  event: Schema.String,
  action: Schema.Literals(['manage-event', 'contribute', 'moderate', 'display', 'route-av']),
})
const result = (value, status = 200) =>
  Response.json(value, { status, headers: { 'cache-control': 'no-store' } })

// A disposable research service. Membership is assigned by the existing private
// Birthday operator, independently of registration or session creation.
export async function createAccountStudy(origin, eventExists) {
  const members = new Map()
  const service = await Effect.runPromise(
    BetterAuth({
      baseURL: origin,
      basePath: prefix + '/auth',
      secret: randomBytes(40).toString('base64url'),
      emailAndPassword: { enabled: true },
      telemetry: { enabled: false },
      migrate: false,
      advanced: {
        cookiePrefix: 'frame_birthday_study',
        defaultCookieAttributes: { path: prefix, sameSite: 'strict' },
      },
    }).pipe(Effect.provide(Memory())),
  )
  return async (request, birthdayOperator) => {
    const path = new URL(request.url).pathname.slice(prefix.length)
    if (
      ['/auth/sign-up/email', '/auth/sign-in/email', '/auth/sign-out', '/auth/get-session'].includes(
        path,
      )
    ) {
      return Effect.runPromise(
        Effect.scoped(Effect.flatMap(service.auth, auth => Effect.promise(() => auth.handler(request)))),
      )
    }
    if (request.method === 'POST' && path === '/members') {
      if (!birthdayOperator) return result({ code: 'HostRequired' }, 403)
      const body = await request.json().catch(() => null)
      if (!Schema.is(Membership)(body) || !eventExists(body.event))
        return result({ code: 'InvalidMembership' }, 400)
      members.set(JSON.stringify([body.event, body.userId]), body.role)
      return result({ event: body.event, role: body.role })
    }
    if (request.method === 'POST' && path === '/check') {
      const body = await request.json().catch(() => null)
      if (!Schema.is(Check)(body)) return result({ code: 'InvalidAction' }, 400)
      const session = await Effect.runPromise(Effect.scoped(service.getSession(request.headers)))
      if (!session) return result({ code: 'SessionRequired' }, 401)
      const role = members.get(JSON.stringify([body.event, session.user.id]))
      if (!role || !permissions[role].includes(body.action))
        return result({ code: 'PermissionDenied' }, 403)
      return result({ role, action: body.action, event: body.event })
    }
    return result({ code: 'UnknownRoute' }, 404)
  }
}
