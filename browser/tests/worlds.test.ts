import assert from 'node:assert/strict'
import test from 'node:test'
import { scene, given, expect, role, text } from 'foldkit/scene'
import { apply, fresh } from '../src/frame/domain.ts'
import { createInitialModel, initFor, parseInitialRoute, update, view } from '../src/frame/main.ts'
import { activationScope, activations, tenants, worldUrl } from '../src/frame/worlds.ts'

test('root opens the collection without loading an album; explicit legacy routes stay addressable', () => {
  const root = parseInitialRoute('')
  assert.equal(initFor(root)().commands, undefined)
  scene({update, view},given(createInitialModel(root)),expect(text('The Birthday')).toExist(),expect(text('Lakeside Festival')).toExist(),expect(text('Cola Coca Global Campaign')).toExist(),expect(role('button',{name:'Take photo'})).toBeAbsent())
  for (const world of ['birthday','festival','campaign'] as const) {
    const model = createInitialModel(parseInitialRoute(worldUrl(world,'how')))
    scene({update,view},given(model),expect(text('Follow a photograph')).toExist())
  }
  assert.equal(parseInitialRoute('?mode=festival&view=composer').workspaceMode._tag, 'OperatorInfra')
  assert.equal(parseInitialRoute('?mode=festival&view=stage').role,'visitor')
})

test('regional captures use the shared workflow, approve and withdraw locally, and reject a foreign station', () => {
  for (const tenant of tenants) {
    const options = parseInitialRoute(worldUrl('campaign','booth',tenant))
    assert.equal(options.sessionScope, activationScope(tenant))
    assert.equal(options.selectedStation, activations[tenant].station)
    assert.ok(options.persistent)
    const album = fresh()
    const base = { station: options.selectedStation, epoch: album.epoch }
    apply(album,options.sessionScope,{...base,action:'capture',role:'station'})
    const photo = album.photos[0]!
    apply(album,options.sessionScope,{...base,action:'approve',role:'reviewer',id:photo.id})
    assert.equal(photo.approved,true)
    apply(album,options.sessionScope,{...base,action:'withdraw',role:'reviewer',id:photo.id})
    assert.equal(photo.approved,false)
    assert.throws(() => apply(album,options.sessionScope,{...base,action:'capture',role:'station',station:'D'}), /outside this activation/)
  }
})
