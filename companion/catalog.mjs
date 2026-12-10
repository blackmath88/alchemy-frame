import { Context, Effect, Layer } from 'effect'
import { createHash, randomBytes } from 'node:crypto'
import {
  linkSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import {
  AccessDeniedError,
  CaptureConflictError,
  DamagedOriginalError,
  InvalidUploadError,
  ResourceMissingError,
  UploadQuotaError,
  WrongBindingError,
} from './errors.mjs'

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const token = () => randomBytes(32).toString('base64url')

export function originalMetadata(bytes) {
  if (
    bytes.length >= 33 &&
    bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    bytes.toString('ascii', 12, 16) === 'IHDR'
  ) {
    return {
      mime: 'image/png',
      width: bytes.readUInt32BE(16),
      height: bytes.readUInt32BE(20),
      length: bytes.length,
    }
  }
  return {
    mime: 'application/octet-stream',
    width: null,
    height: null,
    length: bytes.length,
  }
}

export class Catalog {
  constructor(root, { clock = Date.now, scopes, spool, volume } = {}) {
    this.clock = clock
    this.spool = spool
    this.scopes = scopes
    this.originalsRoot = root
    this.volume = volume
    mkdirSync(this.originals, { recursive: true })
    this.db = new DatabaseSync(join(root, 'catalog.sqlite'))
    this.db.exec(`
      PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS photos(event TEXT, station TEXT, id TEXT, digest TEXT NOT NULL,
        approved INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(event,station,id));
      CREATE TABLE IF NOT EXISTS capture_inputs(event TEXT, station TEXT, id TEXT, input TEXT NOT NULL,
        PRIMARY KEY(event,station,id));
      CREATE TABLE IF NOT EXISTS claims(secret TEXT PRIMARY KEY,event TEXT,station TEXT,id TEXT,expires INTEGER);
    `)
  }

  get originals() {
    return join(
      this.volume ? this.volume.resolve() : this.originalsRoot,
      'originals',
    )
  }

  authorize(secret, event, role) {
    const grant = this.scopes?.get(secret)
    if (!grant || grant.event !== event || grant.role !== role)
      throw new AccessDeniedError({ event, role })
    return grant
  }

  save(secret, event, id, bytes, captureInput, quota) {
    const { station } = this.authorize(secret, event, 'station')
    if (
      !/^[a-zA-Z0-9_-]{1,80}$/.test(id) ||
      !Buffer.isBuffer(bytes) ||
      !bytes.length ||
      bytes.length > 8_000_000
    )
      throw new InvalidUploadError({ reason: 'invalid id or byte length' })
    const digest = hash(bytes)
    const path = join(this.originals, digest)
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const previous = this.db
        .prepare(
          'SELECT digest FROM photos WHERE event=? AND station=? AND id=?',
        )
        .get(event, station, id)
      if (previous && previous.digest !== digest)
        throw new CaptureConflictError({ event, station, photoId: id })
      if (!previous && quota) {
        const { count } = this.db.prepare(
          'SELECT count(*) AS count FROM photos WHERE event=? AND station=? AND id GLOB ?',
        ).get(event, station, quota.prefix + '*')
        if (count >= quota.limit) throw new UploadQuotaError()
      }
      const temporary = join(this.originals, token())
      writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 })
      try {
        try {
          linkSync(temporary, path)
        } catch (error) {
          if (error.code !== 'EEXIST') throw error
        }
        if (hash(readFileSync(path)) !== digest)
          throw new DamagedOriginalError({ expectedDigest: digest })
      } finally {
        unlinkSync(temporary)
      }
      this.db
        .prepare(
          'INSERT OR IGNORE INTO photos(event,station,id,digest) VALUES(?,?,?,?)',
        )
        .run(event, station, id, digest)
      if (!previous && captureInput) {
        this.db.prepare('INSERT INTO capture_inputs VALUES(?,?,?,?)').run(event, station, id, captureInput)
      }
      this.db.exec('COMMIT')
      return digest
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  claim(secret, event, id) {
    const { station } = this.authorize(secret, event, 'station')
    const value = token()
    const result = this.db
      .prepare(
        'INSERT INTO claims SELECT ?,event,station,id,? FROM photos WHERE event=? AND station=? AND id=?',
      )
      .run(hash(value), this.clock() + 300_000, event, station, id)
    if (!result.changes)
      throw new ResourceMissingError({ resource: 'photo', detail: id })
    return value
  }

  claimExpiry(event, value) {
    return (
      this.db
        .prepare('SELECT expires FROM claims WHERE event=? AND secret=?')
        .get(event, hash(value))?.expires ?? 0
    )
  }

  retrieve(event, value) {
    const row = this.db
      .prepare(
        'SELECT digest FROM claims JOIN photos USING(event,station,id) WHERE secret=? AND event=? AND expires>?',
      )
      .get(hash(value), event, this.clock())
    if (!row) throw new ResourceMissingError({ resource: 'claim' })
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest)
      throw new DamagedOriginalError({ expectedDigest: row.digest })
    return bytes
  }

  print(secret, event, id) {
    const { station } = this.authorize(secret, event, 'station')
    if (!this.spool)
      throw new WrongBindingError({
        capability: 'print',
        detail: 'runtime spool binding absent',
      })
    const row = this.db
      .prepare('SELECT digest FROM photos WHERE event=? AND station=? AND id=?')
      .get(event, station, id)
    if (!row) throw new ResourceMissingError({ resource: 'photo', detail: id })
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest)
      throw new DamagedOriginalError({ expectedDigest: row.digest })
    const job = hash(JSON.stringify([event, station, id]))
    const target = join(this.spool, job + '.png')
    const temporary = join(this.spool, token())
    writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 })
    try {
      try {
        linkSync(temporary, target)
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
      }
      if (hash(readFileSync(target)) !== row.digest)
        throw new CaptureConflictError({ event, station, photoId: id })
    } finally {
      unlinkSync(temporary)
    }
    return { job, status: 'accepted', implementation: 'file-spool' }
  }

  revoke(secret, event, value) {
    this.authorize(secret, event, 'operator')
    this.db
      .prepare('DELETE FROM claims WHERE event=? AND secret=?')
      .run(event, hash(value))
  }

  clearClaims(event) {
    this.db.prepare('DELETE FROM claims WHERE event=?').run(event)
  }

  moderate(secret, event, station, id, approved) {
    this.authorize(secret, event, 'operator')
    const result = this.db
      .prepare(
        'UPDATE photos SET approved=? WHERE event=? AND station=? AND id=?',
      )
      .run(approved ? 1 : 0, event, station, id)
    if (!result.changes)
      throw new ResourceMissingError({ resource: 'photo', detail: id })
  }

  stagePhoto(secret, event, station, id) {
    this.authorize(secret, event, 'display')
    const row = this.db
      .prepare(
        'SELECT digest FROM photos WHERE event=? AND station=? AND id=? AND approved=1',
      )
      .get(event, station, id)
    if (!row)
      throw new ResourceMissingError({ resource: 'stage-photo', detail: id })
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest)
      throw new DamagedOriginalError({ expectedDigest: row.digest })
    return bytes
  }

  feed(secret, event) {
    this.authorize(secret, event, 'display')
    return this.db
      .prepare(
        'SELECT station,id,digest FROM photos WHERE event=? AND approved=1 ORDER BY station,id',
      )
      .all(event)
  }

  listPhotos(event, station, approvedOnly = false) {
    return this.db
      .prepare(
        'SELECT event,station,id,digest,approved,input FROM photos LEFT JOIN capture_inputs USING(event,station,id) WHERE event=? AND (? IS NULL OR station=?) AND (?=0 OR approved=1) ORDER BY station,id',
      )
      .all(event, station ?? null, station ?? null, Number(approvedOnly))
      .map(row => ({
        event: row.event,
        station: row.station,
        id: row.id,
        digest: row.digest,
        approved: Boolean(row.approved),
        ...(row.input ? {captureInput:row.input} : {}),
      }))
  }

  readOriginalBytes(event, station, id) {
    const row = this.db
      .prepare('SELECT digest FROM photos WHERE event=? AND station=? AND id=?')
      .get(event, station, id)
    if (!row) throw new ResourceMissingError({ resource: 'photo', detail: id })
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest)
      throw new DamagedOriginalError({ expectedDigest: row.digest })
    return { bytes, digest: row.digest }
  }
}

export class CatalogService extends Context.Service()('frame/Catalog') {}

export const CatalogLayer = catalog =>
  Layer.succeed(CatalogService, {
    instance: catalog,
    save: (secret, event, id, bytes) =>
      Effect.try(() => catalog.save(secret, event, id, bytes)),
    claim: (secret, event, id) =>
      Effect.try(() => catalog.claim(secret, event, id)),
    retrieve: (event, value) => Effect.try(() => catalog.retrieve(event, value)),
    print: (secret, event, id) =>
      Effect.try(() => catalog.print(secret, event, id)),
    moderate: (secret, event, station, id, approved) =>
      Effect.try(() => catalog.moderate(secret, event, station, id, approved)),
    revoke: (secret, event, value) =>
      Effect.try(() => catalog.revoke(secret, event, value)),
    feed: (secret, event) => Effect.try(() => catalog.feed(secret, event)),
    listPhotos: event => Effect.sync(() => catalog.listPhotos(event)),
  })
