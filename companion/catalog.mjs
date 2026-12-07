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

const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const token = () => randomBytes(32).toString('base64url')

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
      throw new Error('denied')
    return grant
  }

  save(secret, event, id, bytes) {
    const { station } = this.authorize(secret, event, 'station')
    if (
      !/^[a-zA-Z0-9_-]{1,80}$/.test(id) ||
      !Buffer.isBuffer(bytes) ||
      !bytes.length ||
      bytes.length > 8_000_000
    )
      throw new Error('invalid upload')
    const digest = hash(bytes)
    const path = join(this.originals, digest)
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const previous = this.db
        .prepare(
          'SELECT digest FROM photos WHERE event=? AND station=? AND id=?',
        )
        .get(event, station, id)
      if (previous && previous.digest !== digest) throw new Error('conflict')
      const temporary = join(this.originals, token())
      writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 })
      try {
        try {
          linkSync(temporary, path)
        } catch (error) {
          if (error.code !== 'EEXIST') throw error
        }
        if (hash(readFileSync(path)) !== digest)
          throw new Error('damaged original')
      } finally {
        unlinkSync(temporary)
      }
      this.db
        .prepare(
          'INSERT OR IGNORE INTO photos(event,station,id,digest) VALUES(?,?,?,?)',
        )
        .run(event, station, id, digest)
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
    if (!result.changes) throw new Error('missing')
    return value
  }

  retrieve(event, value) {
    const row = this.db
      .prepare(
        'SELECT digest FROM claims JOIN photos USING(event,station,id) WHERE secret=? AND event=? AND expires>?',
      )
      .get(hash(value), event, this.clock())
    if (!row) throw new Error('missing')
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest) throw new Error('damaged original')
    return bytes
  }

  print(secret, event, id) {
    const { station } = this.authorize(secret, event, 'station')
    if (!this.spool) throw new Error('wrong-binding')
    const row = this.db
      .prepare('SELECT digest FROM photos WHERE event=? AND station=? AND id=?')
      .get(event, station, id)
    if (!row) throw new Error('missing')
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest) throw new Error('damaged original')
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
      if (hash(readFileSync(target)) !== row.digest) throw new Error('conflict')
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

  moderate(secret, event, station, id, approved) {
    this.authorize(secret, event, 'operator')
    const result = this.db
      .prepare(
        'UPDATE photos SET approved=? WHERE event=? AND station=? AND id=?',
      )
      .run(approved ? 1 : 0, event, station, id)
    if (!result.changes) throw new Error('missing')
  }

  stagePhoto(secret, event, station, id) {
    this.authorize(secret, event, 'display')
    const row = this.db
      .prepare(
        'SELECT digest FROM photos WHERE event=? AND station=? AND id=? AND approved=1',
      )
      .get(event, station, id)
    if (!row) throw new Error('missing')
    const bytes = readFileSync(join(this.originals, row.digest))
    if (hash(bytes) !== row.digest) throw new Error('damaged original')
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
}
