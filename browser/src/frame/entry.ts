// Browser runtime entrypoint only. Pure Foldkit definitions live in main.ts.
import { Runtime } from 'foldkit'

import {
  Model,
  initFor,
  makeSubscriptions,
  parseInitialRoute,
  update,
  view,
} from './main.ts'
import { stopWebcam } from './webcam.ts'
import '../style.css'

const initialOptions = parseInitialRoute(location.search)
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

Runtime.run(
  Runtime.makeApplication({
    Model,
    init: initFor(initialOptions),
    update,
    view,
    subscriptions: makeSubscriptions(channel),
    devTools: false,
    container: document.getElementById('root'),
  }),
)
