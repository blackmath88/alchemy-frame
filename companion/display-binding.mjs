// Local installation of an approved-feed binding. This provider has no device or media client.
import * as Apply from 'alchemy/Apply'
import { AlchemyContext } from 'alchemy/AlchemyContext'
import { evalStack } from 'alchemy/EvalStack'
import * as Plan from 'alchemy/Plan'
import * as Provider from 'alchemy/Provider'
import { Resource } from 'alchemy/Resource'
import { Stack } from 'alchemy/Stack'
import { localState } from 'alchemy/State/LocalState'
import { Effect, Layer } from 'effect'
import { randomUUID } from 'node:crypto'
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'

const DisplayBinding = Resource('FRAME.ApprovedFeedDisplay')
const stat = (file) => lstatSync(file, { throwIfNoEntry: false })
export function reconcileDisplay(root, config) {
  if (
    config &&
    (!['fit', 'fill'].includes(config.fit) ||
      !/^display\/[a-z][a-z0-9-]{0,63}$/.test(config.credentialRef))
  )
    throw Error('Invalid display binding')
  const directory = join(root, 'display-binding')
  const descriptor = join(directory, 'binding.json')
  const marker = join(directory, '.owner')
  function checkOwner(id) {
    if (
      !stat(directory)?.isDirectory() ||
      !stat(marker)?.isFile() ||
      readFileSync(marker, 'utf8') !== id
    )
      throw Error('Unowned display binding')
  }
  function checkDescriptor() {
    const s = stat(descriptor)
    if (s && !s.isFile()) throw Error('Invalid display descriptor')
    return Boolean(s)
  }
  const provider = Provider.succeed(DisplayBinding, {
    diff: ({ instanceId, news }) =>
      Effect.sync(() => {
        if (!stat(directory)) return { action: 'update' }
        checkOwner(instanceId)
        return {
          action:
            checkDescriptor() &&
            readFileSync(descriptor, 'utf8') === JSON.stringify(news)
              ? 'noop'
              : 'update',
        }
      }),
    reconcile: ({ instanceId, news }) =>
      Effect.sync(() => {
        if (!stat(directory)) {
          mkdirSync(directory, { mode: 0o700 })
          writeFileSync(marker, instanceId, { flag: 'wx', mode: 0o600 })
        }
        checkOwner(instanceId)
        checkDescriptor()
        const temporary = join(directory, 'binding-' + randomUUID())
        try {
          writeFileSync(temporary, JSON.stringify(news), {
            flag: 'wx',
            mode: 0o600,
          })
          renameSync(temporary, descriptor)
        } finally {
          rmSync(temporary, { force: true })
        }
        return {
          source: news.source,
          fit: news.fit,
          credentialRef: news.credentialRef,
        }
      }),
    delete: ({ instanceId }) =>
      Effect.sync(() => {
        if (!stat(directory)) return
        checkOwner(instanceId)
        if (checkDescriptor()) unlinkSync(descriptor)
        // Preserve any unrelated files in this directory.
        unlinkSync(marker)
        try {
          rmdirSync(directory)
        } catch (error) {
          if (error.code !== 'ENOTEMPTY') throw error
        }
      }),
  })
  const state = Layer.provide(
    localState(),
    Layer.succeed(AlchemyContext, {
      dotAlchemy: join(root, '.alchemy'),
      updateStateStore: false,
      dev: false,
      adopt: false,
    }),
  )
  const stack = Stack(
    'FRAME-AV',
    { providers: provider, state },
    Effect.gen(function* () {
      if (!config) return {}
      const display = yield* DisplayBinding('stage-reader', {
        source: '/festival/feed',
        fit: config.fit,
        credentialRef: config.credentialRef,
      })
      return { fit: display.fit, credentialRef: display.credentialRef }
    }),
  )
  return evalStack(
    stack,
    (compiled) =>
      Effect.gen(function* () {
        const plan = yield* Plan.make(compiled)
        const resources = Plan.describePlan(plan).resources.map(
          ({ logicalId, action }) => ({ logicalId, action }),
        )
        yield* Apply.apply(plan)
        return resources
      }),
    { stage: 'loopback-study' },
  )
}
