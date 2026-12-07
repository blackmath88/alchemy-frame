import { AlchemyContext } from 'alchemy/AlchemyContext'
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
const VirtualIppSpool = Resource('FRAME.VirtualIppSpool')
const CatalogResource = Resource('FRAME.Catalog')

export function normalizeStackConfig(profileOrConfig) {
  if (typeof profileOrConfig === 'string') {
    return {
      profile: profileOrConfig,
      printCapability: profileOrConfig === 'festival' ? 'file-spool' : 'none',
      qrClaim: true,
      stationCount: profileOrConfig === 'festival' ? 5 : 1,
      storageBackend: 'local-filesystem',
    }
  }
  const profile =
    profileOrConfig?.profile === 'birthday' ? 'birthday' : 'festival'
  const printCapability =
    profileOrConfig?.printCapability ??
    (profile === 'festival' ? 'file-spool' : 'none')
  return {
    profile,
    printCapability,
    qrClaim: profileOrConfig?.qrClaim !== false,
    stationCount: Math.max(
      1,
      Math.min(5, Number(profileOrConfig?.stationCount ?? (profile === 'festival' ? 5 : 1))),
    ),
    storageBackend: profileOrConfig?.storageBackend || 'local-filesystem',
  }
}

export function workspaceStack(
  root,
  profileOrConfig,
  enabled = true,
  operations = [],
) {
  const config = normalizeStackConfig(profileOrConfig)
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
        let adopted = false
        if (!existsSync(directory)) {
          mkdirSync(directory, { mode: 0o700 })
          writeFileSync(owner, instanceId, { flag: 'wx', mode: 0o600 })
        } else if (
          lstatSync(directory).isDirectory() &&
          existsSync(owner) &&
          !existsSync(registration)
        ) {
          const currentOwner = readFileSync(owner, 'utf8')
          if (currentOwner !== instanceId) {
            const tempOwner = join(directory, `.owner-${randomUUID()}`)
            writeFileSync(tempOwner, instanceId, { flag: 'wx', mode: 0o600 })
            renameSync(tempOwner, owner)
            adopted = true
          }
        }
        assertOwner(instanceId)
        const temporary = join(directory, randomUUID())
        writeFileSync(temporary, JSON.stringify(news), {
          flag: 'wx',
          mode: 0o600,
        })
        renameSync(temporary, registration)
        if (adopted) {
          operations.push('adopt')
        }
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
  const virtualIppProvider = Provider.succeed(VirtualIppSpool, {
    reconcile: ({ news, instanceId }) =>
      Effect.sync(() => {
        const path = join(news.directory, 'ipp-spool-' + instanceId)
        if (!existsSync(path)) mkdirSync(path, { mode: 0o700 })
        if (!lstatSync(path).isDirectory())
          throw new Error('wrong virtual-ipp binding')
        const descriptor = join(path, 'ipp-binding.json')
        writeFileSync(
          descriptor,
          JSON.stringify({
            protocol: 'ipp/2.0',
            transport: 'loopback-only',
            physicalPrinter: false,
          }),
          { mode: 0o600 },
        )
        return { path, protocol: 'ipp/2.0' }
      }),
    delete: () => Effect.void,
  })

  const stateLayer = Layer.provide(
    localState(),
    Layer.succeed(AlchemyContext, {
      dotAlchemy: join(root, '.alchemy'),
      updateStateStore: false,
      dev: false,
      adopt: false,
    }),
  )

  return Stack(
    'FRAME',
    {
      providers: Layer.mergeAll(
        provider,
        catalogProvider,
        spoolProvider,
        virtualIppProvider,
      ),
      state: stateLayer,
    },
    Effect.gen(function* () {
      if (!enabled) return {}
      const workspaceProps =
        typeof profileOrConfig === 'string'
          ? { profile: config.profile }
          : {
              profile: config.profile,
              printCapability: config.printCapability,
              qrClaim: config.qrClaim,
              stationCount: config.stationCount,
              storageBackend: config.storageBackend,
            }
      const workspace = yield* Workspace('workspace', workspaceProps)
      const catalog = yield* CatalogResource('catalog', {
        directory: workspace.directory,
      })
      if (config.printCapability === 'file-spool') {
        const spool = yield* Spool('file-spool', {
          directory: workspace.directory,
        })
        return {
          directory: catalog.directory,
          profile: workspace.profile,
          spool: spool.path,
          printCapability: 'file-spool',
        }
      }
      if (config.printCapability === 'virtual-ipp') {
        const ipp = yield* VirtualIppSpool('virtual-ipp', {
          directory: workspace.directory,
        })
        return {
          directory: catalog.directory,
          profile: workspace.profile,
          spool: ipp.path,
          ippSpool: ipp.path,
          printCapability: 'virtual-ipp',
        }
      }
      return {
        directory: catalog.directory,
        profile: workspace.profile,
        printCapability: 'none',
      }
    }),
  )
}
