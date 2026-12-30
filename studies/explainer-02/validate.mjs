import { readdirSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { isAbsolute, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const PIN = 'dbe9fc0677473811a18a4dd4a063733e5684f198'
export const STUDY = fileURLToPath(new URL('.', import.meta.url))
export const IDS = 'camera identity storage processing printing pickup display moderation coordination'.split(' ')
export const WORLDS = ['birthday', 'festival', 'enterprise']
const ROWS = ['requirement', 'binding', 'resource', 'behaviour']
const own = (value, key) => Object.hasOwn(value, key)
const integer = value => Number.isSafeInteger(value) && value >= 1
const slug = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const pathPattern = /^(?:[\w.-]+\/)*[\w.-]+$/
const fail = (at, reason) => { throw Error(at + ': ' + reason) }
const check = (condition, at, reason) => { if (!condition) fail(at, reason) }

function object(value, keys, at) {
  check(value && typeof value === 'object' && !Array.isArray(value), at, 'expected object')
  check(Object.keys(value).length === keys.length && keys.every(key => own(value, key)), at, 'expected exactly ' + keys.join(', '))
}
function string(value, at, limit = Infinity) {
  check(typeof value === 'string' && value.length > 0 && value === value.trim() &&
    !/\p{Cc}/u.test(value) && !/\b(?:TODO|TBD|FIXME|placeholder|lorem ipsum)\b/i.test(value) &&
    !/^(?:[-–—.…?]+|n\/?a|none|null|unknown)$/i.test(value), at, 'expected non-placeholder text')
  check([...value].length < limit, at, 'must have fewer than ' + limit + ' characters')
}
function enumValue(value, allowed, at) {
  check(allowed.includes(value), at, 'expected one of ' + allowed.join(', '))
}
export function repoPath(value, at) {
  check(typeof value === 'string' && pathPattern.test(value) &&
    value.split('/').every(part => !['.', '..', '.git'].includes(part)), at, 'expected repository-relative file path')
}
export function sourceFile(root, path, at) {
  repoPath(path, at)
  let actual
  try {
    actual = realpathSync(resolve(root, path))
    const tail = relative(realpathSync(root), actual)
    if (!tail || tail === '..' || tail.startsWith('..' + sep) || isAbsolute(tail) || !statSync(actual).isFile()) throw Error()
  } catch {
    fail(at, 'missing or unsafe source file ' + path)
  }
  return actual
}
export function defaultRoot(study = STUDY) {
  // The archive stores original files at reference/<repository path>.
  const bundled = resolve(study, '../../reference')
  try {
    if (statSync(resolve(bundled, 'browser/src/frame/command.ts')).isFile()) return bundled
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return resolve(study, '../..')
}
function json(path) {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch (error) { fail(path, error.message) }
}
function refs(value, excerpts, at) {
  check(Array.isArray(value), at, 'expected excerpt ID array')
  check(new Set(value).size === value.length, at, 'duplicate excerpt')
  value.forEach(id => check(typeof id === 'string' && own(excerpts, id), at, 'unknown excerpt ' + id))
}
export function validateExcerpts(entries) {
  check(entries && typeof entries === 'object' && !Array.isArray(entries) && Object.keys(entries).length > 0,
    'excerpts.json', 'expected non-empty excerpt map')
  for (const [id, entry] of Object.entries(entries)) {
    check(slug.test(id), id, 'invalid excerpt ID')
    object(entry, ['path', 'lines', 'highlight', 'sha256', 'caption'], id)
    repoPath(entry.path, id + '.path')
    const { lines, highlight, sha256, caption } = entry
    check(Array.isArray(lines) && lines.length === 2 && lines.every(integer) &&
      lines[1] >= lines[0] && lines[1] - lines[0] < 14, id, 'expected inclusive 1–14-line range')
    check(Array.isArray(highlight) && highlight.length > 0 && new Set(highlight).size === highlight.length &&
      highlight.every(n => integer(n) && n >= lines[0] && n <= lines[1]), id, 'invalid absolute highlight lines')
    check(typeof sha256 === 'string' && /^[a-f0-9]{64}$/.test(sha256), id, 'invalid SHA-256')
    string(caption, id + '.caption')
  }
}
export function validateCapability(value, id, excerpts, root) {
  object(value, ['id', 'name', 'question', 'claim', 'shared', 'worlds', 'verdict'], id)
  check(value.id === id, id, 'id must match filename')
  for (const key of ['name', 'question', 'claim']) string(value[key], id + '.' + key, key === 'claim' ? 140 : Infinity)
  const { shared, worlds, verdict } = value
  object(shared, ['status', 'excerpts', 'why'], id + '.shared')
  enumValue(shared.status, ['shared', 'shared-core', 'changed', 'unverified'], id + '.shared.status')
  refs(shared.excerpts, excerpts, id + '.shared.excerpts')
  if (['shared', 'shared-core'].includes(shared.status)) {
    check(shared.excerpts.length > 0, id + '.shared', 'shared code needs an excerpt')
  }
  string(shared.why, id + '.shared.why')
  object(worlds, WORLDS, id + '.worlds')
  for (const [world, data] of Object.entries(worlds)) {
    const at = id + '.' + world
    object(data, ['concrete', 'count', 'presence', ...ROWS, 'proof'], at)
    string(data.concrete, at + '.concrete')
    string(data.count, at + '.count')
    enumValue(data.presence, ['operational', 'simulated', 'proposed', 'manual', 'absent'], at + '.presence')
    for (const row of ROWS) {
      object(data[row], ['text', 'excerpts'], at + '.' + row)
      string(data[row].text, at + '.' + row + '.text', 220)
      refs(data[row].excerpts, excerpts, at + '.' + row + '.excerpts')
    }
    const { proof } = data
    object(proof, ['text', 'kind', 'links'], at + '.proof')
    string(proof.text, at + '.proof.text', 220)
    enumValue(proof.kind, ['simulation', 'recorded', 'live-local', 'proposal', 'none'], at + '.proof.kind')
    check(Array.isArray(proof.links), at + '.proof.links', 'expected link array')
    if (['simulation', 'recorded', 'live-local'].includes(proof.kind)) {
      check(proof.links.length > 0, at + '.proof.links', 'evidence requires a source or receipt')
    }
    for (const link of proof.links) {
      object(link, ['label', 'path'], at + '.proof.links')
      string(link.label, at + '.proof.label')
      repoPath(link.path, at + '.proof.path')
      if (root) sourceFile(root, link.path, at + '.proof.path')
    }
  }
  object(verdict, ['easier', 'moved', 'remains', 'simpler'], id + '.verdict')
  for (const [key, value] of Object.entries(verdict)) string(value, id + '.verdict.' + key)
}

export function loadContent({ study = STUDY, root = defaultRoot(study), ids = IDS } = {}) {
  const directory = resolve(study, 'content')
  const expected = [...ids.map(id => id + '.json'), 'excerpts.json'].sort()
  const actual = readdirSync(directory).sort()
  check(JSON.stringify(expected) === JSON.stringify(actual), directory, 'expected exactly ' + expected.join(', '))
  const excerpts = json(resolve(directory, 'excerpts.json'))
  validateExcerpts(excerpts)
  const capabilities = ids.map(id => {
    const value = json(resolve(directory, id + '.json'))
    validateCapability(value, id, excerpts, root)
    return value
  })
  const used = new Set(capabilities.flatMap(({shared, worlds}) => [
    ...shared.excerpts, ...Object.values(worlds).flatMap(world => ROWS.flatMap(row => world[row].excerpts)),
  ]))
  for (const id of Object.keys(excerpts)) {
    check(used.has(id), id, 'unused excerpt')
    sourceFile(root, excerpts[id].path, id)
  }
  return { excerpts, capabilities }
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length > 3) throw Error('Usage: node validate.mjs [repository-or-reference-root]')
    const { capabilities, excerpts } = loadContent({ root: process.argv[2] })
    console.log(`Validated ${capabilities.length} capabilities, ${capabilities.length * WORLDS.length} worlds and ${Object.keys(excerpts).length} excerpts.`)
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
