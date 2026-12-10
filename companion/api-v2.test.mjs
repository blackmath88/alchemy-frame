import { Effect } from 'effect'
import { toWebHandler } from 'effect/http/HttpEffect'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import { applyStack, ensureRetentionSentinel } from './alchemy-ops.mjs'
import { Catalog } from './catalog.mjs'
import { application } from './handler.mjs'
import { createCompanionRuntime } from './server.mjs'
import { normalizeStackConfig } from './workspace.mjs'

test('V2 /api/frame/* operator API drives capture, QR retrieval, Alchemy plan/apply/drift/release, virtual IPP, wrong-binding, and USB/NAS fixtures', async () => {
  const root = mkdtempSync(join(tmpdir(), 'frame-v2-api-'))
  const origin = 'http://127.0.0.1:41819'
  const initialConfig = normalizeStackConfig({
    profile: 'festival',
    printCapability: 'file-spool',
    qrClaim: true,
    stationCount: 5,
  })
  const initialApplied = await Effect.runPromise(
    applyStack(root, initialConfig, { stage: 'companion' }),
  )
  await Effect.runPromise(ensureRetentionSentinel(root))

  const scopes = new Map()
  const scopeLookup = new Map()
  for (const event of ['birthday', 'festival']) {
    for (const station of event === 'festival' ? 'ABCDE' : 'A') {
      const key = `k-${event}-station-${station}`
      scopes.set(key, { event, role: 'station', station })
      scopeLookup.set(`${event}:station:${station}`, key)
    }
    for (const role of ['operator', 'display']) {
      const key = `k-${event}-${role}`
      scopes.set(key, { event, role })
      scopeLookup.set(`${event}:${role}:`, key)
    }
  }

  const catalog = new Catalog(initialApplied.outputs.directory, {
    scopes,
    spool: initialApplied.outputs.spool,
  })
  const runtime = createCompanionRuntime({
    root,
    port: 41819,
    browserPort: 41820,
    initialConfig,
    initialApplied,
    catalog,
    scopeLookup,
  })
  const handler = toWebHandler(application(catalog, origin, runtime))

  const api = async (
    path,
    method = 'GET',
    body,
    key = ['/api/frame/capture', '/api/frame/print'].includes(path)
      ? 'k-festival-station-E'
      : 'k-festival-operator',
  ) => {
    const res = await handler(
      new Request(new URL(path, origin), {
        method,
        body: body ? JSON.stringify(body) : undefined,
        headers: {
          authorization: 'Bearer ' + key,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
      }),
    )
    return { status: res.status, data: await res.json() }
  }

  try {
    // 1. Status
    const status = await api('/api/frame/status')
    assert.equal(status.status, 200)
    assert.equal(status.data.mode, 'local-companion')
    assert.equal(status.data.config.printCapability, 'file-spool')

    // 2. Capture & byte-for-byte QR claim retrieval
    const cap = await api('/api/frame/capture', 'POST', {
      event: 'festival',
      station: 'E',
    })
    assert.equal(cap.status, 200)
    assert.match(cap.data.claim.qr, /^data:image\/svg\+xml;base64,/)
    const originalRes = await handler(new Request(cap.data.claim.link))
    assert.equal(originalRes.status, 200)
    const pngBytes = Buffer.from(await originalRes.arrayBuffer())
    assert.equal(pngBytes[0], 0x89)
    assert.equal(pngBytes[1], 0x50) // PNG header

    const capture = {
      event: 'festival',
      station: 'E',
      photoId: cap.data.photoId,
      pngBase64: pngBytes.toString('base64'),
    }
    assert.equal(
      (await api('/api/frame/capture', 'POST', capture)).data.digest,
      cap.data.digest,
    )
    for (const key of [
      '',
      'revoked',
      'k-festival-station-A',
      'k-birthday-station-A',
      'k-festival-display',
    ]) {
      assert.equal(
        (await api('/api/frame/capture', 'POST', capture, key)).status,
        403,
      )
      const photo = await handler(
        new Request(new URL(cap.data.previewUrl, origin), {
          headers: { authorization: 'Bearer ' + key },
        }),
      )
      assert.ok([403, 404].includes(photo.status))
    }
    const station = 'k-festival-station-A'
    const read = (path, key) => api(path, 'GET', undefined, key)
    assert.deepEqual(
      (await read('/api/frame/state?event=festival', station)).data.photos,
      [],
    )
    assert.equal(
      (await read('/api/frame/state?event=birthday', station)).status,
      403,
    )
    assert.equal(
      (await read('/api/frame/state?event=festival', 'k-festival-operator'))
        .data.photos.length,
      1,
    )
    assert.equal(
      (
        await api(
          '/api/frame/moderate',
          'POST',
          { ...capture, approved: true },
          station,
        )
      ).status,
      403,
    )
    assert.equal(
      (
        await api(
          '/api/frame/alchemy/release',
          'POST',
          { role: 'operator' },
          station,
        )
      ).status,
      403,
    )
    assert.equal(
      (
        await api('/api/frame/alchemy/plan', 'POST', {
          profile: 'birthday',
          printCapability: 'none',
        })
      ).status,
      403,
    )
    const rotation = { event: 'festival', role: 'station', station: 'A' }
    assert.equal(
      (await api('/api/frame/rotate-grant', 'POST', rotation, station)).status,
      403,
    )
    const rotated = await api('/api/frame/rotate-grant', 'POST', rotation)
    assert.equal(rotated.status, 200)
    assert.equal(
      (await read('/api/frame/state?event=festival', rotated.data.grant))
        .status,
      200,
    )
    assert.equal(
      (await read('/api/frame/state?event=festival', station)).status,
      403,
    )
    const foreignHost = await handler(
      new Request(new URL('/api/frame/status', origin), {
        headers: {
          host: 'invalid.example',
          authorization: 'Bearer k-festival-operator',
        },
      }),
    )
    assert.equal(foreignHost.status, 403)

    // 3. File-spool print
    const printFile = await api('/api/frame/print', 'POST', {
      event: 'festival',
      station: 'E',
      photoId: cap.data.photoId,
    })
    assert.equal(printFile.status, 200)
    assert.equal(printFile.data.implementation, 'file-spool')

    // 4. Plan preview for virtual-ipp (does NOT activate virtual-ipp yet!)
    const planIpp = await api('/api/frame/alchemy/plan', 'POST', {
      profile: 'festival',
      printCapability: 'virtual-ipp',
      stationCount: 5,
    })
    assert.equal(planIpp.status, 200)
    assert.equal(planIpp.data.plan.source, 'native-alchemy-plan')
    assert.equal(planIpp.data.plan.hasChanges, true)
    assert.equal(planIpp.data.plan.driftDetected, false)
    assert.equal(runtime.getVirtualIppSummary().active, false)

    // 5. Apply virtual-ipp and execute live RFC 8010 Print-Job
    const applyIpp = await api('/api/frame/alchemy/apply', 'POST', {
      profile: 'festival',
      printCapability: 'virtual-ipp',
      stationCount: 5,
    })
    assert.equal(applyIpp.status, 200)
    assert.equal(applyIpp.data.virtualIpp.active, true)

    const printIpp = await api('/api/frame/print', 'POST', {
      event: 'festival',
      station: 'E',
      photoId: cap.data.photoId,
    })
    assert.equal(printIpp.status, 200)
    assert.equal(printIpp.data.implementation, 'virtual-ipp')
    assert.equal(printIpp.data.jobId, 1)

    // 6. Drift -> detect -> repair -> release (retains originals!)
    const drift = await api('/api/frame/alchemy/drift', 'POST', {})
    assert.equal(drift.status, 200)
    assert.equal(drift.data.plan.driftDetected, true)

    const repair = await api('/api/frame/alchemy/apply', 'POST', {
      profile: 'festival',
      printCapability: 'virtual-ipp',
      stationCount: 5,
    })
    assert.equal(repair.status, 200)
    assert.deepEqual(repair.data.operations, ['register'])

    const release = await api('/api/frame/alchemy/release', 'POST', {})
    assert.equal(release.status, 200)
    assert.equal(release.data.retention.sentinelRetained, true)

    // 6b. Re-apply after clean release smoothly re-adopts owned workspace (no HTTP 500!)
    const reapplyAfterRelease = await api('/api/frame/alchemy/apply', 'POST', {
      profile: 'festival',
      printCapability: 'virtual-ipp',
      stationCount: 5,
    })
    assert.equal(reapplyAfterRelease.status, 200)
    assert.deepEqual(reapplyAfterRelease.data.operations, ['adopt', 'register'])
    assert.equal(reapplyAfterRelease.data.virtualIpp.active, true)

    // 7. Missing spool binding negative control
    const wb = await api('/api/frame/alchemy/wrong-binding', 'POST', {})
    assert.equal(wb.status, 200)
    assert.equal(wb.data.wrongBinding.outcome, 'denied')
    assert.equal(wb.data.wrongBinding.error, 'wrong-binding')
    assert.deepEqual(catalog.listPhotos('festival').map(photo => photo.id), [cap.data.photoId])

    // 8. Preview-only USB/NAS contract fixtures
    const usbOk = await api('/api/frame/volume-contract', 'POST', {
      kind: 'usb-udisks2',
      simulateMismatch: false,
    })
    assert.equal(usbOk.data.outcome, 'verified')
    assert.equal(usbOk.data.mode, 'preview-fixture-only')

    const nasFail = await api('/api/frame/volume-contract', 'POST', {
      kind: 'nas-smb',
      simulateMismatch: true,
    })
    assert.equal(nasFail.data.outcome, 'refused')
    assert.equal(nasFail.data.error, 'wrong share')

    // 9. Moderate & cross-origin refusal check
    const mod = await api('/api/frame/moderate', 'POST', {
      event: 'festival',
      station: 'E',
      photoId: cap.data.photoId,
      approved: true,
    })
    assert.equal(mod.status, 200)
    assert.equal(mod.data.approved, true)

    const foreign = await handler(
      new Request(new URL('/api/frame/status', origin), {
        headers: { origin: 'https://evil.example' },
      }),
    )
    assert.equal(foreign.status, 403)

    const reduced = {
      profile: 'festival', printCapability: 'none', stationCount: 2, qrClaim: false,
    }
    assert.equal((await api('/api/frame/alchemy/plan', 'POST', reduced)).status, 200)
    assert.equal((await handler(new Request(cap.data.claim.link))).status, 200)
    assert.equal((await api('/api/frame/alchemy/apply', 'POST', reduced)).status, 200)
    assert.equal((await handler(new Request(cap.data.claim.link))).status, 404)
    const a = rotated.data.grant
    assert.equal((await read('/api/frame/state?event=festival', 'k-festival-station-E')).status, 403)
    const newCapture = await api('/api/frame/capture', 'POST', { event: 'festival', station: 'A' }, a)
    assert.equal(newCapture.status, 200)
    assert.equal(newCapture.data.claim, null)
    const target = { event: 'festival', station: 'A', photoId: newCapture.data.photoId }
    assert.equal((await api('/api/frame/claim', 'POST', target, a)).status, 403)
    assert.equal((await handler(new Request(origin + '/festival/claim/' + target.photoId, {
      method: 'POST', headers: { authorization: 'Bearer ' + a },
    }))).status, 403)
    assert.equal((await api('/api/frame/alchemy/apply', 'POST', { ...reduced, qrClaim: true })).status, 200)
    assert.equal((await handler(new Request(cap.data.claim.link))).status, 404)
    assert.deepEqual(catalog.readOriginalBytes('festival', 'E', cap.data.photoId).bytes, pngBytes)
    assert.equal((await api('/api/frame/capture', 'POST', {
      ...target, pngBase64: pngBytes.subarray(0, 33).toString('base64'),
    }, a)).status, 400)
  } finally {
    await Effect.runPromise(runtime.close())
    catalog.db.close()
    rmSync(root, { recursive: true, force: true })
  }
})
