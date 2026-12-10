// Build first. Supply Playwright via FRAME_PLAYWRIGHT or the local module resolver.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

const { chromium } = await import(process.env.FRAME_PLAYWRIGHT || 'playwright-core')
const root = await mkdtemp(join(tmpdir(), 'frame-camera-check-'))
const reservation = createServer().listen(0, '127.0.0.1')
await once(reservation, 'listening')
const port = reservation.address().port
await new Promise(resolve => reservation.close(resolve))
const origin = 'http://127.0.0.1:' + port
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const browser = await chromium.launch({
  channel: 'chrome',
  executablePath: process.env.FRAME_CHROME || undefined,
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
})
let child
async function start() {
  child = spawn(process.execPath, ['scripts/companion.mjs'], {
    env: { ...process.env, FRAME_ROOT: root, FRAME_PORT: String(port) },
    stdio: 'ignore',
  })
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error('Companion exited')
    try {
      if ((await fetch(origin)).ok) break
    } catch {}
    await delay(100)
  }
  const dirs = (await readdir(root)).filter(name => name.startsWith('clients-'))
  const latest = dirs.find(name => !seen.has(name))
  seen.add(latest)
  const links = await readFile(join(root, latest, 'links.txt'), 'utf8')
  return links
    .split('\n')
    .filter(line => line.includes('?mode=festival'))
    .map(line => new URL(line.split(' ').at(-1)))
}
const seen = new Set()
async function stop() {
  if (child && child.exitCode === null && !child.signalCode) {
    const finished = once(child, 'exit')
    child.kill('SIGTERM')
    await finished
  }
}
async function capture(page, webcam = false) {
  const button = name => page.getByRole('button', { name, exact: true })
  await button('Instant').click()
  if (webcam) {
    await page.getByRole('button', { name: /Enable webcam/ }).click()
    await page.getByRole('button', { name: /Stop webcam/ }).waitFor()
  }
  await button('Take photo').click()
  return page.getByAltText(/Captured preview/).getAttribute('src')
}
async function download(page) {
  const link = page.getByRole('link', { name: 'Download original', exact: true })
  await link.waitFor()
  const result = page.waitForEvent('download')
  await link.click()
  return readFile(await (await result).path())
}
async function launchPage(url) {
  const context = await browser.newContext({ acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(6000)
  await page.goto(url)
  return page
}

try {
  let links = await start()
  const local = await launchPage(origin + '/?mode=birthday')
  await local.evaluate(() => {
    Object.defineProperty(navigator.mediaDevices, 'getUserMedia', {
      value: async () => {
        const canvas = document.createElement('canvas')
        canvas.width = 157
        canvas.height = 93
        const ctx = canvas.getContext('2d')
        const draw = () => {
          ctx.fillStyle = '#2080ac'
          ctx.fillRect(0, 0, 157, 93)
        }
        draw()
        setInterval(draw, 50)
        return canvas.captureStream(12)
      },
    })
  })
  await capture(local, true)
  await local.getByRole('button', { name: 'Retake', exact: true }).click()
  const draft = await capture(local)
  const original = Buffer.from(draft.split(',')[1], 'base64')
  assert.equal(original.readUInt32BE(16), 157)
  assert.equal(original.readUInt32BE(20), 93)
  await local.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      IDBObjectStore.prototype.put = put
      throw new DOMException('Synthetic quota failure', 'QuotaExceededError')
    }
  })
  const save = local.getByRole('button', { name: 'Save', exact: true })
  await save.click()
  await save.waitFor()
  assert.equal(
    await local.getByAltText(/Captured preview/).getAttribute('src'),
    draft,
  )
  await save.click()
  assert.deepEqual(await download(local), original)
  await local.reload()
  await local.getByRole('button', { name: 'View saved photo #1' }).click()
  assert.deepEqual(await download(local), original)
  const ticket = await local
    .locator('.guest-claim-disclosure .mono-quiet')
    .textContent()
  await local.goto(
    origin + '/?mode=birthday&view=claim&ticket=' + encodeURIComponent(ticket),
  )
  assert.ok(ticket && ticket.length > 8)
  assert.equal(
    await local
      .getByRole('textbox', { name: 'Claim ticket' })
      .inputValue(),
    ticket,
  )
  await local.getByRole('button', { name: 'Retrieve original' }).click()
  assert.equal(
    await local
      .getByAltText('Claimed original')
      .getAttribute('src'),
    draft,
  )

  const station = links.find(
    url =>
      url.searchParams.get('view') === 'booth' &&
      url.searchParams.get('station') === 'A',
  )
  const stationB = links.find(
    url =>
      url.searchParams.get('view') === 'booth' &&
      url.searchParams.get('station') === 'B',
  )
  const operator = links.find(
    url => url.searchParams.get('view') === 'operator',
  )
  const display = links.find(url => url.searchParams.get('view') === 'stage')
  const a = await launchPage(station.href)
  const b = await launchPage(stationB.href)
  const op = await launchPage(operator.href)
  const screen = await launchPage(display.href)
  const visitorLink = links.find(url => url.searchParams.get('delivery') === 'companion')
  assert.ok(visitorLink, 'Private launcher includes role-free visitor retrieval')
  const visitor = await launchPage(visitorLink.href)
  const e = await launchPage(links.find(url => url.searchParams.get('station') === 'E').href)
  const otherStations = []
  for (const station of ['C', 'D']) {
    const url = links.find(url => url.searchParams.get('station') === station)
    otherStations.push([station, await launchPage(url.href)])
  }
  const media = await visitor.request.get(origin + '/scenery/gate.mp4', {headers:{range:'bytes=0-31'}})
  assert.equal(media.status(),206)
  assert.equal((await media.body()).length,32)
  assert.match(media.headers()['content-type'], /video\/mp4/)
  assert.equal((await visitor.request.get(origin + '/scenery/gate.mp4', {headers:{range:'bytes=999999999999-'}})).status(),416)
  const call = (page, path, params) =>
    page.evaluate(
      async ([path, params]) => {
        const grant = sessionStorage.getItem('frame.companion.clientGrant')
        const response = await fetch(path, {
          method: params ? 'POST' : 'GET',
          headers: {
            ...(grant ? { authorization: 'Bearer ' + grant } : {}),
            'content-type': 'application/json',
          },
          body: params ? JSON.stringify(params) : undefined,
        })
        return {
          status: response.status,
          body: await response.json().catch(() => null),
        }
      },
      [path, params],
    )
  const state = page => call(page, '/api/frame/state?event=festival')
  const wall = op.locator('.festival-control')
  await wall.getByText('1 display client checked in', {exact:true}).waitFor({timeout:15000})
  for (const id of ['A','B','C','D','E']) {
    await wall.locator('article').filter({has:op.getByRole('link',{name:'Open station '+id,exact:true})}).getByText(/1 checked in/).waitFor({timeout:15000})
  }
  const draftA = await capture(a)
  await a.getByRole('button', { name: 'Save', exact: true }).click()
  const captured = Buffer.from(draftA.split(',')[1], 'base64')
  assert.deepEqual(await download(a), captured)
  await wall.getByAltText('Latest saved photo at station A').waitFor({timeout:15000})
  const [row] = (await state(op)).body.photos
  assert.equal(row.digest, hash(captured))
  assert.equal(row.mime, 'image/png')
  assert.equal(row.captureInput, 'local-replay')
  assert.equal((await state(b)).body.photos.length, 0)
  assert.equal((await state(screen)).body.photos.length, 0)
  assert.equal((await state(visitor)).status, 403)
  assert.equal((await call(b, row.previewUrl)).status, 403)
  const decision = {
    event: 'festival',
    station: 'A',
    photoId: row.id,
    approved: true,
  }
  assert.equal((await call(a, '/api/frame/moderate', decision)).status, 403)
  const artistDraft = await capture(e)
  await e.getByRole('button', {name:'Save',exact:true}).click()
  await e.getByAltText(/Saved photograph/).waitFor()
  assert.equal((await state(screen)).body.photos.length,0)
  await op.getByRole('button',{name:'Approve for stage',exact:true}).click()
  await screen.getByAltText(/Approved photo/).waitFor()
  const approved = (await state(screen)).body.photos[0]
  assert.equal(approved.station, 'E')
  assert.equal(approved.digest, hash(Buffer.from(artistDraft.split(',')[1], 'base64')))
  assert.equal(approved.lastClaim, null)
  const claim = row.lastClaim.link
  const first = await visitor.request.get(claim)
  assert.deepEqual(await first.body(), captured)
  await visitor.getByRole('textbox',{name:/claim|ticket/i}).fill(claim)
  await visitor.getByRole('button',{name:'Retrieve original',exact:true}).click()
  assert.equal(await visitor.getByAltText('Claimed original').getAttribute('src'), draftA)
  await op.getByRole('button',{name:'Withdraw from stage',exact:true}).click()
  await screen.getByAltText(/Approved photo/).waitFor({state:'detached'})
  const draftB = await capture(b)
  assert.notEqual(draftB, draftA)
  await b.getByRole('button', { name: 'Save', exact: true }).click()
  assert.deepEqual(
    await download(b),
    Buffer.from(draftB.split(',')[1], 'base64'),
  )
  for (const [station, page] of otherStations) {
    assert.deepEqual((await state(page)).body.photos, [])
    const draft = await capture(page)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    assert.deepEqual(await download(page), Buffer.from(draft.split(',')[1], 'base64'))
    const [saved] = (await state(page)).body.photos
    assert.equal(saved.station, station)
    assert.equal((await call(a, saved.previewUrl)).status, 403)
  }
  await stop()
  links = await start()
  assert.equal((await state(op)).status, 403)
  const newOp = await launchPage(
    links.find(url => url.searchParams.get('view') === 'operator').href,
  )
  const restoredRows = (await state(newOp)).body.photos
  assert.deepEqual(restoredRows.map(photo => photo.station), ['A', 'B', 'C', 'D', 'E'])
  assert.equal(restoredRows.find(photo => photo.id === row.id && photo.station === row.station)?.captureInput, 'local-replay')
  const restored = await visitor.request.get(claim)
  assert.equal(restored.headers()['content-type'].split(';')[0], 'image/png')
  assert.deepEqual(await restored.body(), captured)
  const stationUrl = links.find(url => url.searchParams.get('view') === 'booth')
  const legacy = await launchPage(
    origin +
      '/festival/station#' +
      new URLSearchParams(stationUrl.hash.slice(1)).get('grant'),
  )
  await legacy.getByRole('button', { name: 'Capture photo' }).waitFor()
  const shown = await legacy
    .locator('canvas')
    .evaluate(canvas => canvas.toDataURL('image/png'))
  await legacy.getByRole('button', { name: 'Capture photo' }).click()
  const originalLink = legacy.getByRole('link', { name: 'Retrieve original' })
  await originalLink.waitFor()
  const retained = await visitor.request.get(
    await originalLink.getAttribute('href'),
  )
  assert.deepEqual(
    await retained.body(),
    Buffer.from(shown.split(',')[1], 'base64'),
  )
  console.log(
    'Passed browser camera 157×93, quota retry, retake, reload, claim and downloads; five scoped station clients, operator, display, visitor, grant rotation and SQLite restart.',
  )
} finally {
  await browser.close()
  await stop()
  await rm(root, { recursive: true, force: true })
}
