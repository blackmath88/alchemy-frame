import { build } from 'esbuild'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import express from 'express'

// Compile official TS modules at their pinned commit. Supply a quiet logger and omit the
// Swagger UI static-assets mount. Device drivers and the production admin app never start.
export async function startRestSlice() {
  const lib = resolve('.sources/companion/companion/lib')
  const base = lib + '/Service/RestApi/'
  const entry = [
    [base + 'RestApiRouter.ts', 'createRestApiRouter'],
    [base + 'RestApiTokenStore.ts', 'RestApiTokenStore'],
    [lib + '/Surface/SurfacesRestApi.ts', 'createSurfacesRestApiRouter'],
  ]
    .map(([path, name]) => 'export {' + name + '} from ' + JSON.stringify(path))
    .join('\n')
  const bundle = resolve('.sources/router.mjs')
  await build({
    stdin: { contents: entry, resolveDir: process.cwd() },
    outfile: bundle,
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    plugins: [
      {
        name: 'isolated-host',
        setup(b) {
          b.onResolve({ filter: /Log\/Controller\.js$/ }, () => ({
            path: 'log',
            namespace: 'host',
          }))
          b.onResolve({ filter: /\/SwaggerUi\.js$/ }, () => ({
            path: 'docs',
            namespace: 'host',
          }))
          b.onResolve({ filter: /^@companion-app\/shared\// }, ({ path }) => ({
            path: resolve(
              '.sources/companion/shared-lib/lib',
              path
                .slice('@companion-app/shared/'.length)
                .replace(/\.js$/, '.ts'),
            ),
          }))
          b.onLoad({ filter: /.*/, namespace: 'host' }, ({ path }) => ({
            contents:
              path === 'log'
                ? 'export default {createLogger: () => ({info(){}, debug(){}})}'
                : 'import express from "express"; export const createSwaggerUiRouter = () => express.Router()',
            resolveDir: process.cwd(),
          }))
        },
      },
    ],
  })
  const {
    createRestApiRouter,
    createSurfacesRestApiRouter,
    RestApiTokenStore,
  } = await import(pathToFileURL(bundle))
  const keys = new Map()
  const logger = {
    info() {},
    debug() {},
    child() {
      return this
    },
  }
  const store = new RestApiTokenStore(logger, {
    all: () => Object.fromEntries(keys),
    get: (id) => keys.get(id),
    set: (id, value) => keys.set(id, value),
    delete: (id) => keys.delete(id),
  })
  const syntheticSurface = {
    id: 'frame-demo',
    type: 'Synthetic inventory entry',
    integrationType: 'fixture',
    name: 'Rehearsal',
    displayName: 'Rehearsal (synthetic)',
    isConnected: false,
    size: null,
    brightness: null,
  }
  const inventory = {
    getDevicesList: () => [{ id: 'frame-demo', surfaces: [syntheticSurface] }],
    devicePageGet: () => null,
  }
  const registry = {
    instance: { createRestApiRouter: () => express.Router() },
    surfaces: {
      createRestApiRouter: () =>
        createSurfacesRestApiRouter(logger, inventory, {}),
    },
  }
  const app = express()
  app.use((req, res, next) =>
    req.method === 'GET' ? next() : res.sendStatus(405),
  )
  app.use(
    '/api/v2',
    createRestApiRouter(
      registry,
      { getKey: (key) => key === 'rest_api_enabled' },
      store,
      { appVersion: '5.1.4' },
    ),
  )
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return {
    origin: 'http://127.0.0.1:' + server.address().port,
    store,
    close: async () => {
      keys.clear()
      server.closeAllConnections()
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    },
  }
}
