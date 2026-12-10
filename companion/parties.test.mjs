import { toWebHandler } from 'effect/http/HttpEffect'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'
import { syntheticPng } from './png.mjs'
import { defaultRecipe } from '../browser/src/core/party/recipe.ts'

test('party invitation expiry, revocation, event isolation, bounded uploads and exact catalog persistence', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-birthday-test-'))
  const origin = 'http://127.0.0.1:42388'
  const scopes = new Map([
    ['host', { event: 'birthday', role: 'operator' }],
    ['station', { event: 'birthday', role: 'station', station: 'A' }],
  ])
  let clock = Date.now(),
    catalog,
    handle
  const restart = () => {
    catalog?.db.close()
    catalog = new Catalog(root, { scopes, clock: () => clock })
    handle = toWebHandler(application(catalog, origin, { root }))
  }
  restart()
  const call = (method, path, key, body) =>
    handle(
      new Request(origin + '/api/frame/parties' + path, {
        method,
        headers: {
          authorization: 'Bearer ' + key,
          'content-type': Buffer.isBuffer(body) ? 'image/png' : 'application/json',
        },
        body: Buffer.isBuffer(body) ? body : body && JSON.stringify(body),
      }),
    )
  async function refusal(response, status, code) {
    const res = await response
    assert.equal(res.status, status)
    assert.equal((await res.json()).code, code)
  }
  async function link(role) {
    const res = await call('POST', '/birthday/links', 'host', { role })
    assert.equal(res.status, 201)
    const data = await res.json()
    return { ...data, secret: new URLSearchParams(new URL(data.url).hash.slice(1)).get('invite') }
  }
  try {
    const recipe = {
      ...defaultRecipe,
      guestCameras: true,
      sharedAlbum: true,
      photoWall: true,
      recurring: true,
    }
    await refusal(call('POST', '/birthday/links', 'host', { role: 'join' }), 403, 'Disabled')
    assert.equal((await call('PUT', '/birthday/recipe', 'host', { recipe })).status, 200)
    const guest = await link('join'),
      wall = await link('wall')
    const sibling = await (await call('POST', '/birthday/next', 'host', { name: 'Next year' })).json()
    const id = randomUUID(),
      bytes = syntheticPng(58, 2)
    const put = (key, value = bytes, event = 'birthday') =>
      call('PUT', '/' + event + '/contributions/' + id, key, value)
    await refusal(put(guest.secret, bytes, sibling.id), 403, 'WrongGrant')
    await refusal(put(wall.secret), 403, 'WrongGrant')
    await refusal(call('GET', '/birthday', guest.secret), 403, 'HostRequired')
    await refusal(call('PUT', '/birthday/recipe', guest.secret, { recipe }), 403, 'HostRequired')
    await refusal(put(guest.secret, Buffer.alloc(8_000_001)), 413, 'TooLarge')
    await refusal(put(guest.secret, Buffer.from('invalid')), 400, 'InvalidPhoto')
    const corrupted = Buffer.from(bytes)
    corrupted[corrupted.length - 1] ^= 1
    await refusal(put(guest.secret, corrupted), 400, 'InvalidPhoto')
    assert.equal((await put(guest.secret)).status, 200)
    const { id: photo } = await (await put(guest.secret)).json()
    await refusal(put(guest.secret, syntheticPng(15, 2)), 409, 'Conflict')
    await refusal(call('GET', '/birthday/photos/' + photo, guest.secret), 403, 'HostRequired')
    assert.deepEqual((await (await call('GET', '/birthday/wall', wall.secret)).json()).photos, [])
    await refusal(call('GET', '/birthday/wall/' + photo, wall.secret), 404, 'PhotoUnavailable')
    const claim = catalog.claim('station', 'birthday', photo)
    assert.deepEqual(catalog.retrieve('birthday', claim), bytes)
    assert.throws(() => catalog.retrieve('birthday', guest.secret))
    await refusal(put(claim), 403, 'WrongGrant')
    assert.equal(
      (await call('PUT', '/birthday/photos/' + photo, 'host', { approved: true })).status,
      200,
    )
    restart()
    assert.deepEqual(
      Buffer.from(await (await call('GET', '/birthday/wall/' + photo, wall.secret)).arrayBuffer()),
      bytes,
    )
    assert.deepEqual(
      Buffer.from(await (await call('GET', '/birthday/photos/' + photo, 'host')).arrayBuffer()),
      bytes,
    )
    assert.deepEqual((await (await call('GET', '/' + sibling.id, 'host')).json()).photos, [])
    await call('DELETE', '/birthday/links/' + guest.id, 'host')
    await refusal(put(guest.secret), 410, 'Revoked')
    const expiring = await link('join')
    clock = expiring.expires
    await refusal(put(expiring.secret), 410, 'Expired')
    const current = await link('join')
    await call('PUT', '/birthday/recipe', 'host', { recipe: { ...recipe, guestCameras: false } })
    await call('PUT', '/birthday/recipe', 'host', { recipe })
    await refusal(put(current.secret), 410, 'Revoked')

    const limited = await link('join')
    const upload = id => call('PUT', '/birthday/contributions/' + id, limited.secret, bytes)
    const first = randomUUID()
    assert.equal((await upload(first)).status, 200)
    for (let count = 1; count < 24; count++) assert.equal((await upload(first)).status, 200)
    await refusal(upload(first), 429, 'UploadRate')
    restart()
    await refusal(upload(first), 429, 'UploadRate')
    for (let count = 1; count < 200; count++) {
      if (count % 20 === 1) clock += 60_000
      assert.equal((await upload(randomUUID())).status, 200)
    }
    await refusal(upload(randomUUID()), 429, 'UploadQuota')
    assert.equal((await upload(first)).status, 200)
  } finally {
    catalog.db.close()
    rmSync(root, { recursive: true, force: true })
  }
})
