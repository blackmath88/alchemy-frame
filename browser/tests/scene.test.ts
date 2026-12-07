import { click, expect, given, role, scene, text } from 'foldkit/scene'
import test from 'node:test'

import { createInitialModel, parseInitialRoute, update, view } from '../src/frame/main.ts'

test('Foldkit scene: Infrastructure Composer renders interactive SVG Resource Graph and reflects Virtual IPP and Wrong-Binding states', () => {
  const initial = createInitialModel(
    parseInitialRoute('?mode=festival&view=composer'),
  )

  scene(
    { update, view },
    given(initial),
    expect(text('BROWSER ONLY · INDEXEDDB')).toExist(),
    expect(text('Resource & Capability Graph')).toExist(),
    expect(text('FRAME.Workspace')).toExist(),
    expect(text('FRAME.Catalog')).toExist(),
    expect(text('FRAME.FileSpool')).toExist(),
    // Select Virtual IPP in composer (previews plan, does NOT auto-apply)
    click(role('button', { name: 'Virtual IPP (RFC 8010)' })),
    expect(text('FRAME.VirtualIpp')).toExist(),
    expect(text('PLANNED CREATE')).toExist(),
    // Apply simulated plan -> becomes ACTIVE / NOOP
    click(role('button', { name: 'Apply Plan (Apply.apply)' })),
    expect(text('ACTIVE / NOOP')).toExist(),
    // Trigger missing spool binding negative control -> SVG updates to WRONG-BINDING 503
    click(role('button', { name: 'Test Missing Spool Binding (503)' })),
    expect(text('WRONG-BINDING 503')).toExist(),
    // Preview-only USB UDisks2 contract fixture shows explicit preview fence
    click(role('button', { name: 'Preview: USB UDisks2 Fixture' })),
    expect(text(/PREVIEW ONLY — USB \/ NAS Contract Fixture/)).toExist(),
    click(role('button', { name: 'Test mismatched identity refusal' })),
    expect(text(/wrong volume/)).toExist(),
  )
})

test('Foldkit scene: Stage & Moderation renders interactive 5-Station Festival Map and Global Cola Coca concept disclaimer', () => {
  const initial = createInitialModel(
    parseInitialRoute('?mode=festival&view=stage'),
  )

  scene(
    { update, view },
    given(initial),
    expect(text('5-Station Festival Grounds Map')).toExist(),
    expect(text('St A')).toExist(),
    expect(text('St E')).toExist(),
    expect(text('Artist Lounge')).toExist(),
    // Navigate to Album & Receipts Inspector and confirm 5-axis comparison renders
    click(role('button', { name: 'Album & Receipts' })),
    expect(text('Paired Five-Axis Comparison: Manual Effect vs Native Alchemy')).toExist(),
    expect(text('structural-capability')).toExist(),
    // Navigate to Global · Cola Coca concept chapter (pure state change, no commands)
    click(role('button', { name: 'Global · Cola Coca' })),
    expect(text('CONCEPT ONLY · NOT AN OPERATING GLOBAL SERVICE')).toExist(),
    expect(text('Music Tour')).toExist(),
    expect(text('Sports Fan Zone')).toExist(),
    expect(text('Retail Pop-Up')).toExist(),
  )
})
