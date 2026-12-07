import { isResolved } from 'alchemy/Diff'
import * as Provider from 'alchemy/Provider'
import { Resource } from 'alchemy/Resource'
import { Stack } from 'alchemy/Stack'
import { localState } from 'alchemy/State/LocalState'
import { Effect, Layer } from 'effect'
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  unlinkSync,
} from 'node:fs'
import { join } from 'node:path'

import { Catalog } from './catalog.mjs'

const Workspace = Resource('FRAME.Workspace')
const Spool = Resource('FRAME.FileSpool')
const CatalogResource = Resource('FRAME.Catalog')

export function workspaceStack(root, profile, enabled = true, operations = []) {
  const directory = join(root, 'event')
  const owner = join(directory, '.owner')
  const registration = join(directory, 'profile.json')
  const assertOwner = instance => {
    if (
      !lstatSync(directory).isDirectory() ||
      readFileSync(owner, 'utf8') !== instance
    )
      throw new Error('unowned workspace')
  }
  const provider = Provider.succeed(Workspace, {
    diff: ({ news, instanceId }) =>
      Effect.sync(() => {
        assertOwner(instanceId)
        const current =
          existsSync(registration) && readFileSync(registration, 'utf8')
        return { action: current === JSON.stringify(news) ? 'noop' : 'update' }
      }),
    reconcile: ({ news, instanceId }) =>
      Effect.sync(() => {
        if (!existsSync(directory)) {
          mkdirSync(directory, { mode: 0o700 })
          writeFileSync(owner, instanceId, { flag: 'wx', mode: 0o600 })
        }
        assertOwner(instanceId)
        const temporary = join(directory, randomUUID())
        writeFileSync(temporary, JSON.stringify(news), {
          flag: 'wx',
          mode: 0o600,
        })
        renameSync(temporary, registration)
        operations.push('register')
        return { directory, profile: news.profile }
      }),
    delete: ({ instanceId }) =>
      Effect.sync(() => {
        assertOwner(instanceId)
        if (existsSync(registration)) unlinkSync(registration)
        operations.push('release')
      }),
  })
  const catalogProvider = Provider.succeed(CatalogResource, {
    diff: ({ news }) =>
      Effect.sync(() =>
        isResolved(news)
          ? {
              action: existsSync(join(news.directory, 'catalog.sqlite'))
                ? 'noop'
                : 'update',
            }
          : undefined,
      ),
    reconcile: ({ news }) =>
      Effect.sync(() => {
        const db = new Catalog(news.directory)
        db.db.close()
        return { directory: news.directory }
      }),
    delete: () => Effect.void,
  })
  const spoolProvider = Provider.succeed(Spool, {
    reconcile: ({ news, instanceId }) =>
      Effect.sync(() => {
        const path = join(news.directory, 'spool-' + instanceId)
        if (!existsSync(path)) mkdirSync(path, { mode: 0o700 })
        if (!lstatSync(path).isDirectory())
          throw new Error('wrong spool binding')
        return { path }
      }),
    delete: () => Effect.void,
  })
  return Stack(
    'FRAME',
    {
      providers: Layer.mergeAll(provider, catalogProvider, spoolProvider),
      state: localState(),
    },
    Effect.gen(function* () {
      if (!enabled) return {}
      const workspace = yield* Workspace('workspace', { profile })
      const catalog = yield* CatalogResource('catalog', {
        directory: workspace.directory,
      })
      if (profile === 'festival') {
        const spool = yield* Spool('file-spool', {
          directory: workspace.directory,
        })
        return {
          directory: catalog.directory,
          profile: workspace.profile,
          spool: spool.path,
        }
      }
      return { directory: catalog.directory, profile: workspace.profile }
    }),
  )
}
