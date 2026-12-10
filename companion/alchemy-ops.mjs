// Real native Alchemy Plan.make / Plan.describePlan / Apply.apply lifecycle
// operations for FRAME V2. Strictly separates infrastructure planning &
// reconciliation from runtime capture/print/claim/moderation operations.
import * as Apply from 'alchemy/Apply'
import { evalStack } from 'alchemy/EvalStack'
import * as Plan from 'alchemy/Plan'
import { Effect } from 'effect'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { Catalog } from './catalog.mjs'
import { normalizeStackConfig, workspaceStack } from './workspace.mjs'

function sanitizeOutputPath(root, value) {
  if (typeof value !== 'string') return value
  const prefix = root.endsWith('/') ? root : root + '/'
  const rel = value.startsWith(prefix) ? value.slice(prefix.length) : value
  return rel
    .replace(/spool-[0-9a-f-]+$/i, 'spool-<instance>')
    .replace(/ipp-spool-[0-9a-f-]+$/i, 'ipp-spool-<instance>')
}

function summarizePlan(plan, config, root) {
  const described = Plan.describePlan(plan)
  const resources = described.resources.map(row => ({
    id: row.logicalId,
    type: row.type,
    action: row.action,
  }))
  const edges = []
  const ids = new Set(
    resources.filter(r => r.action !== 'delete').map(r => r.id),
  )
  if (ids.has('catalog') && ids.has('workspace')) {
    edges.push(['catalog', 'workspace'])
  }
  if (ids.has('file-spool') && ids.has('workspace')) {
    edges.push(['file-spool', 'workspace'])
  }
  if (ids.has('virtual-ipp') && ids.has('workspace')) {
    edges.push(['virtual-ipp', 'workspace'])
  }
  const workspace = plan.resources.workspace
  const registration = join(root, 'event', 'profile.json')
  const driftDetected = workspace?.action === 'update' && Boolean(workspace.state?.props) &&
    (!existsSync(registration) || readFileSync(registration, 'utf8') !== JSON.stringify(workspace.state.props))
  return {
    source: 'native-alchemy-plan',
    config,
    resources,
    edges,
    hasChanges: resources.some(r => r.action !== 'noop'),
    driftDetected,
    provenance: 'alchemy/Plan.make + Plan.describePlan (preview only, not applied)',
  }
}

export function planStack(root, configInput, { stage = 'companion', enabled = true } = {}) {
  const config = normalizeStackConfig(configInput)
  const stack = workspaceStack(root, config, enabled, [])
  return evalStack(
    stack,
    compiled =>
      Effect.gen(function* () {
        const plan = yield* Plan.make(compiled)
        return summarizePlan(plan, config, root)
      }),
    { stage },
  )
}

export function applyStack(root, configInput, { stage = 'companion', enabled = true } = {}) {
  const config = normalizeStackConfig(configInput)
  const operations = []
  const stack = workspaceStack(root, config, enabled, operations)
  return evalStack(
    stack,
    compiled =>
      Effect.gen(function* () {
        const plan = yield* Plan.make(compiled)
        const summary = summarizePlan(plan, config, root)
        const outputs = yield* Apply.apply(plan)
        return {
          plan: {
            ...summary,
            provenance: 'alchemy/Plan.make + alchemy/Apply.apply',
          },
          outputs,
          sanitizedOutputs: {
            directory: sanitizeOutputPath(root, outputs?.directory),
            profile: outputs?.profile,
            printCapability: outputs?.printCapability ?? config.printCapability,
            ...(outputs?.spool
              ? { spool: sanitizeOutputPath(root, outputs.spool) }
              : {}),
            ...(outputs?.ippSpool
              ? { ippSpool: sanitizeOutputPath(root, outputs.ippSpool) }
              : {}),
          },
          operations,
        }
      }),
    { stage },
  )
}

export function introduceTestDrift(root) {
  return Effect.sync(() => {
    const registration = join(root, 'event', 'profile.json')
    if (!existsSync(registration)) {
      throw new Error('Workspace not yet applied; apply before introducing drift')
    }
    const before = readFileSync(registration, 'utf8')
    writeFileSync(
      registration,
      JSON.stringify({ drifted: true, reason: 'test-owned-drift' }),
      { mode: 0o600 },
    )
    return {
      driftedFile: 'event/profile.json',
      previousRegistrationPresent: before.length > 0,
    }
  })
}

export function ensureRetentionSentinel(root) {
  return Effect.sync(() => {
    const originalsDir = join(root, 'event', 'originals')
    const sentinel = join(originalsDir, 'retention-test')
    if (existsSync(originalsDir) && !existsSync(sentinel)) {
      writeFileSync(sentinel, 'retained', { flag: 'wx', mode: 0o600 })
    }
    return existsSync(sentinel) && readFileSync(sentinel, 'utf8') === 'retained'
  })
}

export function verifyRetentionSentinel(root) {
  return Effect.sync(() => {
    const sentinel = join(root, 'event', 'originals', 'retention-test')
    const owner = join(root, 'event', '.owner')
    return {
      sentinelRetained:
        existsSync(sentinel) && readFileSync(sentinel, 'utf8') === 'retained',
      ownerMarkerRetained: existsSync(owner),
    }
  })
}

export function runWrongBindingCheck(directory) {
  return Effect.sync(() => {
    const scopes = new Map([
      ['wrong-binding-check', { event: 'festival', station: 'E', role: 'station' }],
    ])
    const app = new Catalog(directory, { scopes, spool: undefined })
    try {
      try {
        app.print('wrong-binding-check', 'festival', 'wrong-binding-probe')
        return {
          operation: 'enqueue',
          outcome: 'unexpected-success',
          error: null,
          runtimeBindings: { print: 'unbound' },
          provenance: 'negative control failed to refuse unbound spool',
        }
      } catch (err) {
        if (err?._tag !== 'WrongBindingError') throw err
        return {
          operation: 'enqueue',
          outcome: 'denied',
          error: err.message,
          runtimeBindings: { print: 'unbound' },
          provenance:
            'Catalog.print refused missing spool binding against live workspace directory',
        }
      }
    } finally {
      app.db.close()
    }
  })
}
