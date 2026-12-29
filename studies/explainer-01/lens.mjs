// The lens files decide what a comparison puts in front. Every quote in them must exist in a pinned excerpt.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const WORLDS = ['birthday', 'festival', 'enterprise'], ROWS = ['requirement', 'binding', 'resource', 'behaviour']

export function loadLenses({ study, ids, excerpts }) {
  const lenses = {}
  for (const id of ids) {
    const file = join(study, 'lens', id + '.json')
    if (!existsSync(file)) continue
    const lens = JSON.parse(readFileSync(file, 'utf8'))
    validateLens(id, lens, excerpts)
    lenses[id] = lens
  }
  return lenses
}

export function validateLens(id, lens, excerpts) {
  const fail = (at, why) => { throw Error(`lens ${id}.${at}: ${why}`) }
  const text = (value, at, limit) => {
    if (typeof value !== 'string' || !value.trim()) fail(at, 'expected text')
    if ([...value].length > limit) fail(at, `longer than ${limit} characters`)
  }
  const excerpt = (name, at) => excerpts[name] ?? fail(at, 'unknown excerpt ' + name)
  const inside = (name, line, at) => {
    const { lines } = excerpt(name, at)
    if (!(line >= lines[0] && line <= lines[1])) fail(at, `line ${line} is outside ${name}`)
  }
  const code = (value, at) => { inside(value.excerpt, value.lines[0], at); inside(value.excerpt, value.lines[1], at); for (const line of value.focus ?? []) inside(value.excerpt, line, at) }
  const cell = (value, at) => {
    text(value.say, at + '.say', 130)
    for (const { excerpt: name, line, text: quote } of value.fragments ?? []) {
      inside(name, line, at)
      const { text: source, lines } = excerpt(name, at)
      if (!source.split('\n')[line - lines[0]].includes(quote)) fail(at, `“${quote}” is not on line ${line} of ${name}`)
    }
    if (value.code) code(value.code, at)
    if (value.missing) { text(value.missing.title, at + '.missing', 60); text(value.missing.text, at + '.missing', 180) }
  }
  text(lens.headline, 'headline', 130)
  if (!Array.isArray(lens.shared)) fail('shared', 'expected a list')
  lens.shared.forEach((block, i) => {
    text(block.label, `shared[${i}]`, 90)
    block.excerpts.forEach(name => excerpt(name, `shared[${i}]`))
    for (const line of block.focus) if (!block.excerpts.some(name => line >= excerpts[name].lines[0] && line <= excerpts[name].lines[1])) fail(`shared[${i}]`, `focus line ${line} is not quoted`)
  })
  for (const row of ROWS) {
    const value = lens.rows[row] ?? fail(row, 'missing row')
    if (value.same) cell(value.same, row)
    else for (const world of WORLDS) cell(value[world] ?? fail(row, 'missing ' + world), row + '.' + world)
  }
  if (lens.boundary) { text(lens.boundary.title, 'boundary', 60); text(lens.boundary.text, 'boundary', 200); if (lens.boundary.code) code(lens.boundary.code, 'boundary') }
}
