// Browser runtime entrypoint only. Pure Foldkit definitions live in main.ts.
import { Runtime } from 'foldkit'

import {
  Model,
  Message,
  initFor,
  makeSubscriptions,
  parseInitialRoute,
  update,
  view,
} from './main.ts'
import { acceptClientLink, companionAvailable } from './client.ts'
import { stopWebcam } from './webcam.ts'
import { runParty } from '../core/party/app.ts'
import { publicationRoute, runPublication } from './festival/surface.ts'
import '../style.css'

const partyRoute = new URLSearchParams(location.search).get('party')
if (partyRoute === 'setup' || partyRoute === 'wall' || partyRoute === 'join') {
  if (partyRoute === 'setup') acceptClientLink()
  runParty(partyRoute)
} else startBooth()

function startBooth() {
acceptClientLink()
addEventListener('keydown', event => {
  if (event.key === 'Escape') document.getElementById('booth-display')?.classList.remove('expanded-display')
})

const initialOptions = {...parseInitialRoute(location.search, companionAvailable()), labHost: /^\/frame\/(index\.html)?$/.test(location.pathname)}
// Keep same-event navigation in its Foldkit application. Native links still
// support open-in-new-tab, bookmarks and independent station launches.
function notifyRoute() { window.dispatchEvent(new Event('frame-event-route')) }
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('.event-app a[href]') : null
  if (!anchor || anchor.hasAttribute('target') || anchor.hasAttribute('download')) return
  const next = new URL(anchor.getAttribute('href')!, location.href)
  const here = new URL(location.href)
  if (next.origin !== here.origin || next.pathname !== here.pathname || !next.searchParams.has('mode') || next.hash) return
  const route = parseInitialRoute(next.search)
  if (route.sessionScope !== initialOptions.sessionScope || next.searchParams.get('host') !== here.searchParams.get('host') || next.searchParams.get('delivery') !== here.searchParams.get('delivery')) return
  if (route.surface === 'how' || route.workspaceMode._tag === 'OperatorInfra' || initialOptions.surface === 'how') return
  event.preventDefault()
  history.pushState({frameEvent:true}, '', next.href)
  notifyRoute()
  window.scrollTo(0, 0)
})
window.addEventListener('popstate', () => {
  if (parseInitialRoute(location.search).sessionScope === initialOptions.sessionScope && new URLSearchParams(location.search).has('mode')) notifyRoute()
  else window.location.reload()
})
const channel =
  typeof BroadcastChannel === 'function'
    ? new BroadcastChannel('frame/' + initialOptions.sessionScope)
    : undefined

addEventListener(
  'pagehide',
  () => {
    stopWebcam()
    channel?.close()
  },
  { once: true },
)

const publication = publicationRoute(location.search)
if (publication) runPublication(publication, initialOptions.sessionScope, Boolean(initialOptions.companionRoute))
else Runtime.run(
  Runtime.makeApplication({
    Model,
    init: () => {
      const initialized = initFor(initialOptions)()
      return !initialOptions.companionDelivery && initialOptions.companionRoute
        ? update(initialized.model, Message.ClickedConnectCompanion())
        : initialized
    },
    update,
    view,
    subscriptions: makeSubscriptions(channel),
    devTools: false,
    container: document.getElementById('root'),
  }),
)
}
