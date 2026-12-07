import { Option } from 'effect'
import { scenicSources } from './cameraSources.ts'
import { eventUrl } from './eventApp.ts'
import type { Html, HtmlBuilder } from 'foldkit/html'
import type { Message } from './message.ts'
import type { Model, PhotoRecord } from './model.ts'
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

function lifecycle(model: Model, h: H): Html {
  const festival = worldOf(model) === 'festival'
  const connected = model.runtimeBackend._tag === 'LocalCompanion'
  const canInspect = !connected || (model.companion._tag === 'Connected' && model.companion.principal?.role === 'operator')
  const plan = model.plan
  const native = plan.source === 'native-alchemy-companion'
  return h.details([h.Class('ee-fold')], [
    h.summary([], ['Where does Alchemy enter?']),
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
      model.labHost ? h.a([h.Href('../#/case/photo-booth/monster')], ['Meet the Alchemy monster']) : h.empty,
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
      h.h2([], [festival ? 'One workflow, five booths' : 'Inside the birthday booth']),
      h.p([], [photo ? 'Station ' + photo.station + ' · photograph ' + photo.seq + ' · ' + photo.id : festival ? 'Follow a photograph through the shared event.' : 'Follow a photograph from the shutter to the family album.']),
    ]),
    h.ol([h.Class('ee-flow')], journey.stages.map(step =>
      h.li([], [h.details([], [h.summary([], [h.strong([], [step.name]), h.span([], [step.value])]), h.p([], [step.detail])])]))),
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
