import { Option } from 'effect'
import { scenicSources } from './cameraSources.ts'
import { eventUrl } from './eventApp.ts'
import type { Html, HtmlBuilder } from 'foldkit/html'
import { Message } from './message.ts'
import type { FiveAxisRow, Model, PhotoRecord } from './model.ts'
import { worldOf } from './worlds.ts'

type H = HtmlBuilder<Message>

// Link to the reviewed implementation of the shared workflow. These source
// references deliberately stay pinned even when the playground UI evolves.
const source = 'https://github.com/blackmath88/alchemy-frame/blob/195f44d1266817933d0375688e1d1c8bcb620bd3/'
const storageName = (model: Model) =>
  model.runtimeBackend._tag === 'LocalCompanion' ? 'SQLite catalog + filesystem originals'
    : model.runtimeBackend._tag === 'BrowserIndexedDb' ? 'IndexedDB' : 'In-memory album'

// Browser receipts carry the photo ID as a field; the companion may prefix it
// with event/station. Print IDs extend the original ID with ".print.".
function relatesToPhoto(line: string, id: string): boolean {
  return line.split(' · ').some(field => field === id || field.endsWith('/' + id) || field.startsWith(id + '.print.'))
}

function selectedPhoto(model: Model): PhotoRecord | undefined {
  if (model.surface === 'overview' || model.surface === 'printing' || model.surface === 'album') {
    for (const receipt of model.album.receipts) {
      const referenced = model.album.photos.find(photo => relatesToPhoto(receipt, photo.id))
      if (referenced) return referenced
    }
    return undefined
  }
  const stage = model.boothStage
  if (stage._tag === 'ReviewSaved') return model.album.photos.find(photo => photo.id === stage.photoId)
  if (stage._tag === 'Ready') {
    return model.album.photos.filter(photo => photo.station === model.selectedStation).reduce<PhotoRecord | undefined>(
      (latest, photo) => !latest || photo.seq > latest.seq ? photo : latest, undefined)
  }
  return undefined
}

function recordedInput(model: Model, source: PhotoRecord['captureInput'], station: PhotoRecord['station']) {
  const id = worldOf(model) === 'birthday' ? 'birthday' : station
  if (source === 'local-replay') return scenicSources[id].label + ' · local replay'
  if (source === 'webcam') return 'Local webcam'
  if (source === 'generated') return 'Generated input'
  return 'Input unrecorded'
}

export function photoJourney(model: Model) {
  const photo = selectedPhoto(model)
  const draft = model.boothStage
  const companion = model.runtimeBackend._tag === 'LocalCompanion'
  const replay = scenicSources[worldOf(model) === 'birthday' ? 'birthday' : model.selectedStation]
  const camera = model.camera._tag === 'Synthetic' ? replay.label + ' · local replay' :
    model.camera._tag === 'LiveWebcam' ? 'Local webcam' : 'Camera unavailable'
  const inBooth = model.surface === 'product' && model.workspaceMode._tag === 'GuestBooth'
  const reviewing = inBooth && (draft._tag === 'ReviewDraft' || draft._tag === 'SavingDraft')
  const shownInput = photo ? recordedInput(model, photo.captureInput, photo.station) : inBooth ? camera : 'Awaiting a capture receipt'
  const claimed = Option.getOrUndefined(model.maybeClaimedPhoto)
  const delivery = claimed && (!photo || claimed.digest === photo.digest) ? 'Claim redeemed' : photo?.revoked ? 'Claim revoked'
    : photo?.approved ? 'Approved for stage' : photo ? 'Download available' : 'Awaiting original'
  const stages = [
    { name: 'Capture', value: reviewing ? 'Draft in review' : inBooth && draft._tag === 'CountingDown' ? 'Counting down' : model.status._tag === 'Failed' && /scenic replay unavailable/i.test(model.status.message) ? 'Replay unavailable' : shownInput,
      detail: 'CaptureInput reads the displayed frame from the selected replay or consented webcam. An unavailable input returns an error. Review holds the captured PNG until you choose Save.' },
    { name: 'Save', value: reviewing ? (draft._tag === 'SavingDraft' ? 'Writing original' : 'Awaiting Save') : photo ? 'Original stored' : 'Awaiting capture',
      detail: companion ? 'The station submits its original. The companion checks the grant, writes the file by digest and records its identity in SQLite.'
        : 'The Effect upload checks the station and original key. The browser adapter commits the album, then reads back the saved bytes.' },
    { name: 'Process', value: photo && Option.isSome(photo.maybeThumbDataUrl) ? 'Thumbnail available'
        : photo && Option.isSome(photo.maybePrintReceipt) ? 'Print receipt available' : 'No processing receipt',
      detail: companion ? 'The catalog keeps the original. The operator can approve an artist original directly. Digital printing uses the bound spool when configured.'
        : 'The in-process queue belongs to this operation. Thumbnail processing creates a separate image; the album transaction keeps the result. Digital printing has its own receipt.' },
    { name: 'Deliver', value: delivery, detail: companion
        ? 'A visitor redeems a scoped claim for one original. An operator controls which captures the stage can read.'
        : 'Download returns the saved original. A browser claim can retrieve the same bytes in this profile while it has access to the album.' },
  ]
  return { camera, stages, companion, photo, draft: reviewing ? draft : undefined, claimed }
}

const codeLink = (h: H, label: string, path: string) => h.a([h.Href(source + path)], [label])
const datum = (h: H, label: string, value: string) => h.div([], [h.dt([], [label]), h.dd([], [value])])

function claimExplanation(model: Model, h: H): Html {
  const claim = Option.getOrUndefined(model.maybeClaimedPhoto)
  const companion = claim?.source === 'companion' || model.companionDelivery || model.runtimeBackend._tag === 'LocalCompanion'
  return h.section([h.Id('experience-explainer'), h.Class('experience-explainer')], [
    h.h2([], ['How retrieval works']),
    h.p([], [companion ? 'The visitor link carries a claim for one original. The companion checks its event and expiry before reading the file.'
      : 'The visitor enters a claim for one original. The browser checks the stored ticket, expiry and revocation in its local album.']),
    h.dl([h.Class('ee-readings')], [
      datum(h, 'Operation', companion ? 'RedeemCompanionTicket' : 'RedeemBrowserTicket'),
      datum(h, 'Receipt', claim ? claim.digest : model.status._tag === 'Failed' ? 'Request refused' : 'Awaiting a successful claim'),
    ]),
  ])
}

type Dimension = Model['scalingDimension']
type ScalingLens = {
  title: string
  focus: 'Capture' | 'Save' | 'Process' | 'Deliver'
  change: string
  question: string
  birthday: string
  festival: string
  axis: FiveAxisRow['axis']
}
const scalingLenses: Record<Dimension, ScalingLens> = {
  volume: {title:'Volume', focus:'Capture', change:'Additional stations', question:'What if four more booths use the same album?',
    birthday:'One booth supplies its station identity.', festival:'Five station identities share the registry and catalog. Adding a station requires no new storage resource.', axis:'volume'},
  shape: {title:'Shape', focus:'Process', change:'Additional capability and resource', question:'What if a photograph needs a digital print job?',
    birthday:'A saved original can go straight to the system print dialog.', festival:'A bound spool accepts digital jobs. The companion can create a spool resource and record a job receipt.', axis:'structural-capability'},
  connectivity: {title:'Connectivity', focus:'Save', change:'Replaced implementation', question:'What if the next booth runs in another browser profile?',
    birthday:'IndexedDB keeps the original on the device.', festival:'Independent clients need a shared store. The loopback companion writes files and indexes them in SQLite.', axis:'substitution'},
  time: {title:'Time', focus:'Deliver', change:'Additional rule', question:'What if a guest comes back after the ticket expires?',
    birthday:'The family can reopen a saved original from the local album.', festival:'Ticket retrieval checks the expiry already recorded on the photo. This rule needs no extra service.', axis:'authority'},
  governance: {title:'Governance', focus:'Deliver', change:'New authority requirement', question:'Who may put a private photograph on the stage?',
    birthday:'The guest chooses which shot to save.', festival:'A station may submit a photo. An operator approves its public display. The companion enforces separate grants.', axis:'authority'},
  lifecycle: {title:'Lifecycle', focus:'Save', change:'Managed resource lifecycle', question:'What survives when the event workspace is released?',
    birthday:'The device album lasts until its browser storage is cleared.', festival:'A managed companion can release resource registrations while retaining original files. The recorded lifecycle includes a retention check.', axis:'lifecycle'},
}

const glyphPaths: Record<string,string> = {
  Capture:'M2 8h5l2-3h6l2 3h5v12H2z M16 14a4 4 0 1 1-8 0 4 4 0 1 1 8 0z',
  Save:'M4 6c0-4 16-4 16 0s-16 4-16 0z M4 6v12c0 4 16 4 16 0V6 M4 12c0 4 16 4 16 0',
  Process:'M3 6h18v13H3z M3 6l9 7 9-7',
  Deliver:'M3 20v-3c0-3 3-5 6-5s6 2 6 5v3z M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0z M17 7l4 4-4 4 M14 11h7',
}

function receiptStage(line: string): string | undefined {
  const operation = line.split(' · ')[0]
  if (['accepted','duplicate','companion.capture'].includes(operation!)) return 'Save'
  if (['Prepared artist preview','Digital print completed','companion.print'].includes(operation!)) return 'Process'
  if (['approve','withdraw','expire','revoke','companion.moderate','companion.revoke'].includes(operation!)) return 'Deliver'
  return undefined
}

function scalingComparison(model: Model, journey: ReturnType<typeof photoJourney>, h: H): Html {
  const lens = scalingLenses[model.scalingDimension]
  const axis = model.comparisonRows.find(row => row.axis === lens.axis)
  const receipts = journey.photo ? model.album.receipts.filter(line => relatesToPhoto(line, journey.photo!.id)) : []
  return h.section([h.Class('ee-comparison'), h.AriaLabel('Birthday and Festival comparison')], [
    h.div([h.Class('ee-lenses'),h.Role('group'),h.AriaLabel('Scaling dimension')], (Object.keys(scalingLenses) as Array<Dimension>).map(dimension =>
      h.keyed('button')(dimension,[h.AriaPressed(dimension === model.scalingDimension ? 'true' : 'false'),h.OnClick(Message.SelectedScalingDimension({dimension}))],[scalingLenses[dimension].title]))),
    h.div([h.Class('ee-question'),h.AriaLive('polite')], [h.h3([], [lens.question]), h.span([], [lens.focus + ' · ' + lens.change])]),
    h.div([h.Class('ee-pair')], [
      h.div([], [h.h4([], ['The Birthday']),h.p([], [lens.birthday])]),
      h.div([], [h.h4([], ['Lakeside Festival']),h.p([], [lens.festival])]),
    ]),
    h.h3([h.Class('ee-track-label')], ['Shared workflow']),
    h.ol([h.Class('ee-flow')], journey.stages.map(step => {
      const recorded = receipts.find(line => receiptStage(line) === step.name)
      return h.keyed('li')(step.name,[h.Class(step.name === lens.focus ? 'ee-focused' : '')], [
        h.details([], [h.summary([], [
          h.svg([h.Class('ee-glyph'),h.ViewBox('0 0 24 24'),h.AriaHidden(true)], [h.path([h.D(glyphPaths[step.name]!),h.Fill('none'),h.Stroke('currentColor'),h.StrokeWidth('1.6')])]),
          h.strong([], [step.name]), h.span([], [step.value]),
        ]), h.p([], [step.detail]), recorded ? h.p([h.Class('ee-bound-receipt')], ['Album receipt · ' + recorded]) : h.empty]),
      ])
    })),
    axis ? h.details([h.Class('ee-fold')], [h.summary([], ['Engineering comparison · ' + axis.axis]),h.p([],['Recorded comparison for this dimension']),h.dl([h.Class('ee-readings')],[
      datum(h,'Manual Effect',axis.manualEffect),datum(h,'Native Alchemy',axis.nativeAlchemy),datum(h,'Workflow diff',axis.workflowDiffLines + ' lines'),
    ]),h.a([h.Href('./evidence/v2/frame-v2-comparison.json')],['Read the five-axis recording'])]) : h.empty,
  ])
}

function composition(model: Model, h: H): Html {
  const festival = worldOf(model) === 'festival'
  const connected = model.runtimeBackend._tag === 'LocalCompanion'
  return h.details([h.Class('ee-fold')], [
    h.summary([], [festival ? 'What changes at the festival?' : 'What does one booth need?']),
    h.dl([h.Class('ee-readings')], festival ? [
      datum(h, 'Shared workflow', 'The same shutter, review, save and delivery controls serve four visitor stations and the artist booth.'),
      datum(h, 'Added capabilities', 'A station registry separates the booths. The organiser reviews the album, a stage displays approved photos and a visitor retrieves one claimed original.'),
      datum(h, 'Storage implementation', connected ? 'All authorised clients reach one local service. SQLite indexes each station’s photos; the filesystem holds the originals.'
        : 'These tabs share the festival album in one browser profile. Connecting a companion selects a separate SQLite catalog and filesystem store.'),
      datum(h, 'Additional infrastructure', 'The companion composition declares a workspace and catalog. Enabling a digital print service adds a file spool or virtual IPP binding. A new station can share those resources.'),
      datum(h, 'Authority', connected ? 'The server checks event, station and role. Display reads require approval. A visitor holds a claim for a single photograph.'
        : 'An artist preview needs preparation and approval before appearing on the rehearsal stage. The private service checks station, operator and display grants and one-photo visitor claims.'),
    ] : [
      datum(h, 'Capture', 'One camera supplies the browser runtime. Webcam access starts with the guest’s permission.'),
      datum(h, 'Storage implementation', storageName(model) + '. A memory album lasts for this session. IndexedDB keeps originals across browser restarts.'),
      datum(h, 'Optional services', 'An explicitly selected companion can store originals on the filesystem and supply digital printing. The browser’s system print dialog uses the saved image.'),
      datum(h, 'Delivery', 'A saved photo can be reopened and downloaded. A browser album lives on the device that saved it.'),
    ]),
  ])
}

function sourcePanel(h: H, companion: boolean): Html {
  return h.details([h.Class('ee-fold')], [
    h.summary([], ['Trace the operation in code']),
    h.pre([h.Class('ee-source')], [h.code([], [companion
      ? 'const digest = catalog.save(grantKey, body.event, photoId, bytes)'
      : 'const registry = yield* Registry;\nconst store = yield* PhotoStore;\nconst queue = yield* JobQueue;'])]),
    h.ol([h.Class('ee-links')], [
      h.li([], [h.a([h.Href('./source/cameraSources.txt')], ['Camera input and Layer · source shipped with this build'])]),
      h.li([], [codeLink(h, companion ? 'CaptureCompanionPhoto · scoped HTTP submission' : 'booth.upload · registry, store and processing queue',
        companion ? 'browser/src/frame/companionClient.ts' : 'browser/src/core/booth.ts')]),
      h.li([], [codeLink(h, companion ? 'NodeHttpServer.layer · local HTTP runtime' : 'LocalLayer · shared Effect capability implementations',
        companion ? 'companion/server.mjs' : 'browser/src/core/local.ts')]),
      h.li([], [codeLink(h, companion ? 'Catalog.save · filesystem and SQLite' : 'transact · album storage and commit',
        companion ? 'companion/catalog.mjs' : 'browser/src/frame/storage.ts')]),
      h.li([], [codeLink(h, 'Save acknowledgement · identity, digest and bytes', 'browser/src/frame/update.ts')]),
    ]),
  ])
}

function monsterBoundary(model: Model, h: H): Html {
  const focus = model.scalingDimension
  const printing = focus === 'shape'
  const stations = focus === 'volume' || focus === 'governance'
  const managed = printing ? 'The companion’s digital spool' : stations ? 'The station-count setting on the event workspace' : 'The companion workspace and storage binding'
  const action = printing ? 'Choose a physical printer and collect the paper' : stations ? 'Consent to capture and approve a photo for the stage' : 'Choose a storage location and a retention policy'
  return h.figure([h.Class('ee-monster')], [
    h.figcaption([], [
      h.svg([h.ViewBox('0 0 32 32'),h.AriaHidden(true)], [
        h.path([h.D('M16 16 4 9a14 14 0 1 1 0 14Z'),h.Fill('currentColor')]),
        h.circle([h.Cx('18'),h.Cy('10'),h.R('2'),h.Fill('white')]),
      ]), h.strong([], ['The Alchemy monster']),
    ]),
    h.dl([h.Class('ee-readings')], [
      datum(h,'Can manage',managed), datum(h,'Needs a person',action),
    ]),
  ])
}

function lifecycle(model: Model, h: H): Html {
  const festival = worldOf(model) === 'festival'
  const connected = model.runtimeBackend._tag === 'LocalCompanion'
  const canInspect = !connected || (model.companion._tag === 'Connected' && model.companion.principal?.role === 'operator')
  const plan = model.plan
  const native = plan.source === 'native-alchemy-companion'
  return h.details([h.Class('ee-fold')], [
    h.summary([], ['Where does Alchemy enter?']),
    monsterBoundary(model,h),
    h.p([], [festival ? 'Effect supplies the workflow with services. Manual wiring can bind five stations to the same catalog and spool. Native Alchemy adds a persisted resource plan, provider reconciliation, drift repair and release with retained originals.'
      : 'A browser and IndexedDB are enough for this birthday. Effect supplies the workflow with services. Alchemy becomes useful when the owner wants to manage the lifecycle of a companion workspace, catalog or print spool.']),
    h.p([], ['Camera permission, the print dialog and the physical equipment remain under the owner’s control.']),
    canInspect ? h.dl([h.Class('ee-readings')], [
      datum(h, 'Plan source', native ? 'Local companion · native Alchemy' : 'Browser simulation'),
      datum(h, 'Resource dependencies', plan.edges.map(([resource,dependency]) => resource + ' requires ' + dependency).join(' · ') || 'No dependencies reported'),
      datum(h, 'Plan actions', plan.resources.map(row => row.action + ' ' + row.type).join(' · ') || 'No resource actions reported'),
      ...(Option.isSome(model.maybeWrongBinding) ? [datum(h, 'Binding probe', model.maybeWrongBinding.value.operation + ' · ' + model.maybeWrongBinding.value.outcome + ' · ' + model.maybeWrongBinding.value.error)] : []),
      ...(plan.outputsSummary.length ? [datum(h, 'Reported outputs', plan.outputsSummary.join(' · '))] : []),
    ]) : h.empty,
    h.div([h.Class('ee-actions')], [
      canInspect ? h.a([h.Href(eventUrl(model,'composer',model.selectedStation))], ['Composer and five-axis comparison']) : h.empty,
      h.a([h.Href('./evidence/v2/lifecycle-receipt.json')], ['Recorded native lifecycle']),
      model.labHost ? h.a([h.Href('../#/case/photo-booth/monster'), h.Target('_top')], ['Meet the Alchemy monster']) : h.empty,
    ]),
  ])
}

export function experienceExplainer(model: Model, h: H): Html {
  if (worldOf(model) === 'campaign') return h.empty
  if (model.surface === 'claim') return claimExplanation(model, h)
  if (model.surface === 'stage') return h.empty
  const journey = photoJourney(model)
  const { companion, photo, draft, claimed } = journey
  const festival = worldOf(model) === 'festival'
  const trace = model.album.receipts
  const receipt = photo ? trace.find(line => relatesToPhoto(line, photo.id)) : undefined
  return h.section([h.Id('experience-explainer'), h.Class('experience-explainer'), h.AriaLabel('Workflow and infrastructure')], [
    h.header([h.Class('ee-heading')], [
      h.div([], [h.p([h.Class('ee-lab-signature')], ['Alchemy Lab / Architecture']), h.h2([], [festival ? 'One workflow, five booths' : 'Inside the birthday booth'])]),
      h.p([], [photo ? 'Station ' + photo.station + ' · photograph ' + photo.seq + ' · ' + photo.id : festival ? 'Follow a photograph through the shared event.' : 'Follow a photograph from the shutter to the family album.']),
    ]),
    scalingComparison(model, journey, h),
    h.div([h.Class('ee-current')], [
      h.p([], [h.strong([], ['Album']), ' · ' + storageName(model)]),
      h.p([], [h.strong([], [photo ? 'Photo receipt' : 'Latest album receipt']), ' · ' + (photo ? receipt ?? 'Outside the recent receipt window' : trace[0] ?? 'Awaiting the first album operation')]),
    ]),
    h.details([h.Class('ee-fold')], [
      h.summary([], ['Inspect this session']),
      h.dl([h.Class('ee-readings')], [
        ...(model.surface === 'product' ? [datum(h, 'Camera now', journey.camera + ' · station ' + model.selectedStation)] : []),
        datum(h, 'Authority', model.companion._tag === 'Connected' && model.companion.principal
          ? model.companion.principal.event + ' · server-issued ' + model.companion.principal.role + (model.companion.principal.station ? ' ' + model.companion.principal.station : '')
          : 'Browser-local ' + model.role),
        datum(h, 'Camera Layer', 'captureInputLayer → CaptureInput.framePng → reviewed PNG'),
        datum(h, 'Save path', companion ? 'CaptureCompanionPhoto → HTTP service → catalog.save → SQLite + filesystem'
          : 'AccessBrowserAlbum → booth.upload → LocalLayer → ' + storageName(model)),
        ...(draft ? [datum(h, 'Draft fingerprint', draft.digest)] : []),
        ...(photo ? [datum(h, 'Stored original', photo.id + (photo.byteLength !== undefined ? ' · ' + photo.byteLength + ' bytes' : '')), datum(h, 'Stored fingerprint', photo.digest), datum(h, 'Captured with', recordedInput(model,photo.captureInput,photo.station))] : []),
        ...(photo && Option.isSome(photo.maybePrintReceipt) ? [datum(h, 'Digital print receipt', photo.maybePrintReceipt.value)] : []),
        ...(claimed ? [datum(h, 'Retrieved original', claimed.digest)] : []),
        datum(h, 'System printing', 'The system dialog receives the reviewed image. Dismissing it supplies no physical print receipt.'),
      ]),
      trace.length ? h.div([h.Class('ee-log')], [h.h3([], ['Latest album operations']), h.ol([], trace.slice(0,5).map(line => h.li([], [line])))])
        : h.p([h.Class('ee-empty')], ['No album operations recorded yet.']),
      model.status._tag === 'Failed' ? h.p([h.Class('ee-failure')], [model.status.message]) : h.empty,
    ]),
    composition(model,h), sourcePanel(h,companion), lifecycle(model,h),
  ])
}
