// Exercise the production UI and its decoder lifecycle using only loopback media.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright-core'

const entry = new URL(process.env.FRAME_ACCEPTANCE_URL ?? 'http://127.0.0.1:41820/')
assert.ok(['127.0.0.1', 'localhost'].includes(entry.hostname))
const browser = await chromium.launch({channel: 'chrome'})
const digests = new Set()
try {
  const context = await browser.newContext()
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  const offOrigin = new Set()
  page.on('request', request => {
    const url = new URL(request.url())
    if (/^https?:$/.test(url.protocol) && url.origin !== entry.origin) offOrigin.add(url.origin)
  })
  for (const station of ['birthday', 'A', 'B', 'C', 'D', 'E']) {
    if (station === 'E') {
      await page.goto(new URL('?mode=festival', entry).href)
      const register = page.getByRole('button', {name:'Register artist booth'})
      await register.click()
      await register.waitFor({state:'detached'})
    }
    const query = station === 'birthday' ? '?mode=birthday&view=booth' : '?mode=festival&view=booth&station=' + station
    await page.goto(new URL(query, entry).href)
    const video = page.locator('video[data-scenic-source="' + station + '"]')
    await video.scrollIntoViewIfNeeded()
    await page.waitForFunction(() => document.querySelector('video[data-scenic-source]')?.currentTime > 0.2)
    await page.getByRole('button', {name: 'Instant', exact: true}).click()
    const original = await video.evaluate(async video => {
      video.pause()
      // Seek and sample the actual decoded frame that will be in the booth at shutter time.
      await new Promise(resolve => {
        video.addEventListener('seeked', resolve, { once: true })
        video.currentTime = 2
      })
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      canvas.getContext('2d').drawImage(video, 0, 0)
      window.checkedReplay = video
      return canvas.toDataURL('image/png')
    })
    await page.getByRole('button', {name: 'Take photo', exact: true}).click()
    const shown = await page.getByRole('img', {name: /Captured preview/}).getAttribute('src')
    assert.equal(shown === original, true, station + ' shutter must retain the selected video frame')
    const bytes = Buffer.from(original.split(',')[1], 'base64')
    assert.equal(bytes.readUInt32BE(16), 640)
    assert.equal(bytes.readUInt32BE(20), 400)
    digests.add(createHash('sha256').update(bytes).digest('hex'))
    await page.waitForFunction(() => !window.checkedReplay.isConnected && !window.checkedReplay.hasAttribute('src') && window.checkedReplay.paused)
  }
  assert.equal(digests.size, 6, 'Each input must capture distinct scene pixels')
  await page.route('**/scenery/garden.mp4', route => route.abort())
  await page.goto(new URL('?mode=birthday&view=booth', entry).href)
  await page.locator('video[data-playback="failed"]').waitFor()
  await page.getByRole('button', {name:'Instant',exact:true}).click()
  await page.getByRole('button', {name:'Take photo',exact:true}).click()
  await page.getByText(/Scenic replay unavailable\. Retry/).first().waitFor()
  assert.equal(await page.getByRole('img', {name: /Captured preview/}).count(), 0)
  await page.unroute('**/scenery/garden.mp4')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  await page.waitForFunction(() => {
    const video = document.querySelector('video[data-scenic-source]')
    return video?.readyState >= 2 && video.paused
  })
  assert.deepEqual([...offOrigin], [])
  console.log('Six distinct moving replays verified. Scoped decoders released. Shutter matched the paused decoded PNG exactly. Failed media yielded no draft; reduced-motion playback paused. External media requests: 0.')
} finally {
  await browser.close()
}
