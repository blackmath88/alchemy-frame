import { Effect, Option } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'
import { Mount } from 'foldkit'
import { festivalMapOf } from './projection.ts'
import { Message } from './message.ts'
import { StationLiteral, PrintCapability, type Model, type PhotoRecord, type StationId } from './model.ts'
import { stationNames, worldOf } from './worlds.ts'
import { mountScenicReplay, publicScenicPreview, scenicPoster, scenicSources } from './cameraSources.ts'

type H = HtmlBuilder<Message>
const stations: readonly StationId[] = ['A', 'B', 'C', 'D', 'E']
export function eventUrl(model: Model, page: string, station?: StationId): string {
  const world = worldOf(model)
  const p = new URLSearchParams({mode: world, view: page})
  if (model.applicationOnly) p.set('shell', 'application')
  if (world === 'festival' && model.festivalPerspective === 'wall') p.set('perspective', 'wall')
  if (station) p.set('station', station)
  if (world === 'festival' && model.sessionScope.startsWith('lakeside-')) {
    const scope = model.sessionScope.slice('lakeside-'.length)
    if (scope !== 'practice') p.set('session', scope)
  }
  if (model.runtimeBackend._tag === 'BrowserMemory') p.set('store', 'memory')
  if (model.companionRoute || model.runtimeBackend._tag === 'LocalCompanion' || model.companionDelivery) {
    if (page === 'claim') p.set('delivery','companion')
    else p.set('host','companion')
  }
  return '?' + p
}

function activePage(model: Model) {
  if (model.workspaceMode._tag === 'OperatorInfra') return 'composer'
  if (model.surface === 'product') return model.workspaceMode._tag === 'OperatorEvents' ? 'operations' : 'booth'
  return model.surface
}

export function eventShell(model: Model, h: H, content: Html, explainer: Html): Html {
  const world = worldOf(model)
  if (model.kiosk) return h.main([h.Class('frame-kiosk booth-shell ' + world)], [content])
  const festival = world === 'festival'
  const page = activePage(model)
  const principal = model.companion._tag === 'Connected' ? model.companion.principal : undefined
  const stationScoped = principal?.role === 'station'
  const visitor = page === 'claim'
  const publicDisplay = principal?.role === 'display'
  const perspective = visitor ? 'Visitor' : page === 'stage' ? 'Stage display' : page === 'booth' ? (festival ? 'Station ' + model.selectedStation : 'Guest booth') : festival ? 'Festival organiser' : 'Event host'
  function item(label: string, dest: string, id?: StationId) {
    const current = page === dest && (!id || id === model.selectedStation)
    return h.a([h.Href(eventUrl(model,dest,id)),h.Class(current ? 'rail-current' : ''), h.AriaCurrent(current ? 'page' : 'false')], [label])
  }
  const nav = visitor || publicDisplay
    ? [item(visitor ? 'Retrieve photo' : 'Stage display',visitor ? 'claim' : 'stage')]
    : stationScoped
      ? [item('Photo booth','booth',model.selectedStation)]
      : festival
        ? [item('Festival overview','overview'), ...stations.map(id => item(id === 'E' ? 'Artist booth E' : 'Photo booth ' + id, 'booth',id)),item('Stage display','stage'),item('Visitor website','claim'),item('Printing','printing'),item('Event setup','setup')]
        : [item('Photo booth','booth'),item('Album','album'),item('Event setup','setup')]
  const standalone = new URLSearchParams(eventUrl(model, page, page === 'booth' ? model.selectedStation : undefined))
  standalone.set('shell', 'application')
  const privateClient = model.companionRoute || model.companionDelivery || model.runtimeBackend._tag === 'LocalCompanion'
  const app = h.section([h.Id('frame-application'), h.Class('event-app booth-shell ' + world), h.AriaLabel('FRAME application')], [
    h.header([h.Class('application-bar')], [
      h.div([h.Class('application-brand')], [h.strong([], ['FRAME']), h.span([], ['Infrastructure for experiences'])]),
      h.div([h.Class('application-actions')], [
        model.applicationOnly ? h.empty : h.a([h.Href('?' + standalone), h.Target(privateClient ? '_top' : '_blank'), h.Rel('noopener')], ['Open standalone ↗']),
        h.button([h.OnClick(Message.RequestedApplicationFullscreen())], [
          h.span([h.Class('application-enter')], [model.applicationExpanded ? 'Exit expanded view' : 'Full screen app']), h.span([h.Class('application-exit')], ['Exit full screen']),
        ]),
      ]),
    ]),
    h.div([h.Class('app-grid')], [
      h.aside([h.Class('app-rail')], [
        h.div([h.Class('rail-identity')], [
          h.img([h.Src('./worlds/' + world + '.svg'),h.Alt('')]),
          h.div([], [h.strong([], [festival ? 'Lakeside Festival' : 'The Birthday']),h.p([], [perspective])]),
        ]),
        h.nav([h.AriaLabel('Event navigation')], nav),
        h.div([h.Class('rail-returns')], [
          h.a([h.Href('?'),h.Target('_top'),h.Class('rail-back')], ['← All worlds']),

        ]),
      ]),
      h.div([h.Class('app-column')], [
        festival && page === 'booth' && !stationScoped
          ? h.a([h.Class('booth-return'), h.Href(eventUrl(model,'overview'))], ['← ' + (model.festivalPerspective === 'wall' ? 'Monitor wall' : 'Festival grounds')]) : h.empty,
        content,
      ]),
    ]),
  ])
  return h.main([h.Class((model.applicationOnly ? 'frame-standalone' : 'frame-exhibit') + (model.applicationExpanded ? ' frame-window-expanded' : ''))], [
    app,
    model.applicationOnly || publicDisplay ? h.empty : explainer,
  ])
}

function displayTitle(h:H, title:string, context?:string) {
  return h.header([h.Class('app-title')], [h.h1([], [title]),context ? h.p([], [context]) : h.empty])
}

export function visitorWorkspace(model:Model,h:H) {
  return h.section([h.Class('visitor-workspace')], [
    displayTitle(h,'Pick up your photograph',model.companionDelivery ? 'Use the claim from your booth.' : 'Use the ticket saved in this browser profile.'),
    h.label([h.For('visitor-ticket')], ['Photo claim']),
    h.div([h.Class('claim-form-row')], [
      h.input([h.Id('visitor-ticket'),h.Class('text-input'),h.AriaLabel('Claim ticket'),h.Placeholder('Ticket or private claim link'),h.Value(model.claimInput),h.OnInput(value => Message.UpdatedClaimInput({value}))]),
      h.button([h.Class('btn-dark'),h.Disabled(!model.claimInput.trim() || model.status._tag === 'Working'),h.OnClick(Message.ClickedRetrieveClaim())], ['Retrieve original']),
    ]),
    h.p([h.Role('status')],[model.status._tag === 'Failed' ? model.status.message : model.maybeClaimedPhoto._tag === 'Some' ? 'Your original is ready.' : '']),
    Option.match(model.maybeClaimedPhoto,{onNone: () => h.empty,onSome: photo => h.figure([], [h.img([h.Class('claimed-img'),h.Src(photo.imageDataUrl),h.Alt('Claimed original')]),h.figcaption([], [h.a([h.Class('btn-dark'),h.Href(photo.imageDataUrl),h.Download(photo.imageDataUrl.startsWith('data:image/bmp') ? 'original.bmp' : 'original.png')], ['Download original'])])])}),
  ])
}

export function stageWorkspace(model:Model,h:H) {
  const approved = model.album.photos.filter(p => p.approved)
  return h.section([h.Class('stage-workspace')], [
    displayTitle(h, 'Lakeside stage', 'Approved festival photographs'),
    h.a([h.Target('_self'),h.Href(eventUrl(model,'stage')+'&publication=web')], ['Open festival website']),
    approved.length ? h.div([h.Class('stage-grid')], approved.slice().reverse().map(photo => h.keyed('figure')(photo.id,[], [
      h.img([h.Src(photo.imageDataUrl),h.Alt('Approved photo ' + photo.seq)]),
      h.figcaption([], [stationNames[photo.station] + ' · ' + photo.seq]),
    ]))) : h.div([h.Class('stage-standby')], [h.img([h.Src('./worlds/festival.svg'),h.Alt('')]),h.p([], ['Waiting for the first approved photograph.'])]),
    model.status._tag === 'Failed' ? h.p([h.Role('status')],[model.status.message]) : h.empty,
  ])
}

export function birthdayAlbum(model:Model,h:H) {
  return h.section([], [
    displayTitle(h,'Family album',model.album.photos.length + ' saved · Leni’s birthday'),
    model.album.photos.length ? h.div([h.Class('family-photos')], model.album.photos.slice().reverse().map(photo =>
      h.keyed('button')(photo.id,[h.AriaLabel('Open photo ' + photo.seq),h.OnClick(Message.ClickedSelectFilmstripPhoto({photoId:photo.id}))],[
        h.img([h.Src(photo.imageDataUrl),h.Alt('Saved photo ' + photo.seq)]),h.span([], ['Photo ' + photo.seq]),
      ]))) : h.p([], ['Saved photographs will appear here.']),
    h.a([h.Class('text-control'),h.Href(eventUrl(model,'booth'))], ['Open photo booth']),
  ])
}

function processButton(photo: PhotoRecord,h:H, label:string) {
  return h.button([h.Class('btn-outline'),h.OnClick(Message.ClickedProcessPrint({photoId:photo.id}))], [label])
}

export function printingWorkspace(model: Model,h:H) {
  const queued = model.album.photos.filter(p => Option.isNone(p.maybePrintReceipt))
  const done = model.album.photos.filter(p => Option.isSome(p.maybePrintReceipt))
  return h.section([], [
    displayTitle(h,'Print desk', model.runtimeBackend._tag === 'LocalCompanion' ? 'Local companion · digital print jobs' : 'Rehearsal · digital print jobs'),
    h.p([], [queued.length + ' available · ' + done.length + ' with a print receipt']),
    !model.album.consumerReady && model.runtimeBackend._tag !== 'LocalCompanion' ? h.p([h.Role('status')],['Digital print processing is paused. Pending photographs stay in the album.']) : h.empty,
    ...queued.map(p => h.keyed('article')(p.id,[h.Class('desk-row')],[h.img([h.Src(p.imageDataUrl),h.Alt('Photo ' + p.seq)]),h.strong([], [stationNames[p.station] + ' · ' + p.seq]),processButton(p,h,'Queue digital print')])),
    ...done.map(p => h.keyed('article')(p.id,[h.Class('desk-row')],[h.img([h.Src(p.imageDataUrl),h.Alt('Photo ' + p.seq)]),h.div([], [h.strong([], [stationNames[p.station] + ' · ' + p.seq]),h.p([], [Option.getOrElse(p.maybePrintReceipt, () => '')])])])),
    model.status._tag === 'Failed' ? h.p([h.Role('status')], [model.status.message]) : h.empty,
  ])
}

export function setupWorkspace(model:Model,h:H,runtime:Html) {
  const festival = worldOf(model) === 'festival'
  const connected = model.runtimeBackend._tag === 'LocalCompanion'
  return h.section([h.Class('setup-workspace')], [
    displayTitle(h,'Event setup', festival ? 'Lakeside Festival' : 'Leni’s birthday'),
    !festival ? h.a([h.Class('btn-dark'),h.Href('?party=setup' + (connected || model.companionRoute ? '&host=companion' : ''))], ['Set up your party']) : h.empty,
    h.h2([], ['Camera and display']),
    h.p([], ['Local replay · ' + scenicSources[festival ? model.selectedStation : 'birthday'].label]),
    h.details([h.Class('source-reference')], [h.summary([], ['External scenic preview']),h.p([], ['Rome skyline · live viewing on the provider’s player. Capture uses local inputs.']),h.a([h.Href(publicScenicPreview.url),h.Target('_blank'),h.Rel('noopener noreferrer')], ['Watch Rome skyline ↗'])]),
    h.p([], ['Webcam permission is requested at the booth. The camera stays off until you enable it.']),
    h.a([h.Class('btn-outline'),h.Href(eventUrl(model,'kiosk',festival ? model.selectedStation : undefined))], ['Open kiosk']),
    h.h2([], ['Album storage']),runtime,
    h.h2([], ['Optional digital printing']),
    connected ? h.a([h.Class('text-control'),h.Href(eventUrl(model,'composer'))], ['Configure the companion print service']) : h.button([h.Class('btn-outline'),h.AriaPressed(model.composer.printCapability._tag !== 'None' ? 'true':'false'),h.OnClick(Message.UpdatedComposerConfig({config:{...model.composer,printCapability:model.composer.printCapability._tag === 'None' ? PrintCapability.FileSpool() : PrintCapability.None()}}))], [model.composer.printCapability._tag === 'None' ? 'Enable digital queue' : 'Disable digital queue']),
    h.p([], ['The system print dialog is available for each saved original.']),
    festival ? h.details([h.Class('source-reference')], [h.summary([], ['Advanced event operations']),h.a([h.Href(eventUrl(model,'operations'))],['Open moderation and claim tools'])]) : h.empty,
    model.status._tag === 'Failed' ? h.p([h.Role('status')], [model.status.message]) : h.empty,
  ])
}

// Each visible, enabled station owns at most one replay. Leaving the wall,
// hiding the page or scrolling a tile away releases the media source itself.
const AttachMonitor = Mount.define('AttachMonitor', {
  args: {source: StationLiteral},
  messages: [Message.CompletedAttachMonitor],
  execute: ({element, source}) => Effect.acquireRelease(Effect.sync(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let release: (() => void) | undefined
    const sync = () => {
      if (visible && !document.hidden && !motion.matches) {
        release ??= mountScenicReplay(element, source)
      } else if (release) {
        release()
        release = undefined
        element.setAttribute('poster', scenicPoster(source))
        element.setAttribute('data-playback','poster')
      }
    }
    const observer = new IntersectionObserver(entries => {
      visible = entries.at(-1)?.isIntersecting ?? false
      sync()
    })
    observer.observe(element)
    document.addEventListener('visibilitychange', sync)
    motion.addEventListener('change', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', sync)
      release?.()
    }
  }), dispose => Effect.sync(dispose)).pipe(Effect.as(Message.CompletedAttachMonitor())),
})

function stationViews(model: Model, stage: Html, h: H): Html {
  const wall = model.festivalPerspective === 'wall'
  const presence = Option.getOrUndefined(model.presence)
  return h.div([h.Class('venue-stations ' + (wall ? 'monitor-wall' : 'grounds-roster'))], [...festivalMapOf(model).stations.map(station => {
    const id = station.id
    const active = station.enabled && station.registered
    const preview = active && (wall || Option.contains(model.previewStation,id))
    const last = model.album.photos.filter(photo => photo.station === id).at(-1)
    const count = presence?.stations.filter(connected => connected === id).length
    return h.keyed('article')(id, [h.Class('venue-station')], [
      h.a([h.Class('station-image'),h.Href(eventUrl(model,'booth',id)),h.AriaLabel('Open station ' + id)], [
        preview ? h.video([h.Class('scenic-replay'),h.Poster(scenicPoster(id)),h.Muted(true),h.Playsinline(true),h.OnMount(AttachMonitor({source:id})),h.AriaLabel('Local scenic replay at station ' + id)])
          : h.img([h.Src(scenicPoster(id)),h.Alt('Scenic replay poster for station ' + id)]),
        h.span([], [id]),
      ]),
      h.div([h.Class('station-info')], [
        h.h3([], [h.a([h.Href(eventUrl(model,'booth',id))], [stationNames[id]])]),
        h.p([], [active ? (wall ? 'Local replay · ' + scenicSources[id].label : (id === 'E' ? 'Artist booth' : 'Visitor booth')) : station.registered ? 'Outside station configuration' : 'Awaiting registration']),
        h.p([], [station.photoCount + ' saved · ' + (count === undefined ? 'checking presence' : count + ' checked in')]),
        !wall && active ? h.button([h.Class('text-control'),h.AriaPressed(preview?'true':'false'),h.AriaLabel((preview ? 'Stop preview' : 'Play scenic replay')+' at station '+id),h.OnClick(Message.ToggledStationPreview({station:id}))], [preview ? 'Stop preview' : 'Play scenic replay']) : h.empty,
        last ? h.div([h.Class('station-last')], [h.img([h.Src(last.imageDataUrl),h.Alt('Latest saved photo at station '+id)]),h.span([],['Last saved · '+last.seq])]) : h.empty,
      ]),
    ])
  }), ...(wall ? [stage] : [])])
}

export function festivalWorkspace(model:Model,h:H,map:Html) {
  const companion = model.runtimeBackend._tag === 'LocalCompanion'
  const presence = Option.getOrUndefined(model.presence)
  const approved = model.album.photos.filter(p => p.approved)
  const artists = model.album.photos.filter(p => p.station === 'E')
  const printCount = model.album.photos.filter(p => Option.isSome(p.maybePrintReceipt)).length
  const stage = h.div([h.Class('stage-output')], [
      h.div([], [h.h2([], ['Stage output']), h.p([], [approved.length ? approved.length + ' approved for display' : 'Waiting for an approved photograph']), h.p([], [presence ? `${presence.displays} display ${presence.displays === 1 ? 'client' : 'clients'} checked in` : 'Checking display presence']), h.a([h.Href(eventUrl(model,'stage'))], ['Open stage display →'])]),
      approved.length ? h.img([h.Src(approved[approved.length - 1]!.imageDataUrl),h.Alt('Approved stage photograph')]) : h.empty,
    ])
  return h.section([h.Class('festival-control')], [
    h.header([h.Class('festival-mast')], [h.div([], [h.p([],['Lakeside Festival']),h.h1([], ['Festival overview'])]),h.img([h.Src('./worlds/festival.svg'),h.Alt('')])]),
    h.nav([h.Class('perspective-switch'), h.AriaLabel('Festival perspective')], [
      ...(['grounds', 'wall'] as const).map(lens => {
        const params = new URLSearchParams(eventUrl(model,'overview'))
        params.set('perspective', lens)
        return h.a([h.Href('?' + params), h.AriaCurrent(model.festivalPerspective === lens ? 'page' : 'false')], [lens === 'grounds' ? 'Festival grounds' : 'Monitor wall'])
      }),
    ]),
    model.festivalPerspective === 'grounds' ? map : h.empty,
    h.div([h.Class('station-section-title')], [
      h.h2([], [model.festivalPerspective === 'wall' ? 'Station inputs' : 'Photo booths']),
      h.span([], [companion ? 'Private companion' : 'Browser rehearsal']),
    ]),
    model.festivalPerspective === 'wall' ? h.p([h.Class('monitor-caption')], ['Local scenic replays play while in view. Station check-ins and saved photographs are reported separately.']) : h.empty,
    stationViews(model,stage,h),
    model.festivalPerspective === 'grounds' ? stage : h.empty,
    h.div([h.Class('venue-services')],[
      h.a([h.Href(eventUrl(model,'claim'))],[h.strong([], ['Visitor website']),h.span([], ['Retrieve with a photo claim'])]),
      h.a([h.Href(eventUrl(model,'printing'))],[h.strong([], ['Print desk']),h.span([], [printCount+' digital receipts'])]),
      h.a([h.Href(eventUrl(model,'setup'))],[h.strong([], ['Shared album']),h.span([],[(companion?'SQLite + filesystem':'IndexedDB on this profile')+' · '+model.album.photos.length+' saved'])]),
    ]),
    h.p([h.Class('venue-processing')], [companion ? 'Processing · companion catalog records saves and spool receipts.' : 'Processing · ' + model.album.photos.filter(p => Option.isSome(p.maybeThumbDataUrl)).length + ' prepared thumbnails · print consumer ' + (model.album.consumerReady ? 'ready' : 'paused')]),
    h.div([h.Class('station-section-title')],[h.h2([],['Artist review']),h.span([], ['Station E'])]),
    !model.album.expanded && !companion ? h.button([h.Class('btn-dark'),h.OnClick(Message.ClickedRegisterArtistStation())],['Register artist booth']) : h.empty,
    ...(artists.length ? artists.slice().reverse().map(p => h.keyed('article')(p.id,[h.Class('desk-row')],[
      h.img([h.Src(p.imageDataUrl),h.Alt('Artist photograph '+p.seq)]),h.div([], [h.strong([], ['Artist photograph '+p.seq]),h.p([], [p.approved ? 'On stage' : 'Private · awaiting approval'])]),
      !companion && Option.isNone(p.maybeThumbDataUrl) ? h.button([h.Class('btn-outline'),h.OnClick(Message.ClickedPrepareArtist({photoId:p.id}))], ['Process for review']) :
        h.button([h.Class('btn-dark'),h.OnClick(p.approved ? Message.ClickedWithdrawPhoto({photoId:p.id,station:p.station}) : Message.ClickedApprovePhoto({photoId:p.id,station:p.station}))],[p.approved?'Withdraw from stage':'Approve for stage']),
    ])) : [h.p([], ['Artist photographs arrive here for review before appearing on stage.'])]),
    h.a([h.Target('_self'),h.Href(eventUrl(model,'stage') + (companion ? '&publication=network' : '&publication=web'))], [companion ? 'Explore the venue network' : 'Open festival website']),
    h.details([h.Class('venue-map')], [h.summary([], ['Venue map']),map]),
    h.button([h.Class('text-control'),h.OnClick(Message.RequestedRefreshAlbum())], ['Refresh booth photos']),
    model.status._tag === 'Failed' ? h.p([h.Role('status')],[model.status.message]) : h.empty,
  ])
}
