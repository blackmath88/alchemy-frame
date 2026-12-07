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
import { acceptClientLink } from './client.ts'
import { stopWebcam } from './webcam.ts'
import '../style.css'

acceptClientLink()
addEventListener('keydown', event => {
  if (event.key === 'Escape') document.getElementById('booth-display')?.classList.remove('expanded-display')
})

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
    init: () => {
      const initialized = initFor(initialOptions)()
      return new URLSearchParams(location.search).get('host') === 'companion'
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
