const pw = require('playwright'),
  path = require('node:path'),
  assert = require('node:assert/strict')
const host = process.env.FRAME_URL || 'http://127.0.0.1:4176',
  engine = process.argv[2] || 'chromium'
;(async () => {
  const browser = await pw[engine].launch(
    engine === 'chromium' && process.env.CHROME
      ? { executablePath: process.env.CHROME }
      : {},
  )
  try {
    console.log(host, engine, browser.version())
    const context = await browser.newContext({
      bypassCSP: engine === 'chromium',
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    })
    const errors = []
    context.on('request', (r) => {
      if (!r.url().startsWith(host + '/') && !r.url().startsWith('data:'))
        errors.push(r.url())
    })
    context.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url() + ' ' + r.status())
    })
    context.on('page', (p) => {
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text().slice(0, 140))
      })
    })
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const el = (id) => page.locator('[data-do="' + id + '"]:visible').first(),
      click = (id) => el(id).click()
    const check = async (tag) => {
      await page.evaluate(() => document.fonts.ready)
      assert(
        await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
        tag + ' overflow',
      )
      if (engine === 'chromium') {
        await page
          .addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
          .catch(() => {})
        const violations = await page.evaluate(async () =>
          window.axe
            ? (await axe.run()).violations.map((v) => [
                v.id,
                v.nodes[0].target,
                v.nodes[0].failureSummary,
              ])
            : ['axe unavailable'],
        )
        assert.deepEqual(violations, [], tag)
      }
    }
    const capture = async () => {
      await click('shoot')
      await click('save')
    }
    for (const d of ['physical', 'world', 'instrument']) {
      const goto = async (q) => {
        await page.goto(host + '/' + d + '/?' + q)
        await page.waitForSelector('main')
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await goto('view=camera')
      await check(d + ' camera')
      await el('shoot').focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      assert.equal(
        await page.evaluate(() => document.activeElement.dataset.do),
        'shoot',
      )
      await el('shoot').tap()
      await click('retake')
      await capture()
      await check(d + ' detail')
      await click('fav')
      await click('copy')
      assert.equal(await page.locator('main .star').count(), 1)
      await click('album')
      await click('open1')
      await page.reload()
      await el('trace').waitFor()
      assert.equal(await page.locator('main .star').count(), 0)
      await click('trace')
      await check(d + ' trace')
      await click('connect')
      for (let i = 0; i < 4; i++) await click('next')
      assert.match(
        await page.locator('.lesson').innerText(),
        /Keine Ressourcen/,
      )
      await click('print')
      await click('order')
      await click('detail')
      await click('trace')
      for (let i = 0; i < 5; i++) await click('next')
      assert.match(await page.locator('.lesson').innerText(), /1 Druck/)
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await goto('mode=festival&view=wall')
      assert.equal(await page.locator('.thumb').count(), 5)
      await page.locator('.thumb').first().click()
      await capture()
      await click('queue')
      assert.equal(await page.locator('[data-do=toggle3]').count(), 0)
      await page.locator('.compact').selectOption('4')
      await capture()
      await click('queue')
      await check(d + ' queue')
      await click('toggle4')
      const stage = await context.newPage()
      await stage.goto(host + '/' + d + '/?mode=festival&view=stage')
      await click('toggle4')
      await stage.waitForSelector('.audience img')
      assert.equal(await stage.locator('button').count(), 0)
      await click('toggle4')
      await stage.waitForSelector('.vacant')
      await stage.close()
      await click('pickup')
      await page.fill('input', 'E0004')
      await page.press('input', 'Enter')
      await page.waitForSelector('#claim img')
      assert.equal(
        await page.evaluate(() => document.getAnimations().length),
        0,
      )
      await goto('mode=campaign&view=camera')
      await capture()
      await click('overview')
      assert.deepEqual(await page.locator('.grid button').allTextContents(), [
        'Port Echo · 1 Foto',
        'Relay Park · 0 Fotos',
        'Arcade Square · 0 Fotos',
      ])
      await page.locator('.grid button').nth(1).click()
      await click('album')
      assert.equal(await page.locator('figure').count(), 0)
      console.log(d, 'journeys passed')
      if (engine === 'chromium') {
        for (const width of [
          320, 390, 619, 620, 621, 768, 850, 851, 1024, 1440, 1920,
        ]) {
          await page.setViewportSize({ width, height: width < 500 ? 844 : 960 })
          for (const url of [
            '',
            'mode=festival&view=camera',
            'mode=festival&view=queue',
            'mode=campaign&view=overview',
            'view=trace',
          ]) {
            await goto(url)
            assert(
              await page.evaluate(
                () => document.body.scrollWidth <= innerWidth + 1,
              ),
              d + ' ' + width + ' ' + url,
            )
          }
        }
        console.log(d, 'responsive passed')
      }
    }
    await page.goto(host + '/review/')
    await page.waitForSelector('iframe')
    assert.equal(await page.locator('iframe').count(), 3)
    await page.selectOption('[name=view]', 'trace')
    for (const frame of page.frames().slice(1))
      await frame.waitForSelector('.trace')
    await page.click('#reset')
    await page.waitForSelector('iframe')
    assert.deepEqual(errors, [])
    console.log('PASS hub, requests and console')
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
