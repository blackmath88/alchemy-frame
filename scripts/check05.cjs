const pw = require('playwright'),
  assert = require('node:assert/strict')
const host = process.env.FRAME_URL || 'http://127.0.0.1:4177',
  name = process.argv[2] || 'chromium'
;(async () => {
  const b = await pw[name].launch(
    name === 'chromium' && process.env.CHROMIUM
      ? { executablePath: process.env.CHROMIUM }
      : {},
  )
  try {
    const p = await b.newPage({
      viewport: { width: 1440, height: 940 },
      hasTouch: true,
    })
    p.setDefaultTimeout(12000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
    })
    p.on('request', (r) => {
      if (!r.url().startsWith(host + '/') && !r.url().startsWith('data:'))
        errors.push(r.url())
    })
    const button = (id) => p.locator('[data-act="' + id + '"]:visible').first()
    const act = (id) => button(id).click()
    const open = async (q) => {
      await p.goto(host + '/?' + q)
      await button('run').waitFor()
      await p.evaluate(() => document.fonts.ready)
    }
    const wait = async (str) =>
      p.locator('.result').filter({ hasText: str }).waitFor()
    const check = async () =>
      assert(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
        p.url(),
      )
    for (const study of ['main', 'code', 'world', 'predict']) {
      await open('study=' + study + '&scale=birthday')
      await act('line:2')
      const before = await button('line:2').boundingBox()
      await button('run').focus()
      await p.keyboard.press('Enter')
      await wait('Byte')
      await p.reload()
      await wait('Noch kein')
      await p.selectOption('select', 'device')
      await p.waitForFunction(() => location.search.includes('store=device'))
      await act('run')
      await wait('Byte')
      await p.reload()
      await wait('vorhanden')
      await act('scale:festival')
      await button('station:E').waitFor()
      const after = await button('line:2').boundingBox()
      if (study !== 'predict')
        assert(
          Math.abs(before.y - after.y) < 1,
          JSON.stringify([before, after]),
        )
      await act('station:E')
      await button('run').tap()
      await wait('Byte')
      await act('policy:favourite')
      await act('policy:prepare')
      await act('policy:approve')
      await p.waitForSelector('.audience img')
      await act('policy:withdraw')
      await p.waitForSelector('.audience img', { state: 'detached' })
      await act('answer:1')
      await act('reveal')
      await p.waitForSelector('.outcome')
      await act('native')
      await p
        .locator('dialog pre')
        .first()
        .filter({ hasText: 'update' })
        .waitFor()
      await act('forward')
      await act('forward')
      await act('forward')
      assert.match(
        await p.locator('dialog pre').first().innerText(),
        /"verified": 5/,
      )
      await act('record:sticker')
      await act('forward')
      await act('forward')
      assert.match(await p.locator('dialog pre').first().innerText(), /noop/)
      await act('record:release')
      await act('play')
      await act('play')
      await p.keyboard.press('Escape')
      await act('scale:campaign')
      await button('station:C').waitFor()
      await act('answer:1')
      await act('reveal')
      await act('all')
      await p.waitForFunction(() =>
        [...document.querySelectorAll('.node')].every((x) =>
          x.textContent.includes('✓'),
        ),
      )
      await act('station:B')
      await p.locator('.shutter').filter({ hasText: 'sports' }).waitFor()
      await act('run')
      await wait('Byte')
      await act('evidence')
      assert.match(await p.locator('dialog').innerText(), /saveAndRetrieve/)
      await act('close')
      await act('menu')
      await act('lesson:5')
      await act('sticker')
      await p.waitForSelector('figure img')
      await act('reset')
      await wait('Noch kein')
      console.log(name, study, 'passed')
    }
    await p.emulateMedia({ reducedMotion: 'reduce' })
    for (const w of name === 'chromium'
      ? [320, 390, 430, 768, 1024, 1440, 1920]
      : [390]) {
      await p.setViewportSize({ width: w, height: 844 })
      for (const s of ['main', 'code', 'world', 'predict']) {
        await open('study=' + s + '&scale=campaign')
        await check()
        await act('software')
        await check()
        await act('menu')
        await act('lesson:7')
        await p.waitForFunction(() =>
          document.activeElement.dataset.act?.startsWith('answer:'),
        )
        assert(
          await p.evaluate(() => {
            const r = document.activeElement.getBoundingClientRect()
            return (
              r.top >= 0 &&
              r.bottom <= innerHeight &&
              document.getAnimations().length === 0
            )
          }),
        )
        await check()
      }
    }
    await open('lab=6&open=native')
    await p.locator('dialog').filter({ hasText: 'Reparatur' }).waitFor()
    await p.goto(host + '/review.html')
    await check()
    assert.deepEqual(errors, [])
    console.log(b.version(), 'PASS', host)
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
