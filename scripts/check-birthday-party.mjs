import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const scratch = await mkdtemp(join(tmpdir(), 'frame-party-browser-'))
const evidence = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-party-evidence-'))
await mkdir(evidence, { recursive: true })
const listener = createServer()
let port
for (let candidate = 42350; candidate < 42550; candidate++) {
  try {
    await new Promise((resolve, reject) => {
      const failed = e => {
        listener.off('listening', ready)
        reject(e)
      }
      const ready = () => {
        listener.off('error', failed)
        resolve()
      }
      listener.once('error', failed).once('listening', ready).listen(candidate, '127.0.0.1')
    })
    port = candidate
    break
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e
  }
}
if (!port) throw Error('No free loopback test port')
await new Promise(resolve => listener.close(resolve))
const origin = 'http://127.0.0.1:' + port
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const seen = new Set(),
  outside = new Set()
let child
async function start() {
  child = spawn(process.execPath, ['scripts/companion.mjs'], {
    env: {
      ...process.env,
      FRAME_ROOT: scratch,
      FRAME_PORT: String(port),
      FRAME_BROWSER_PORT: String(port),
      FRAME_BIRTHDAY_AUTH_STUDY: process.env.FRAME_BIRTHDAY_AUTH_STUDY || '0',
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
  for (let i = 0; i < 150; i++) {
    if (child.exitCode !== null) throw Error('Companion did not start')
    const dir = (await readdir(scratch)).find(d => d.startsWith('clients-') && !seen.has(d))
    if (dir) {
      const lines = await readFile(join(scratch, dir, 'links.txt'), 'utf8')
      const line = lines.split('\n').find(l => l.startsWith('birthday operator') && l.includes('?mode='))
      if (line) {
        seen.add(dir)
        return new URL(line.split(' ').at(-1))
      }
    }
    await delay(90)
  }
  throw Error('Private launcher unavailable')
}
async function stop() {
  if (child && child.exitCode === null && !child.signalCode) {
    const done = once(child, 'exit')
    child.kill('SIGTERM')
    await done
  }
}
async function page(width) {
  const context = await browser.newContext({
    viewport: { width, height: width < 400 ? 795 : 860 },
    permissions: ['camera'],
    acceptDownloads: true,
  })
  context.on('request', r => {
    if (r.url().startsWith('http') && new URL(r.url()).origin !== origin)
      outside.add(new URL(r.url()).origin)
  })
  const p = await context.newPage()
  p.setDefaultTimeout(7500)
  p.on('pageerror', e => console.error('Page error:', e.message))
  return p
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const textVisible = (p, t) => p.getByText(t, { exact: true }).waitFor()
const dimensions = async p =>
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'Horizontal overflow',
  )
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
async function download(p, kind) {
  const pending = p.waitForEvent('download')
  await p.getByRole('link', { name: 'Download ' + kind, exact: true }).click()
  return readFile(await (await pending).path())
}
async function openHost(p, launcher) {
  await p.goto(launcher.href)
  await p.getByRole('link', { name: 'Set up your party' }).click()
  await p.getByRole('heading', { name: 'Leni’s birthday', exact: true }).waitFor()
}
const getInvite = (p, kind) => p.getByRole('link', { name: kind, exact: true }).getAttribute('href')
try {
  let launcher = await start()
  const host = await page(1200),
    guest = await page(320),
    wall = await page(390)
  await openHost(host, launcher)
  await click(host, 'Preview resource plan')
  await textVisible(host, 'No shared infrastructure requested.')
  for (const name of [
    'Guest phone cameras',
    'Shared party album',
    'Approved photo wall',
    'Recurring birthdays',
  ])
    await host.getByRole('checkbox', { name: new RegExp(name) }).check()
  await click(host, 'Save party settings')
  await textVisible(host, 'Party settings saved.')
  const planResponse = host.waitForResponse(r => r.url().endsWith('/birthday/plan'))
  await click(host, 'Preview resource plan')
  const nativePlan = await (await planResponse).json()
  assert.equal(nativePlan.source, 'native-alchemy-plan')
  assert.deepEqual(nativePlan.resources.map(r => r.id).sort(), ['catalog', 'workspace'])
  await host.getByText(/Native Alchemy plan/).waitFor()
  await dimensions(host)
  await host.screenshot({ path: join(evidence, 'host-setup-desktop.png') })
  await click(host, 'Create Join the Party QR')
  const invite = await getInvite(host, 'Join the Party')
  assert.match(await host.getByAltText('Join the Party QR').getAttribute('src'), /^data:image\/svg/)
  let qrReader = 'Opened the invitation URL'
  if (process.platform === 'darwin') {
    const qrFile = join(scratch, 'invitation.png')
    await host.getByAltText('Join the Party QR').screenshot({ path: qrFile })
    const decoded = execFileSync(
      'osascript',
      [
        '-l',
        'JavaScript',
        '-e',
        `
      ObjC.import('CoreImage')
      ObjC.import('Foundation')
      function run(args) {
        const image = $.CIImage.imageWithContentsOfURL($.NSURL.fileURLWithPath(args[0]))
        const detector = $.CIDetector.detectorOfTypeContextOptions($.CIDetectorTypeQRCode, $.CIContext.contextWithOptions($()), $())
        const features = detector.featuresInImage(image)
        return features.count ? ObjC.unwrap(features.objectAtIndex(0).messageString) : ''
      }
    `,
        qrFile,
      ],
      { encoding: 'utf8' },
    ).trim()
    assert.ok(decoded === invite, 'Rendered guest QR must decode to the exact invitation URL')
    qrReader = 'macOS Core Image decoded the rendered invitation QR'
  }
  await guest.goto(invite)
  await click(guest, 'Enable camera')
  await click(guest, 'Take photo')
  const image = await guest.getByAltText('Captured original').getAttribute('src')
  const original = Buffer.from(image.split(',')[1], 'base64')
  await dimensions(guest)
  await guest.screenshot({ path: join(evidence, 'guest-capture-320.png') })
  await click(guest, 'Add to party album')
  await textVisible(guest, 'Added to the party album.')
  await click(guest, 'Take photo')
  await click(guest, 'Add to party album')
  await textVisible(guest, 'Added to the party album.')
  await click(host, 'Refresh album')
  await host.getByText('2 saved · Local companion').waitFor()
  // Catalog ordering uses capture IDs. Find the matching original without assuming order.
  let which
  for (const i of [1, 2]) {
    await click(host, 'Photo ' + i)
    await click(host, 'Use original')
    if (original.equals(await download(host, 'original'))) {
      which = i
      break
    }
  }
  assert.ok(which)
  await click(host, 'Glasses')
  await click(host, 'Right')
  await click(host, 'Use decorated copy')
  const decorated = await download(host, 'decorated')
  assert.notEqual(sha(decorated), sha(original))
  let printDigest
  await host.exposeFunction('recordPrint', src => {
    printDigest = sha(Buffer.from(src.split(',')[1], 'base64'))
  })
  await host.evaluate(() => {
    window.print = () => {
      void window.recordPrint(document.querySelector('#frame-print-sheet').src)
      window.dispatchEvent(new Event('afterprint'))
    }
  })
  await click(host, 'Print decorated…')
  await host.getByRole('button', { name: 'Print decorated…', disabled: false }).waitFor()
  assert.equal(printDigest, sha(decorated))
  await click(host, 'Use original')
  assert.deepEqual(await download(host, 'original'), original)
  await click(host, 'Create display link')
  await wall.goto(await getInvite(host, 'Open photo wall'))
  await textVisible(wall, 'Waiting for an approved photograph.')
  await click(host, 'Approve for wall')
  await wall.getByAltText('Approved party photograph').waitFor()
  assert.deepEqual(
    Buffer.from(
      (await wall.getByAltText('Approved party photograph').getAttribute('src')).split(',')[1],
      'base64',
    ),
    original,
  )
  await click(host, 'Withdraw from wall')
  await textVisible(wall, 'Waiting for an approved photograph.')
  await host.getByRole('textbox', { name: 'New birthday name' }).fill('Next birthday')
  await click(host, 'Create birthday')
  await host.getByRole('heading', { name: 'Next birthday', exact: true }).waitFor()
  await textVisible(host, '0 saved · Local companion')
  await host.getByRole('link', { name: 'Leni’s birthday' }).click()
  await textVisible(host, '2 saved · Local companion')
  const status = await host.request.get(origin + '/api/frame/account-study/auth/get-session')
  assert.equal(status.status(), process.env.FRAME_BIRTHDAY_AUTH_STUDY === '1' ? 200 : 404)
  if (process.env.FRAME_BIRTHDAY_AUTH_STUDY === '1') {
    const auth = origin + '/api/frame/account-study'
    const data = { name: 'Local guest', email: 'birthday@example.test', password: randomUUID() }
    const registration = await guest.request.post(auth + '/auth/sign-up/email', { data })
    assert.equal(registration.status(), 200)
    const { user } = await registration.json()
    const check = () =>
      guest.request.post(auth + '/check', { data: { event: 'birthday', action: 'contribute' } })
    assert.equal((await check()).status(), 403)
    const membership = await host.request.post(auth + '/members', {
      headers: { authorization: 'Bearer ' + new URLSearchParams(launcher.hash.slice(1)).get('grant') },
      data: { event: 'birthday', userId: user.id, role: 'guest' },
    })
    assert.equal(membership.status(), 200)
    assert.equal((await check()).status(), 200)
    assert.equal(
      (await guest.request.post(auth + '/auth/sign-out', { data: {}, headers: { origin } })).status(),
      200,
    )
    assert.equal((await check()).status(), 401)
  }
  await stop()
  launcher = await start()
  await openHost(host, launcher)
  await click(host, 'Photo ' + which)
  await click(host, 'Use original')
  assert.deepEqual(await download(host, 'original'), original)
  await host.getByRole('button', { name: 'Close link', exact: true }).first().click()
  await textVisible(host, 'Link closed.')
  await click(guest, 'Take photo')
  await click(guest, 'Add to party album')
  await textVisible(guest, 'The host closed this link.')
  const local = await page(390)
  const requests = []
  local.on('request', r => {
    if (r.url().includes('/api/')) requests.push(new URL(r.url()).pathname)
  })
  // Serve the released index with its original connect-src 'none' CSP. Media and
  // scripts are unmodified build artifacts on the same loopback companion.
  await local.route(origin + '/?party=setup', route =>
    route.fulfill({ status: 200, contentType: 'text/html', path: 'browser/dist/index.html' }),
  )
  await local.goto(origin + '/?party=setup')
  await textVisible(local, '0 saved · This browser profile')
  await click(local, 'Open party camera')
  await local.waitForFunction(() => document.querySelector('video')?.readyState >= 2)
  await click(local, 'Take photo')
  await click(local, 'Save to album')
  await click(local, 'Photo 1')
  await click(local, 'Party hat')
  await click(local, 'Use decorated copy')
  await dimensions(local)
  await local.getByRole('heading', { name: 'Photo studio' }).scrollIntoViewIfNeeded()
  await local.screenshot({ path: join(evidence, 'photo-studio-390.png') })
  assert.deepEqual([...outside], [])
  assert.deepEqual(requests, [])
  const receipt = {
    version: 1,
    specimen: 'frame',
    profile: 'birthday',
    pins: {
      effect: '4.1.4 / 4.2.0',
      alchemy: '2.0.0-beta.87',
      foldkit: '0.170.0',
      playwright: '1.56.1',
    },
    capability: 'Guest contribution and approved wall',
    implementation: 'Built Foldkit application and loopback companion',
    authority: 'Birthday operator, guest invitation and display link',
    owner: 'Birthday host',
    mode: 'independent Chromium contexts; generated camera input',
    plan: {
      resources: nativePlan.resources,
      edges: nativePlan.edges,
      outputs: [],
      provenance: nativePlan.provenance,
    },
    runtime: {
      bindings: ['SQLite', 'filesystem', 'Chromium synthetic getUserMedia', 'local scenic replay'],
      provenance: 'Running built app',
    },
    receipt: {
      operation:
        'guest capture, contribute twice, host download, decorate, select output, approve, withdraw, archive, restart and revoke',
      outcome: 'verified',
      error: null,
      provenance: 'scripts/check-birthday-party.mjs',
      bytes: original.length,
      originalSha256: sha(original),
      decoratedSha256: sha(decorated),
      widths: [320, 390, 1200],
    },
    comparison: {
      staticApiRequests: requests,
      externalRequests: [...outside],
      print: 'Intercepted system print call and compared chosen image bytes',
      qrReader,
      physicalDevices: 'Untested',
      reachability: 'Loopback only',
    },
  }
  await writeFile(join(evidence, 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n')
  console.log(
    'Birthday host, guest, wall, exact originals, derivatives, restart, archive and mobile verification passed.',
  )
} finally {
  await browser.close()
  await stop()
  await rm(scratch, { recursive: true, force: true })
}
