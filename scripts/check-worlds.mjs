import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const base = new URL(process.env.FRAME_ACCEPTANCE_URL ?? 'http://127.0.0.1:41820/')
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname))
const evidence = 'docs/evidence/three-worlds'
await mkdir(evidence, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [size, width, height] of [['desktop', 1366, 900], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height } })
    const page = await context.newPage()
    const screenshot = async name => {
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      await page.screenshot({ path: join(evidence, name + '-' + size + '.png') })
    }
    await page.goto(base.href)
    await page.getByRole('heading', {name: /Three worlds/}).waitFor()
    await screenshot('landing')
    for (const world of ['birthday', 'festival', 'campaign']) {
      await page.goto(new URL('?mode=' + world, base).href)
      await page.locator('.fixture-feed img[src]').waitFor()
      await screenshot(world)
      if (world === 'festival') {
        const still = await page.locator('.fixture-feed img').getAttribute('src')
        await page.waitForFunction(previous => document.querySelector('.fixture-feed img')?.src !== previous, still)
      }
      await page.getByRole('button', {name: 'How it works'}).click()
      await page.getByRole('heading', {name: 'Follow a photograph'}).waitFor()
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
    await context.close()
  }
  console.log('Verified all three worlds at desktop and mobile widths, festival loop, activation captures and approval totals.')
} finally {
  await browser.close()
}
