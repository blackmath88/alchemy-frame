import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { verifyExcerpt } from '../build-excerpts.mjs'
import { loadLenses, validateLens } from '../lens.mjs'
import { defaultRoot, IDS, loadContent, sourceFile, STUDY } from '../validate.mjs'

const root = defaultRoot()
const { excerpts: manifest, capabilities } = loadContent({ root })
const excerpts = Object.fromEntries(Object.entries(manifest).map(([id, entry]) =>
  [id, verifyExcerpt(id, entry, readFileSync(sourceFile(root, entry.path, id)))]))
const lenses = loadLenses({ study: STUDY, ids: IDS, excerpts })
const printingWith = patch => {
  const lens = structuredClone(lenses.printing)
  Object.assign(lens.rows.binding.birthday.fragments[0], patch)
  return lens
}

test('all nine lenses load against verified excerpts', () => {
  assert.equal(IDS.length, 9)
  assert.deepEqual(Object.keys(lenses), IDS)
})

test('refuses an invented fragment on a real line', () => {
  assert.throws(() => validateLens('printing', printingWith({ text: 'window.sendPaper()' }), excerpts),
    /lens printing\.binding\.birthday: .* is not on line 204 of print-dialog/)
})

test('refuses a real fragment on the wrong line within its excerpt', () => {
  assert.throws(() => validateLens('printing', printingWith({ line: 205 }), excerpts),
    /lens printing\.binding\.birthday: .* is not on line 205 of print-dialog/)
})

test('refuses an unknown excerpt', () => {
  assert.throws(() => validateLens('printing', printingWith({ excerpt: 'nonexistent-print-receipt' }), excerpts),
    /lens printing\.binding\.birthday: unknown excerpt nonexistent-print-receipt/)
})

test('validates overview answer length, cell word count, same-row deduplication and source lines', () => {
  const longAns = structuredClone(lenses.camera)
  longAns.overview.answer = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'
  assert.throws(() => validateLens('camera', longAns, excerpts), /overview\.answer: longer than 14 words/)

  const badLine = structuredClone(lenses.camera)
  badLine.overview.rows[0].same.line = 999
  assert.throws(() => validateLens('camera', badLine, excerpts), /outside camera-consume/)

  const longCell = structuredClone(lenses.camera)
  longCell.overview.rows[1].birthday.text = 'one two three four five'
  assert.throws(() => validateLens('camera', longCell, excerpts), /more than 4 words/)

  const dupRow = structuredClone(lenses.camera)
  dupRow.overview.rows[2].enterprise.text = 'Yes'
  assert.throws(() => validateLens('camera', dupRow, excerpts), /all three worlds match; use same/)
})

test('new lenses keep proof short and identify who must build proposed services', () => {
  for (const { id, worlds } of capabilities) {
    if (id === 'camera') continue // The approved example predates these editorial limits.
    const lens = lenses[id]
    assert.ok([...lens.headline].length < 130, id)
    assert.ok(lens.shared.length >= 1 && lens.shared.length <= 2, id)
    for (const block of lens.shared) {
      assert.ok(block.focus.length >= 1 && block.focus.length <= 6, id)
      assert.equal(new Set(block.excerpts.map(ex => excerpts[ex].path)).size, 1, id)
    }
    for (const [row, cells] of Object.entries(lens.rows)) {
      for (const [world, cell] of Object.entries(cells)) {
        const label = `${id}.${row}.${world}`
        assert.ok((cell.fragments?.length ?? 0) + Number(Boolean(cell.code)) <= 1, label)
        if (cell.code) {
          const [start, end] = cell.code.lines
          const focused = cell.code.focus ?? Array.from({ length: end - start + 1 }, (_, i) => start + i)
          assert.ok(focused.length >= 1 && focused.length <= 5, label)
          assert.ok(focused.every(line => line >= start && line <= end), label)
          assert.notEqual(world, 'same', `${label}: renderer only shows shared proof above`)
        }
      }
      if (!cells.same) {
        assert.ok(new Set(Object.values(cells).map(cell => cell.say)).size > 1, `${id}.${row}: use same`)
      }
    }
    for (const [world, value] of Object.entries(worlds)) {
      if (value.presence === 'proposed') {
        const gap = Object.values(lens.rows).find(row => row[world]?.missing)?.[world].missing
        assert.match(gap?.text ?? '', /\b(team|owner|operator|technician)\b/, `${id}.${world}`)
      }
    }
  }
})
