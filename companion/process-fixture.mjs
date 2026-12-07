import { toWebHandler } from 'effect/http/HttpEffect'

// One invocation is one completely independent database connection and runtime.
import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'

const [root, method, path, encoded] = process.argv.slice(2)
const origin = 'http://127.0.0.1:41819'
const scopes = new Map([
  ['key', { event: 'festival', station: 'E', role: 'station' }],
])
const app = new Catalog(root, { scopes })
const body = encoded && Buffer.from(encoded, 'base64')
const request = new Request(new URL(path, origin), {
  method,
  body,
  headers: {
    authorization: 'Bearer key',
    ...(body ? { 'content-length': String(body.length) } : {}),
  },
})
const response = await toWebHandler(application(app, origin))(request)
console.log(
  JSON.stringify({
    status: response.status,
    body: Buffer.from(await response.arrayBuffer()).toString('base64'),
  }),
)
app.db.close()
