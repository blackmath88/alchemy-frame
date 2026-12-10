import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import {
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve, extname } from 'node:path'
import { setTimeout as pause } from 'node:timers/promises'
import { chromium } from 'playwright-core'

const evidence = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-festival-evidence-'))
await mkdir(evidence, { recursive: true })
const root = await mkdtemp(join(tmpdir(), 'frame-publication-'))
const browser = await chromium.launch({ channel: 'chrome' })
const failures = []
const external = []
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')
async function page(width) {
  const context = await browser.newContext({
    viewport: { width, height: width === 320 ? 780 : 900 },
    reducedMotion: 'reduce',
  })
  await context.route(/^https?:\/\//, (route) => {
    if (new URL(route.request().url()).hostname !== '127.0.0.1') {
      external.push(new URL(route.request().url()).hostname)
      return route.abort()
    }
    return route.continue()
  })
  const p = await context.newPage()
  p.on('pageerror', (error) => failures.push(error.message))
  p.setDefaultTimeout(12000)
  return p
}
const staticSite = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname
    if (
      !/^\/(?:index\.html|app\.js|style\.css|worlds\/[\w-]+\.svg|scenery\/[\w-]+\.(?:jpg|mp4))?$/.test(
        pathname,
      )
    ) {
      res.writeHead(404).end()
      return
    }
    const path = join(
      'browser/dist',
      pathname === '/' ? 'index.html' : pathname.slice(1),
    )
    const bytes = await readFile(path)
    res
      .writeHead(200, {
        'content-type': {
          '.html': 'text/html',
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.svg': 'image/svg+xml',
          '.jpg': 'image/jpeg',
          '.mp4': 'video/mp4',
        }[extname(path)],
      })
      .end(bytes)
  } catch {
    res.writeHead(404).end()
  }
})
let child
async function capture(p, seek = 0) {
  await p.bringToFront()
  await p.locator('video[data-scenic-source]').scrollIntoViewIfNeeded()
  await p.waitForFunction(
    () => document.querySelector('video[data-scenic-source]')?.readyState >= 2,
  )
  if (seek)
    await p.locator('video[data-scenic-source]').evaluate(
      (video, time) =>
        new Promise((resolve) => {
          video.addEventListener('seeked', resolve, { once: true })
          video.currentTime = time
        }),
      seek,
    )
  await p.getByRole('button', { name: 'Instant', exact: true }).click()
  await p.getByRole('button', { name: 'Take photo', exact: true }).click()
  const png = await p.getByAltText(/Captured preview/).getAttribute('src')
  await p.getByRole('button', { name: 'Save', exact: true }).click()
  await p
    .getByRole('link', { name: 'Download original', exact: true })
    .waitFor()
  return Buffer.from(png.split(',')[1], 'base64')
}
async function download(p, label) {
  const pending = p.waitForEvent('download')
  await p.getByRole('button', { name: label, exact: true }).click()
  return readFile(await (await pending).path())
}
async function fits(p) {
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  )
}
try {
  staticSite.listen(0, '127.0.0.1')
  await once(staticSite, 'listening')
  const staticUrl = 'http://127.0.0.1:' + staticSite.address().port
  const reservation = createServer().listen(0, '127.0.0.1')
  await once(reservation, 'listening')
  const port = reservation.address().port
  assert.ok(port >= 42300 && staticSite.address().port >= 42300)
  await new Promise((resolve) => reservation.close(resolve))
  child = spawn(process.execPath, ['scripts/companion.mjs'], {
    env: { ...process.env, FRAME_ROOT: root, FRAME_PORT: String(port) },
    stdio: 'ignore',
  })
  let links
  for (let i = 0; i < 160; i++) {
    assert.equal(child.exitCode, null, 'companion exited')
    const folder = (await readdir(root)).find((n) => n.startsWith('clients-'))
    if (folder) {
      links = await readFile(join(root, folder, 'links.txt'), 'utf8')
      break
    }
    await pause(100)
  }
  assert.ok(links)
  const urls = links
    .split('\n')
    .filter((line) => line.includes('?mode=festival'))
    .map((line) => new URL(line.split(' ').at(-1)))
  const display = urls.find((u) => u.searchParams.get('view') === 'stage')
  const booth = urls.find(
    (u) =>
      u.searchParams.get('view') === 'booth' &&
      u.searchParams.get('station') === 'E',
  )
  const operator = urls.find((u) => u.searchParams.get('view') === 'operator')
  const station = await page(1280),
    op = await page(1280),
    web = await page(1280),
    app = await page(320)
  async function openReader(p, kind) {
    const url = new URL(display)
    url.searchParams.set('publication', kind)
    await p.goto(url.href)
  }
  await Promise.all([
    station.goto(booth.href),
    op.goto(operator.href),
    openReader(web, 'web'),
    openReader(app, 'app'),
  ])
  await Promise.all(
    [web, app].map((p) =>
      p.getByText('Waiting for the first approved photograph.').waitFor(),
    ),
  )
  const original = await capture(station)
  await op
    .getByRole('button', { name: 'Approve for stage', exact: true })
    .click()
  await Promise.all(
    [web, app].map((p) =>
      p.getByAltText('Approved festival photograph').waitFor(),
    ),
  )
  await station.getByRole('button', { name: 'Retake', exact: true }).click()
  const secondOriginal = await capture(station, 2)
  assert.notEqual(sha(secondOriginal), sha(original))
  await op
    .getByRole('button', { name: 'Approve for stage', exact: true })
    .click()
  await app.getByRole('button', { name: 'Next photograph' }).click()
  assert.deepEqual(await download(app, 'Download for sharing'), secondOriginal)
  await web.getByRole('button', { name: 'Photograph 2 · booth E' }).click()
  const overlay = await download(web, 'Download festival edition')
  assert.equal(overlay.readUInt32BE(16), 1080)
  assert.notEqual(sha(overlay), sha(secondOriginal))
  await app.getByRole('button', { name: 'Preview festival T-shirt' }).click()
  await app.getByAltText('Festival T-shirt with selected photograph').waitFor()
  await app.getByLabel('Shirt size').selectOption('L')
  await app
    .getByRole('button', { name: 'Create synthetic order receipt' })
    .click()
  await app
    .getByRole('status')
    .filter({ hasText: 'no payment or fulfilment' })
    .waitFor()
  await Promise.all([fits(web), fits(app)])
  await web.screenshot({ path: evidence + '/website-desktop.png' })
  await app.screenshot({ path: evidence + '/merch-mobile.png', fullPage: true })
  await op
    .locator('article')
    .filter({ hasText: 'Artist photograph 2' })
    .getByRole('button', { name: 'Withdraw from stage', exact: true })
    .click()
  await app.getByText('Photograph 1 of 1').waitFor()
  assert.equal(
    await app.getByAltText('Festival T-shirt with selected photograph').count(),
    0,
  )
  await op
    .getByRole('button', { name: 'Withdraw from stage', exact: true })
    .click()
  await Promise.all(
    [web, app].map((p) =>
      p.getByText('Waiting for the first approved photograph.').waitFor(),
    ),
  )
  assert.equal(
    await app
      .getByRole('button', { name: 'Create synthetic order receipt' })
      .count(),
    0,
  )
  const anonymous = await page(390)
  const unissued = new URL(display)
  unissued.hash = ''
  unissued.searchParams.set('publication', 'web')
  await anonymous.goto(unissued.href)
  await anonymous
    .getByText('Open the display link issued by this companion.')
    .waitFor()
  const offline = await page(390)
  let apiRequests = 0
  offline.on('request', (r) => {
    if (new URL(r.url()).pathname.startsWith('/api/')) apiRequests++
  })
  await offline.goto(staticUrl + '/?mode=festival&view=overview')
  await offline.getByRole('button', { name: 'Register artist booth' }).click()
  await offline
    .getByRole('button', { name: 'Register artist booth' })
    .waitFor({ state: 'detached' })
  await offline.goto(staticUrl + '/?mode=festival&view=booth&station=A')
  const guestPhoto = await capture(offline)
  const ticket = await offline
    .locator('.guest-claim-disclosure .mono-quiet')
    .textContent()
  await offline.goto(staticUrl + '/?mode=festival&publication=web')
  await offline.getByText('Contribute a guest photograph').click()
  await offline.getByLabel('Booth ticket').fill('nonexistent-local-ticket')
  await offline.getByLabel('Guest photograph', { exact: true }).setInputFiles({
    name: 'visitor.png',
    mimeType: 'image/png',
    buffer: guestPhoto,
  })
  await offline.getByRole('button', { name: 'Submit for review' }).click()
  await offline
    .getByRole('status')
    .filter({ hasText: 'Ticket unavailable' })
    .waitFor()
  await offline.getByLabel('Booth ticket').fill(ticket)
  await offline.getByRole('button', { name: 'Submit for review' }).click()
  await offline
    .getByRole('status')
    .filter({ hasText: 'Guest photograph received' })
    .waitFor()
  await offline.getByLabel('Booth ticket').fill(ticket)
  await offline.getByLabel('Guest photograph', { exact: true }).setInputFiles({
    name: 'other.png',
    mimeType: 'image/png',
    buffer: secondOriginal,
  })
  await offline.getByRole('button', { name: 'Submit for review' }).click()
  await offline.waitForFunction(
    () => document.getElementById('festival-ticket')?.value === '',
  )
  await offline.getByLabel('Booth ticket').fill(ticket)
  await offline.getByRole('button', { name: 'Submit for review' }).click()
  await offline.waitForFunction(
    () => document.getElementById('festival-ticket')?.value === '',
  )
  await offline
    .getByText('Waiting for the first approved photograph.')
    .waitFor()
  await offline.goto(staticUrl + '/?mode=festival&view=overview')
  await offline.getByRole('button', { name: 'Process for review' }).nth(1).waitFor()
  assert.equal(
    await offline.getByRole('button', { name: 'Process for review' }).count(),
    2,
  )
  await offline
    .locator('article')
    .filter({ hasText: 'Artist photograph 1' })
    .getByRole('button', { name: 'Process for review' })
    .click()
  await offline.getByRole('button', { name: 'Approve for stage' }).click()
  await offline.getByRole('button', { name: 'Withdraw from stage' }).waitFor()
  await offline.getByRole('link', { name: 'Open festival website' }).click()
  await offline.getByAltText('Approved festival photograph').waitFor()
  assert.deepEqual(await download(offline, 'Download for sharing'), guestPhoto)
  await offline.getByRole('link', { name: 'Visit Acoustic Gathering' }).click()
  await offline
    .getByText('Waiting for the first approved photograph.')
    .waitFor()
  assert.equal(
    await offline.getByRole('link', { name: 'Mobile app' }).count(),
    0,
  )
  assert.equal(
    await offline.getByText('Contribute a guest photograph').count(),
    0,
  )
  const acousticUrl = offline.url()
  // Populate the second session through the same booth and moderation application.
  await offline.getByRole('link', { name: 'Open rehearsal booths' }).click()
  await offline.getByRole('button', { name: 'Register artist booth' }).click()
  await offline
    .getByRole('button', { name: 'Register artist booth' })
    .waitFor({ state: 'detached' })
  await offline.goto(
    staticUrl +
      '/?mode=festival&view=booth&station=E&session=acoustic-gathering',
  )
  await capture(offline)
  await offline.goto(
    staticUrl + '/?mode=festival&view=overview&session=acoustic-gathering',
  )
  await offline.getByRole('button', { name: 'Process for review' }).click()
  await offline.getByRole('button', { name: 'Approve for stage' }).click()
  await offline.getByRole('button', { name: 'Withdraw from stage' }).waitFor()
  await offline.goto(acousticUrl)
  await offline.getByAltText('Approved festival photograph').waitFor()
  assert.equal(
    await offline.getByRole('button', { name: 'Download for sharing' }).count(),
    0,
  )
  assert.equal(
    await offline
      .getByRole('button', { name: 'Preview festival T-shirt' })
      .count(),
    0,
  )
  await offline.getByRole('link', { name: 'Venue network' }).click()
  await offline.getByRole('link', { name: 'Private administration' }).click()
  await offline.getByText(/Guest Wi-Fi →/).click()
  await offline.getByText(/An event-scoped grant permits/).waitFor()
  await fits(offline)
  await offline.screenshot({
    path: evidence + '/network-mobile.png',
    fullPage: true,
  })
  assert.deepEqual(failures, [])
  assert.deepEqual(external, [])
  assert.equal(apiRequests, 0)
  const receipt = {
    browser: 'Chromium via Playwright 1.56.1',
    clients: ['website (1280px)', 'mobile web app (320px)'],
    source: 'Local scenic replay captured by the booth',
    media: {
      originalSha256: sha(secondOriginal),
      overlaySha256: sha(overlay),
      overlayWidth: 1080,
    },
    publication: {
      privateBeforeApproval: true,
      bothReadersSawApproval: true,
      bothReadersRemovedWithdrawal: true,
      unissuedGrantDenied: true,
    },
    merch: { selectedSize: 'L', syntheticReceipt: true },
    offline: {
      width: 390,
      guestTicketSubmission:
        'Two distinct PNGs with one valid ticket; exact retry deduplicated and approval required',
      secondFestival: 'Separate album, approved image, web only',
      networkLens: 'Private administration',
      companionRequests: apiRequests,
    },
    externalRequests: external.length,
    pageErrors: failures,
  }
  const specimen = {
    version: 1,
    specimen: 'frame',
    profile: 'festival-publication',
    pins: {
      base: '3384fef5865c1a6f93e63f2855464611f0e4aa6b',
      playwright: '1.56.1',
      foldkit: '0.170.0',
      browserEffect: '4.2.0',
      companionEffect: '4.1.4',
    },
    capability: 'read-approved-festival-photographs',
    implementation:
      'Foldkit website and mobile web app with StageDisplay Layer',
    authority:
      'Server-issued display grant on loopback and a separate same-profile rehearsal',
    owner: 'frame',
    mode: 'chromium-loopback-and-static',
    plan: {
      resources: [
        'shared album',
        'approval',
        'stage reader',
        'website',
        'mobile app',
      ],
      edges: [
        ['approval', 'stage reader'],
        ['stage reader', 'website'],
        ['stage reader', 'mobile app'],
      ],
      outputs: {},
      provenance:
        'Application composition; AV lifecycle is a separate recorded native run',
    },
    runtime: {
      bindings: {
        reader: 'StageDisplay',
        connected: 'FRAME companion approved feed',
        offline: 'IndexedDB',
      },
      provenance: 'Real built app and disposable local companion',
    },
    receipt: {
      operation: 'approve-select-export-preview-withdraw',
      outcome: 'pass',
      error: null,
      provenance: 'scripts/check-festival-publication.mjs',
      ...receipt,
    },
    comparison: {
      lakeside:
        'website, mobile feed, guest review, festival export and synthetic merchandise',
      acoustic: 'independent website-only browser album',
    },
  }
  await writeFile(
    evidence + '/receipt.json',
    JSON.stringify(specimen, null, 2) + '\n',
  )
  console.log(JSON.stringify(receipt, null, 2))
} finally {
  await browser.close()
  if (child && child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit')
    child.kill('SIGTERM')
    await exited
  }
  staticSite.closeAllConnections()
  await new Promise((resolve) => staticSite.close(resolve))
  await rm(root, { recursive: true, force: true })
}
