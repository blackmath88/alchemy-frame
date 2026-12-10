import { Data, Effect, Schema, Stream } from 'effect'
import * as Response from 'effect/http/HttpServerResponse'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { defaultRecipe, eventRecipeSchema, needsCatalog } from '../browser/src/core/party/recipe.ts'
import { planStack } from './alchemy-ops.mjs'
import { Contributions, PhotoWall, partyLayer, withCatalogRole } from './party-capabilities.mjs'
import { isCapturePng } from './png.mjs'

const Recipe = eventRecipeSchema(Schema)
const RecipeBody = Schema.Struct({ recipe: Recipe })
const NameBody = Schema.Struct({ name: Schema.String })
const LinkBody = Schema.Struct({ role: Schema.Literals(['join', 'wall']) })
const Approval = Schema.Struct({ approved: Schema.Boolean })
const digest = secret =>
  createHash('sha256')
    .update(secret ?? '')
    .digest('hex')
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const uploadLimit = 8_000_000
const attemptsPerMinute = 24
const photosPerInvitation = 200
class PartyFailure extends Data.TaggedError('PartyFailure') {}
const fail = (code, status, error) => new PartyFailure({ code, status, error })

export function boundedBytes(req, limit) {
  return Effect.gen(function* () {
    if (Number(req.headers['content-length']) > limit)
      return yield* Effect.fail(fail('TooLarge', 413, 'Upload exceeds the byte limit.'))
    const chunks = []
    let size = 0
    yield* Stream.runForEach(req.stream, chunk => {
      size += chunk.length
      if (size > limit) return Effect.fail(fail('TooLarge', 413, 'Upload exceeds the byte limit.'))
      chunks.push(chunk)
      return Effect.void
    })
    return Buffer.concat(chunks, size)
  })
}
function decode(req, schema) {
  return boundedBytes(req, 2048).pipe(
    Effect.flatMap(bytes =>
      Effect.try({
        try: () => Schema.decodeUnknownSync(schema)(JSON.parse(bytes.toString())),
        catch: () => fail('InvalidRequest', 400, 'Invalid party settings.'),
      }),
    ),
  )
}

export function birthdayRoutes(catalog, runtime, origin, qrDataUrl) {
  const db = catalog.db
  db.exec(`
    CREATE TABLE IF NOT EXISTS birthday_events(id TEXT PRIMARY KEY, name TEXT NOT NULL, recipe TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS birthday_links(id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL,
      event TEXT NOT NULL, role TEXT NOT NULL, expires INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS birthday_upload_rate(link TEXT PRIMARY KEY, minute INTEGER NOT NULL,
      attempts INTEGER NOT NULL);
  `)
  const admitUpload = db.prepare(`
    INSERT INTO birthday_upload_rate VALUES(?,?,1)
    ON CONFLICT(link) DO UPDATE SET minute=excluded.minute,
      attempts=CASE WHEN minute=excluded.minute THEN attempts+1 ELSE 1 END
    WHERE minute<>excluded.minute OR attempts<?
  `)
  db.prepare('INSERT OR IGNORE INTO birthday_events VALUES(?,?,?)').run(
    'birthday',
    'Leni’s birthday',
    JSON.stringify(defaultRecipe),
  )
  const lookup = id => {
    const row = db.prepare('SELECT * FROM birthday_events WHERE id=?').get(id)
    return row && { ...row, recipe: Schema.decodeUnknownSync(Recipe)(JSON.parse(row.recipe)) }
  }
  const checkLink = (key, event, role) => {
    const link = db.prepare('SELECT * FROM birthday_links WHERE digest=?').get(digest(key))
    if (!link || link.event !== event || link.role !== role)
      throw fail('WrongGrant', 403, 'This link does not allow that action here.')
    if (link.revoked) throw fail('Revoked', 410, 'The host closed this link.')
    if (link.expires <= catalog.clock()) throw fail('Expired', 410, 'This link has expired.')
    const recipe = lookup(event)?.recipe
    if (!recipe || !(role === 'join' ? recipe.guestCameras : recipe.photoWall))
      throw fail('Disabled', 403, 'This feature is switched off.')
    return link
  }
  return ({ req, parts, secret, headers, json }) =>
    Effect.gen(function* () {
      const [, , , event, action, id] = parts
      const requireHost = () => {
        const host = catalog.scopes.get(secret)
        if (host?.event !== 'birthday' || host.role !== 'operator')
          throw fail('HostRequired', 403, 'Open the private Birthday host link.')
      }
      if (action === 'invitation' && req.method === 'GET' && parts.length === 5) {
        const link = checkLink(secret, event, 'join')
        return json({ name: lookup(event).name, expires: link.expires })
      }
      const image = bytes => Response.uint8Array(bytes, { contentType: 'image/png', headers })
      if (['contributions', 'captures'].includes(action) && req.method === 'PUT' && parts.length === 6) {
        const link = action === 'contributions' ? checkLink(secret, event, 'join') : undefined
        if (!link) {
          requireHost()
          if (!lookup(event)) throw fail('UnknownEvent', 404, 'Birthday not found.')
        }
        if (!uuid.test(id) || req.headers['content-type'] !== 'image/png')
          throw fail('InvalidPhoto', 400, 'A PNG capture and photo ID are required.')
        if (link && !admitUpload.run(link.id, Math.floor(catalog.clock() / 60_000), attemptsPerMinute).changes)
          throw fail('UploadRate', 429, 'This invitation reached its upload rate. Try again in a minute.')
        const bytes = yield* boundedBytes(req, uploadLimit)
        if (link) checkLink(secret, event, 'join')
        else requireHost()
        if (!isCapturePng(bytes))
          throw fail('InvalidPhoto', 400, 'Choose a camera PNG up to 32 megapixels.')
        const prefix = link ? 'guest_' + link.id + '_' : 'host_'
        const photoId = prefix + id
        const input = req.headers['x-frame-input'] === 'local-replay' ? 'local-replay' : 'webcam'
        const hash = link
          ? yield* Effect.flatMap(Contributions, service => service.save(photoId, bytes, input, {
              prefix, limit: photosPerInvitation,
            })).pipe(
              Effect.provide(partyLayer(catalog, event, lookup(event).recipe)),
            )
          : withCatalogRole(catalog, event, 'station', key =>
              catalog.save(key, event, photoId, bytes, input),
            )
        return json({ id: photoId, digest: hash, length: bytes.length })
      }
      if (action === 'wall' && req.method === 'GET' && parts.length <= 6) {
        checkLink(secret, event, 'wall')
        const party = lookup(event)
        return yield* Effect.flatMap(PhotoWall, wall =>
          id
            ? wall.image(id).pipe(Effect.map(image))
            : wall.list().pipe(Effect.map(photos => json({ name: party.name, photos }))),
        ).pipe(Effect.provide(partyLayer(catalog, event, party.recipe)))
      }
      requireHost()
      if (req.method === 'GET' && !event)
        return json({ events: db.prepare('SELECT id,name FROM birthday_events ORDER BY rowid').all() })
      const party = lookup(event)
      if (!party) throw fail('UnknownEvent', 404, 'Birthday not found.')
      if (action === 'next' && req.method === 'POST' && !id) {
        if (!party.recipe.recurring) throw fail('Disabled', 403, 'Enable recurring birthdays first.')
        const { name } = yield* decode(req, NameBody)
        if (!name.trim() || name.length > 80)
          throw fail('InvalidName', 400, 'Choose a name up to 80 characters.')
        const next = randomUUID()
        db.prepare('INSERT INTO birthday_events VALUES(?,?,?)').run(
          next,
          name.trim(),
          JSON.stringify(party.recipe),
        )
        return json({ id: next }, 201)
      }
      if (!action && req.method === 'GET')
        return json({
          ...party,
          photos: catalog.listPhotos(event, 'A'),
          links: db
            .prepare(
              'SELECT id,role,expires FROM birthday_links WHERE event=? AND revoked=0 AND expires>?',
            )
            .all(event, catalog.clock()),
        })
      if (action === 'recipe' && !id && req.method === 'PUT') {
        const { recipe } = yield* decode(req, RecipeBody)
        db.exec('BEGIN IMMEDIATE')
        try {
          db.prepare('UPDATE birthday_events SET recipe=? WHERE id=?').run(JSON.stringify(recipe), event)
          for (const [enabled, role] of [
            [recipe.guestCameras, 'join'],
            [recipe.photoWall, 'wall'],
          ]) {
            if (!enabled)
              db.prepare('UPDATE birthday_links SET revoked=1 WHERE event=? AND role=?').run(event, role)
          }
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
        return json({ recipe })
      }
      if (action === 'plan' && !id && req.method === 'POST') {
        const { recipe } = yield* decode(req, RecipeBody)
        if (!needsCatalog(recipe))
          return json({ resources: [], source: 'browser-only', detail: 'No shared services requested.' })
        return json(
          yield* planStack(
            runtime.root,
            { profile: 'birthday', printCapability: 'none', qrClaim: false, stationCount: 1 },
            { stage: 'birthday-recipe-preview' },
          ),
        )
      }
      if (action === 'links' && req.method === 'POST' && !id) {
        const { role } = yield* decode(req, LinkBody)
        if (!(role === 'join' ? party.recipe.guestCameras : party.recipe.photoWall))
          throw fail('Disabled', 403, 'Enable this capability first.')
        const value = randomBytes(32).toString('base64url'),
          linkId = randomBytes(10).toString('hex')
        const expires = catalog.clock() + 4 * 3600_000
        db.prepare('INSERT INTO birthday_links(id,digest,event,role,expires) VALUES(?,?,?,?,?)').run(
          linkId,
          digest(value),
          event,
          role,
          expires,
        )
        const url = new URL('/', origin)
        url.search = new URLSearchParams({ party: role, event }).toString()
        url.hash = 'invite=' + value
        return json({ id: linkId, role, expires, url: url.href, qr: qrDataUrl(url.href) }, 201)
      }
      if (action === 'links' && id && req.method === 'DELETE') {
        db.prepare('UPDATE birthday_links SET revoked=1 WHERE event=? AND id=?').run(event, id)
        return json({ revoked: true })
      }
      if (action === 'photos' && id && req.method === 'GET')
        return image(catalog.readOriginalBytes(event, 'A', id).bytes)
      if (action === 'photos' && id && req.method === 'PUT') {
        if (!party.recipe.photoWall) throw fail('Disabled', 403, 'Enable the photo wall first.')
        const { approved } = yield* decode(req, Approval)
        yield* Effect.flatMap(PhotoWall, wall => wall.moderate(id, approved)).pipe(
          Effect.provide(partyLayer(catalog, event, party.recipe)),
        )
        return json({ approved })
      }
      return json({ code: 'UnknownRoute', error: 'Unknown party action.' }, 404)
    }).pipe(
      Effect.catchCause(cause => {
        // Generator exceptions are defects; expected storage and scope errors still
        // have explicit wire variants. Never send paths or credentials to clients.
        const err = cause.reasons.map(r => r.error ?? r.defect).find(Boolean)
        if (err instanceof PartyFailure)
          return Effect.succeed(json({ code: err.code, error: err.error }, err.status))
        if (err?._tag === 'CaptureConflictError')
          return Effect.succeed(
            json({ code: 'Conflict', error: 'This capture ID already holds different bytes.' }, 409),
          )
        if (err?._tag === 'UploadQuotaError')
          return Effect.succeed(json({ code: 'UploadQuota', error: 'This invitation has reached its photo limit.' }, 429))
        if (err?._tag === 'ResourceMissingError')
          return Effect.succeed(json({ code: 'PhotoUnavailable', error: 'Photo unavailable.' }, 404))
        return Effect.succeed(
          json({ code: 'PartyUnavailable', error: 'Party service unavailable.' }, 500),
        )
      }),
    )
}
