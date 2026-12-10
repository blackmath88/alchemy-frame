import assert from 'node:assert/strict'
import { mkdir, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const base = new URL(process.env.FRAME_ACCEPTANCE_URL ?? 'http://127.0.0.1:41820/')
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname))
const evidence = process.env.FRAME_PROOF_DIR || await mkdtemp(join(tmpdir(), 'frame-worlds-'))
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [size, width, height] of [['desktop', 1366, 900], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } })
    const offOrigin = []
    const apiRequests = []
    context.on('request', request => {
      const url = new URL(request.url())
      if (url.origin !== base.origin) offOrigin.push(url.origin)
      if (url.pathname.startsWith('/api/') || url.pathname.includes('/original/')) apiRequests.push(url.pathname)
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10_000)
    const screenshot = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: join(evidence, name + '-' + size + '.png') })
    }
    await page.goto(base.href)
    await page.getByRole('heading', {name: /Three worlds/}).waitFor()
    await screenshot('landing')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.matches(':focus-visible')), true)
    await page.keyboard.press('Tab')
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: 'Take photo' }).waitFor()
    for (const world of ['birthday', 'festival', 'campaign']) {
      const route = '?mode=' + world + (world === 'festival' ? '&view=booth&station=A' : '')
      await page.goto(new URL(route, base).href)
      if (world === 'campaign') {
        await page.locator('.fixture-feed img[src]').waitFor()
      } else {
        await page.waitForFunction(() => [...document.querySelectorAll('video')].some(v => v.readyState >= 2))
      }
      await screenshot(world)
      if (world === 'festival') {
        await page.waitForFunction(() => document.querySelector('video')?.currentTime > .1)
      }
      if (world === 'campaign') {
        await page.getByRole('button', {name: 'How it works'}).click()
        await page.getByRole('heading', {name: 'Follow a photograph'}).waitFor()
      } else {
        await page.locator('.experience-explainer').evaluate(el => el.scrollIntoView({block:'start'}))
      }
      await screenshot(world + '-how')
    }
    for (const tenant of ['music', 'sports', 'retail']) {
      await page.goto(new URL('?mode=campaign&tenant=' + tenant, base).href)
      const button = name => page.getByRole('button', {name, exact: true})
      await button('Instant').click()
      await button('Take photo').click()
      await button('Save').click()
      await page.getByAltText(/Saved photograph/).waitFor()
      if (tenant === 'music') {
        await button('Open operator workspace').click()
        await button('Approve').click()
        await button('Withdraw approval').waitFor()
      }
    }
    await page.goto(new URL('?mode=campaign&view=central', base).href)
    const rows = page.locator('tbody tr')
    await rows.nth(2).waitFor()
    for (const [i, tenant] of ['Music', 'Sports', 'Retail'].entries()) {
      assert.deepEqual(await rows.nth(i).locator('th,td').allTextContents().then(cells => cells.slice(0,3)), [tenant, '1', i === 0 ? '1' : '0'])
    }
    await screenshot('campaign-central')
    const mockGrant = 'F'.repeat(43)
    await page.goto(new URL('?mode=festival&view=booth&station=A&host=companion#grant=' + mockGrant, base).href)
    await page.getByRole('button', { name: 'Take photo' }).waitFor()
    assert.equal(await page.evaluate(() => sessionStorage.getItem('frame.companion.clientGrant')), null)
    await page.evaluate(grant => sessionStorage.setItem('frame.companion.clientGrant', grant), mockGrant)
    await page.goto(new URL('?mode=festival&publication=web&host=companion', base).href)
    await page.getByRole('heading', { level: 1 }).waitFor()
    await page.goto(new URL('?party=join&event=birthday#invite=' + mockGrant, base).href)
    await page.getByText('Open this link from the local FRAME companion.').waitFor()
    assert.equal(await page.evaluate(() => sessionStorage.getItem('frame.birthday.link/join/birthday')), null)
    assert.deepEqual(apiRequests, [])
    assert.deepEqual(offOrigin, [])
    await context.close()
  }
  console.log('Verified all three worlds at desktop and mobile widths, keyboard entry, festival replay, activation isolation and offline grant isolation. Screenshots: ' + evidence)
} finally {
  await browser.close()
}
