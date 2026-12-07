import assert from 'node:assert/strict'
import test from 'node:test'
import { Option } from 'effect'
import { scene, given, expect, text } from 'foldkit/scene'
import type { HtmlBuilder } from 'foldkit/html'
import type { Message } from '../src/frame/message.ts'
import { experienceExplainer, photoJourney } from '../src/frame/experienceExplainer.ts'
import { BoothStage, CameraState, type Model, type PhotoRecord } from '../src/frame/model.ts'
import { createInitialModel, parseInitialRoute, update } from '../src/frame/update.ts'

const model = createInitialModel(parseInitialRoute('?mode=birthday&view=booth'))
const photo: PhotoRecord = {
  id:'event.A.0001', station:'A', seq:1, digest:'original', imageDataUrl:'', ticket:'',
  claimUrl:'', qrDataUrl:'', expires:0, revoked:false, approved:false, host:'browser',
  maybeThumbDataUrl:Option.none(), maybePrintReceipt:Option.none(),
}

test('a retained draft or bare saved original supplies no processing or receipt evidence', () => {
  const draft = BoothStage.ReviewDraft({seq:2,station:'A',imageDataUrl:'',digest:'draft',maybeWebcamPngBase64:Option.none()})
  const album = {...model.album, photos:[photo]}
  const reviewing = photoJourney({...model, album, boothStage:draft})
  assert.equal(reviewing.photo, undefined)
  assert.equal(reviewing.draft?.digest,'draft')
  assert.equal(reviewing.stages[1].value,'Awaiting Save')
  assert.equal(photoJourney({...model, album}).stages[2].value,'No processing receipt')
})

test('readback binds the explanation to the selected original and never substitutes another claim', () => {
  const older = {...photo, maybePrintReceipt:Option.some('queued.png')}
  const latest = {...photo, id:'event.A.0002', seq:2, digest:'second', approved:true}
  const readback = photoJourney({...model, album:{...model.album,photos:[older,latest]},
    boothStage:BoothStage.ReviewSaved({photoId:older.id,showQr:false}), camera:CameraState.Unavailable({reason:'Permission denied'}),
    maybeClaimedPhoto:Option.some({digest:'second',imageDataUrl:'',source:'browser'})})
  assert.equal(readback.camera,'Camera unavailable')
  assert.equal(readback.photo?.id,older.id)
  assert.equal(readback.stages[2].value,'Print receipt available')
  assert.equal(readback.stages[3].value,'Download available')
})

const view = (m: Model, h: HtmlBuilder<Message>) => ({title:'Inspection', body:experienceExplainer(m,h)})

test('visitor inspection discloses only the returned original and its retrieval adapter', () => {
  const publicView: Model = {...model, surface:'claim', companionDelivery:true,
    album:{...model.album, photos:[photo], receipts:['operator-only-receipt']},
    maybeClaimedPhoto:Option.some({digest:'returned-digest', source:'companion',imageDataUrl:'data:'})}
  scene({update, view}, given(publicView),
    expect(text('RedeemCompanionTicket')).toExist(),
    expect(text('returned-digest')).toExist(),
    expect(text('operator-only-receipt')).toBeAbsent(),
    expect(text(photo.id)).toBeAbsent())
})

test('the organiser follows the last referenced photo across stations, independent of station selection', () => {
  const artist: PhotoRecord = {...photo, id:'festival_E_0001', station:'E', captureInput:'local-replay',
    approved:true, maybeThumbDataUrl:Option.some('thumb')}
  for (const receipt of ['approve · festival_E_0001', 'companion.moderate · approved · festival/E/festival_E_0001']) {
    const journey = photoJourney({...model,chapter:{_tag:'Festival'},surface:'overview', selectedStation:'A',
      album:{...model.album, photos:[photo,artist], receipts:[receipt]}})
    assert.equal(journey.photo?.id,artist.id)
    assert.match(journey.stages[0].value,/rooftops/)
    assert.equal(journey.stages[2].value,'Thumbnail available')
    assert.equal(journey.stages[3].value,'Approved for stage')
  }
})
