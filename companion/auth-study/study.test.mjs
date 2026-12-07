import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createAccountStudy } from './study.mjs'

test('real Better Auth sessions require separate event memberships for all five roles', async () => {
  const origin = 'http://127.0.0.1:42360'
  const handle = await createAccountStudy(origin, event => event === 'birthday')
  const post = (path, body, cookie = '', operator = false) =>
    handle(
      new Request(origin + '/api/frame/account-study' + path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin, cookie },
        body: JSON.stringify(body),
      }),
      operator,
    )
  const body = { email: 'local@example.test', name: 'Local guest', password: randomUUID() }
  assert.equal((await post('/auth/sign-up/email', body)).status, 200)
  const signed = await post('/auth/sign-in/email', { email: body.email, password: body.password })
  assert.equal(signed.status, 200)
  const cookie = signed.headers
    .getSetCookie()
    .map(value => value.split(';')[0])
    .join('; ')
  const { user } = await signed.json()
  const check = (action, event = 'birthday', headers = cookie) =>
    post('/check', { action, event }, headers)
  assert.equal((await check('manage-event', 'birthday', '')).status, 401)
  assert.equal((await check('contribute')).status, 403)
  assert.equal(
    (await post('/members', { event: 'birthday', role: 'host', userId: user.id }, cookie)).status,
    403,
  )
  const actions = ['manage-event', 'contribute', 'moderate', 'display', 'route-av']
  for (const [i, role] of ['host', 'guest', 'moderator', 'display', 'av-operator'].entries()) {
    assert.equal(
      (await post('/members', { event: 'birthday', role, userId: user.id }, '', true)).status,
      200,
    )
    for (const [j, action] of actions.entries())
      assert.equal((await check(action)).status, role === 'host' || i === j ? 200 : 403)
    assert.equal((await check(actions[i], 'another-birthday')).status, 403)
  }
  assert.equal((await post('/auth/sign-out', {}, cookie)).status, 200)
  assert.equal((await check('route-av')).status, 401)
})
