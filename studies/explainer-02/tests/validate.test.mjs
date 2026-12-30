import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import { build, digest, excerptText, verifyExcerpt } from '../build-excerpts.mjs'
import { defaultRoot, IDS, loadContent, PIN, sourceFile, STUDY, validateCapability, validateExcerpts } from '../validate.mjs'

const root = resolve(process.env.FRAME_SOURCE_ROOT ?? defaultRoot())
const { excerpts, capabilities } = loadContent({ root })
const fixture = capabilities[0]
const invalid = (mutate, expected) => {
  const value = structuredClone(fixture)
  mutate(value)
  assert.throws(() => validateCapability(value, fixture.id, excerpts, root), expected)
}

test('all configured capabilities and their three worlds validate', () => {
  assert.deepEqual(capabilities.map(value => value.id), IDS)
  assert.equal(capabilities.reduce((n, value) => n + Object.keys(value.worlds).length, 0), IDS.length * 3)
})

test('validator rejects missing/extra keys, invalid enums, empty copy and placeholders', () => {
  invalid(value => delete value.worlds.enterprise, /worlds: expected exactly/)
  invalid(value => { value.worlds.birthday.resource.extra = true }, /resource: expected exactly/)
  invalid(value => { value.worlds.festival.presence = 'live' }, /presence: expected one/)
  invalid(value => { value.shared.status = 'identical' }, /shared.status: expected one/)
  invalid(value => { value.verdict.remains = 'TBD' }, /remains: expected non-placeholder/)
  invalid(value => { value.question = '' }, /question: expected non-placeholder/)
  invalid(value => { value.worlds.birthday.proof.kind = 'tested' }, /proof.kind: expected one/)
  invalid(value => { value.worlds.birthday.count = 1 }, /count: expected non-placeholder/)
  invalid(value => { value.worlds.birthday.proof.links = [] }, /requires a source or receipt/)
  invalid(value => { value.shared.excerpts = [] }, /shared code needs an excerpt/)
})

test('validator rejects oversized copy, unknown/duplicate excerpt IDs and unsafe or missing receipts', () => {
  invalid(value => { value.claim = 'a'.repeat(140) }, /fewer than 140/)
  invalid(value => { value.worlds.birthday.behaviour.text = 'a'.repeat(220) }, /fewer than 220/)
  invalid(value => { value.worlds.birthday.binding.excerpts = ['not-an-excerpt'] }, /unknown excerpt/)
  invalid(value => { value.shared.excerpts.push(value.shared.excerpts[0]) }, /duplicate excerpt/)
  invalid(value => { value.worlds.birthday.proof.links[0].path = '../outside' }, /repository-relative/)
  invalid(value => { value.worlds.birthday.proof.links[0].path = 'not-a-receipt.json' }, /missing or unsafe/)
})

test('manifest rejects oversized and reversed ranges, highlights outside ranges and malformed digests', () => {
  const good = structuredClone(Object.values(excerpts)[0])
  for (const [patch, expected] of [
    [{ lines: [2, 1] }, /line range/], [{ lines: [1, 15] }, /line range/],
    [{ highlight: [good.lines[1] + 1] }, /highlight/], [{ highlight: [] }, /highlight/],
    [{ sha256: 'AB' }, /SHA-256/], [{ path: '/etc/passwd' }, /repository-relative/],
  ]) assert.throws(() => validateExcerpts({ example: { ...good, ...patch } }), expected)
})

test('line extraction keeps indentation, blank lines, Unicode and a last unterminated line', () => {
  const content = Buffer.from('skip\n  café\n\nend')
  assert.equal(excerptText(content, [2, 4]), '  café\n\nend')
  assert.equal(excerptText(Buffer.from('line\n'), [1, 1]), 'line')
  assert.throws(() => excerptText(Buffer.from('line\n'), [1, 2]), /line range exceeds source/)
})

test('every line in every excerpt is digest-checked; a one-character change names the excerpt', () => {
  for (const [id, entry] of Object.entries(excerpts)) {
    const source = readFileSync(sourceFile(root, entry.path, id))
    const result = verifyExcerpt(id, entry, source)
    const original = source.toString('utf8').split('\n')
    assert.equal(result.text, original.slice(entry.lines[0] - 1, entry.lines[1]).join('\n'))
    assert.equal(digest(result.text), entry.sha256)
    assert.equal(result.commit, PIN)
    for (let line = entry.lines[0]; line <= entry.lines[1]; line++) {
      const changed = [...original]
      const chars = [...changed[line - 1]]
      changed[line - 1] = (chars[0] === 'x' ? 'y' : 'x') + chars.slice(1).join('')
      assert.throws(() => verifyExcerpt(id, entry, Buffer.from(changed.join('\n'))),
        error => error.message.startsWith(id + ' (') && error.message.includes('SHA-256 mismatch'), id + ':' + line)
    }
  }
})

test('a line quoted twice names every excerpt it breaks', () => {
  const byLine = new Map()
  for (const [id, { path, lines }] of Object.entries(excerpts))
    for (let n = lines[0]; n <= lines[1]; n++) byLine.set(path + ':' + n, [...(byLine.get(path + ':' + n) ?? []), id])
  const [where, ids] = [...byLine].find(([, ids]) => ids.length > 1)
  const temp = mkdtempSync(join(tmpdir(), 'frame-twice-'))
  try {
    for (const path of new Set([...Object.values(excerpts).map(entry => entry.path), ...capabilities.flatMap(value => Object.values(value.worlds).flatMap(world => world.proof.links.map(link => link.path)))])) {
      mkdirSync(dirname(join(temp, path)), { recursive: true })
      copyFileSync(sourceFile(root, path, path), join(temp, path))
    }
    const [path, line] = [where.slice(0, where.lastIndexOf(':')), Number(where.slice(where.lastIndexOf(':') + 1))]
    const source = readFileSync(join(temp, path), 'utf8').split('\n')
    source[line - 1] += ' '
    writeFileSync(join(temp, path), source.join('\n'))
    assert.throws(() => build({ root: temp }), error => ids.every(id => error.message.includes(id + ' (')))
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})

test('CLI emits importable pinned output and rejects a changed source without replacing it', async () => {
  const temp = mkdtempSync(join(tmpdir(), 'frame-excerpts-'))
  try {
    const study = join(temp, 'studies/explainer-02')
    const reference = join(temp, 'reference')
    mkdirSync(study, { recursive: true })
    cpSync(join(STUDY, 'content'), join(study, 'content'), { recursive: true })
    for (const name of ['build-excerpts.mjs', 'validate.mjs', 'lens.mjs']) copyFileSync(join(STUDY, name), join(study, name))
    cpSync(join(STUDY, 'lens'), join(study, 'lens'), { recursive: true })
    mkdirSync(join(study, 'experiments'))
    copyFileSync(join(STUDY, 'experiments/experiments.mjs'), join(study, 'experiments/experiments.mjs'))
    const paths = new Set([
      ...Object.values(excerpts).map(entry => entry.path),
      ...capabilities.flatMap(value => Object.values(value.worlds).flatMap(world => world.proof.links.map(link => link.path))),
    ])
    for (const path of paths) {
      mkdirSync(dirname(join(reference, path)), { recursive: true })
      copyFileSync(sourceFile(root, path, path), join(reference, path))
    }
    const run = name => spawnSync(process.execPath, [join(study, name)], { cwd: temp, encoding: 'utf8' })
    assert.equal(run('validate.mjs').status, 0)
    const first = run('build-excerpts.mjs')
    assert.equal(first.status, 0, first.stderr)
    const path = join(study, 'content.generated.js')
    const original = readFileSync(path)
    const output = await import('data:text/javascript;base64,' + original.toString('base64'))
    assert.equal(output.commit, PIN)
    assert.deepEqual(output.excerpts, build({ study, root: reference }))
    const [id, entry] = Object.entries(excerpts)[0]
    const target = join(reference, entry.path)
    const lines = readFileSync(target, 'utf8').split('\n')
    lines[entry.lines[0] - 1] = (lines[entry.lines[0] - 1][0] === 'x' ? 'y' : 'x') + lines[entry.lines[0] - 1].slice(1)
    writeFileSync(target, lines.join('\n'))
    const failed = run('build-excerpts.mjs')
    assert.equal(failed.status, 1)
    assert.match(failed.stderr, new RegExp(id + ' .*SHA-256 mismatch'))
    assert.deepEqual(readFileSync(path), original)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
})
