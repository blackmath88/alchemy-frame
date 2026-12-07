import { capture, toDataUrl } from '../core/image.ts'
import { Option } from 'effect'
import type { Html, HtmlBuilder } from 'foldkit/html'
import { Message } from './message.ts'
import type { Model } from './model.ts'
import { activations, tenants, tenantFor, worldOf, worlds, worldUrl, type World } from './worlds.ts'

type H = HtmlBuilder<Message>
const source = 'https://github.com/blackmath88/alchemy-frame/blob/763d95b9edd2d0a161ddc95c119584624ff41981/'
const link = (label: string, url: string, h: H) => h.a([h.Href(url)], [label])
export const art = (world: World, h: H, variant: string = world) =>
  h.img([h.Class('world-art'), h.Src('./worlds/' + variant + '.svg'), h.Alt('')])

function mast(h: H) {
  return h.header([h.Class('world-mast')], [
    h.a([h.Class('frame-home'), h.Href('?'), h.AriaLabel('FRAME home')], ['FRAME']),
    h.span([], ['Photo booth collection']),
  ])
}

export function landing(h: H): Html {
  return h.main([h.Class('collection')], [
    mast(h),
    h.div([h.Class('collection-intro')], [
      h.h1([], ['One application.', h.br([]), 'Three worlds.']),
      h.p([], ['One typed photo workflow, three ways to run it. Explore how Effect services and Alchemy resources change from a garden party to a festival and a global campaign.']),
    ]),
    h.nav([h.Class('world-posters'), h.AriaLabel('Explore the three worlds')],
      (['birthday','festival','campaign'] as const).map((world, index) =>
        h.keyed('a')(world, [h.Class('world-poster ' + world), h.Href(worldUrl(world,world === 'festival' ? 'overview' : 'booth'))], [
          art(world, h),
          h.div([h.Class('poster-copy')], [
            h.span([h.Class('poster-index')], [String(index + 1).padStart(2, '0')]),
            h.h2([], [worlds[world].title]),
            h.p([], [worlds[world].description]),
            h.span([h.Class('poster-launch')], [world === 'campaign' ? 'Open local simulation' : world === 'festival' ? 'Open festival' : 'Open booth', h.span([h.AriaHidden(true)], ['↗'])]),
          ]),
        ]))),
  ])
}

export function campaignNav(model: Model, h: H) {
  return h.nav([h.Class('activation-links'), h.AriaLabel('Campaign activations')], [
    ...tenants.map(tenant => h.keyed('a')(tenant, [h.Href(worldUrl('campaign','booth',tenant)), h.Class(tenantFor(model) === tenant ? 'selected' : '')], [activations[tenant].title])),
    link('Central overview', worldUrl('campaign','central'), h),
  ])
}

export function worldHeading(model: Model, h: H) {
  const world = worldOf(model)
  const activation = activations[tenantFor(model)]
  const variant = world === 'campaign' && tenantFor(model) !== 'music' ? tenantFor(model) : world
  return h.aside([h.Class('world-bill')], [
    h.div([h.Class('bill-art')], [art(world,h,variant)]),
    h.div([h.Class('bill-copy')], [
      h.p([h.Class('bill-locator')], [world === 'birthday' ? 'Leni’s garden party' : world === 'festival' ? 'Festival photo stations' : 'Fictional campaign · local simulation']),
      h.h1([], [world === 'campaign' ? 'Cola Coca / ' + activation.title : worlds[world].title]),
      h.p([], [world === 'campaign' ? activation.location + ' · Station ' + activation.station : world === 'birthday' ? 'Take a party portrait for the family album.' : 'Pick a station and take a lakeshore portrait.']),
      world === 'campaign' ? campaignNav(model,h) : world === 'festival' ? h.div([h.Class('activation-links')], [
        link('Public stage',worldUrl(world,'stage'),h),link('Visitor claim',worldUrl(world,'claim'),h),
      ]) : h.empty,
    ]),
  ])
}

export const howButton = (h: H) => h.button([h.Class('text-control'), h.OnClick(Message.ClickedHow())], ['How it works'])

function explanation(summary: string, snippet: string, path: string, h: H) {
  return h.details([h.Class('code-fold')], [
    h.summary([], [summary]), h.pre([], [h.code([], [snippet])]), link('Read implementation ↗',source + path,h),
  ])
}

export function how(model: Model, h: H) {
  const world = worldOf(model)
  const companion = model.runtimeBackend._tag === 'LocalCompanion'
  const native = model.plan.source === 'native-alchemy-companion'
  const storage = companion ? 'SQLite + local originals' : model.runtimeBackend._tag === 'BrowserIndexedDb' ? 'IndexedDB' : 'Browser memory'
  return h.main([h.Class('world-page ' + world)], [
    mast(h), h.div([h.Class('how-intro')], [
      h.div([], [h.p([], [worlds[world].title]), h.h1([], ['How it works']), h.p([], [worlds[world].delta])]),
      art(world,h),
    ]),
    h.button([h.Class('btn-dark'), h.OnClick(Message.ClickedCloseHow())], ['Return to workspace']),
    h.section([h.Class('how-section')], [
      h.h2([], ['Follow a photograph']),
      h.ol([h.Class('resource-path')], [
        h.li([], ['Input', h.strong([], [model.camera._tag === 'LiveWebcam' ? 'Consented camera' : model.camera._tag === 'Synthetic' ? 'Synthetic fixture' : 'Camera unavailable'])]),
        h.li([], ['Workflow', h.strong([], ['Capture → review → save'])]),
        h.li([], ['Originals', h.strong([], [storage])]),
        h.li([], ['Printing', h.strong([], [world === 'campaign' ? 'Regional queue · design only' : model.composer.printCapability._tag === 'None' ? 'Off' : companion ? 'See current runtime binding' : 'Browser-local queue'])]),
        h.li([], ['Delivery',h.strong([], [world === 'campaign' ? 'Local download' : 'Album and claim'])]),
      ]),
      h.p([], [world === 'campaign' ? 'Three activation keys partition synthetic originals on this browser. A separate projection stores saved and approved counts together with each album write.' : companion ? 'The companion serves the event on loopback. The browser controls camera consent. Hardware and network delivery require their own setup.' : 'The browser runs the workflow and holds the album. The local companion provides a separate installation with filesystem originals, station clients and optional digital spooling.']),
    ]),
    h.section([h.Class('how-section')], [
      h.h2([], ['Code behind the booth']),
      explanation('PhotoStore capability contract', 'readonly putIfAbsent: (key: string, bytes: Uint8Array) => Effect.Effect<boolean, StorageUnavailable>;','browser/src/core/services.ts#L19-L29',h),
      explanation('Shared Effect workflow', 'const registry = yield* Registry;\nconst store = yield* PhotoStore;\nconst queue = yield* JobQueue;', 'browser/src/core/booth.ts', h),
      explanation('Browser service Layer', 'Layer.mergeAll(MemoryStore(world), LocalJobQueue(world), FixtureCaptioner(world), WorldFaults(world), WorldRegistry(world), LocalPrintSpooler(world))','browser/src/core/local.ts',h),
      explanation('Local Alchemy Stack, providers and Outputs', "const workspace = yield* Workspace('workspace', workspaceProps)\nconst catalog = yield* CatalogResource('catalog', {\n  directory: workspace.directory,\n})", 'companion/workspace.mjs', h),
      explanation('Local provider binding and stack Outputs', "const provider = Provider.succeed(Workspace, { … })\nproviders: Layer.mergeAll(provider, catalogProvider, spoolProvider, virtualIppProvider)\n\nreturn { directory: catalog.directory, profile: workspace.profile, printCapability: 'none' }", 'companion/workspace.mjs#L180-L235', h),
      h.p([], [world === 'campaign' ? 'Vision · Each region would bind its own store, queue, retention and identity policy. This browser uses the existing Effect workflow and local stores.' : 'Alchemy manages the companion workspace, catalog and selected spool. Effect adapters bind runtime capabilities. Camera permission and physical devices remain external.']),
    ]),
    h.section([h.Class('how-section')], [
      h.h2([], [world === 'campaign' ? 'Simulation evidence' : native ? 'Companion plan' : 'Fixture plan']),
      world === 'campaign' ? h.p([], ['Current activation · ' + activations[tenantFor(model)].location + ' · ' + model.album.photos.length + ' saved']) :
        h.div([], [h.p([], [model.plan.provenance]), h.ul([h.Class('evidence-rows')], model.plan.resources.map(row => h.keyed('li')(row.id, [], [h.strong([], [row.type]), row.action]))),
          h.p([], [model.plan.edges.map(edge => edge.join(' → ')).join(' · ')]), ...model.plan.outputsSummary.map(line => h.p([], [line]))]),
      h.h3([], ['Recent receipts']), h.p([], [model.album.receipts.slice(0,3).join(' · ') || 'No activity receipts in this session.']),
      link('Recorded native lifecycle ↗',source + 'evidence/v2/lifecycle-receipt.json',h),
      world !== 'campaign' && (!companion || (model.companion._tag === 'Connected' && model.companion.principal?.role === 'operator')) ? h.p([], [link('Open advanced composer',worldUrl(world,'composer') + (companion ? '&host=companion' : ''),h)]) : h.empty,
    ]),
  ])
}

export function campaignDesk(model: Model, h: H) {
  return h.main([h.Class('world-page campaign')], [mast(h), worldHeading(model,h),
    h.h2([], ['Activation review']), h.p([], ['Approval contributes to the central count. Originals stay in this activation.']),
    ...model.album.photos.map(photo => h.keyed('div')(photo.id, [h.Class('moderation-row')], [
      h.img([h.Src(photo.imageDataUrl), h.Alt('Synthetic capture ' + photo.seq)]), h.span([], ['Photo ' + photo.seq]),
      h.button([h.Class('btn-dark'), h.OnClick(photo.approved ? Message.ClickedWithdrawPhoto({ photoId: photo.id, station: photo.station }) : Message.ClickedApprovePhoto({photoId: photo.id, station: photo.station}))], [photo.approved ? 'Withdraw approval' : 'Approve']),
    ])), model.album.photos.length ? h.empty : h.p([], ['No photos to review yet.']),
    h.button([h.Class('btn-outline'), h.OnClick(Message.ClickedReturnToBooth())], ['Back to booth']), howButton(h),
    h.p([h.Role('status')], [model.status.message]),
  ])
}

export function central(model: Model,h: H) {
  return h.main([h.Class('world-page campaign central')], [mast(h),
    h.div([h.Class('how-intro')], [h.div([], [h.p([], ['Cola Coca · local simulation']), h.h1([], ['Central overview']), h.p([], ['Saved and approved totals from the three synthetic activations on this device.'])]), art('campaign',h)]),
    Option.match(model.campaignCounts, { onNone: () => h.p([h.Role('status')], [model.status._tag === 'Failed' ? model.status.message : 'Reading activation totals…']), onSome: counts =>
      h.table([h.Class('counts-table')], [h.thead([], [h.tr([], [h.th([], ['Activation']),h.th([], ['Saved']),h.th([], ['Approved']),h.th([], ['Shared fixture'])])]),h.tbody([],counts.map(row => h.keyed('tr')(row.tenant,[],[h.th([], [row.tenant]),h.td([], [String(row.saved)]),h.td([], [String(row.approved)]),h.td([], [row.exampleSeq ? h.img([h.Class('public-example'), h.Src(toDataUrl(capture(38 + tenants.findIndex(t => activations[t].title === row.tenant) * 58,row.exampleSeq))),h.Alt('Illustrative reconstruction from approved fixture settings')]) : '—'])])))]) }),
    h.button([h.Class('btn-outline'),h.OnClick(Message.RequestedRefreshAlbum())], ['Refresh counts']),
    h.p([], ['Governance · Tenant review controls the approved total. Only the approved fixture setting is shared. The overview redraws its illustration from that setting.']),
    campaignNav(model,h),
  ])
}
