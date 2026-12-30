// Walks through a published copy as a visitor would, in fresh contexts, with its real headers.
//   PLAYWRIGHT=/path/to/playwright node studies/explainer-02/tests/live.mjs https://… [chromium|firefox|webkit]
import { createRequire } from 'node:module'
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
const base = process.argv[2], name = process.argv[3] ?? 'chromium', browser = await pw[name].launch(), bad = [], ok = []
const check = (condition, what) => (condition ? ok : bad).push(what)
async function open(hash, phone) {
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true } : { viewport: { width: 1440, height: 900 } }), page = await context.newPage()
  page.on('pageerror', e => bad.push('error ' + e.message)); page.on('console', m => m.type() === 'error' && bad.push('console ' + m.text().slice(0, 200)))
  page.on('requestfailed', r => bad.push('failed ' + r.url())); page.on('request', r => /^https?:/.test(r.url()) && !r.url().startsWith(new URL(base).origin) && bad.push('foreign request ' + r.url()))
  await page.goto(base + hash); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400); return page
}
const text = (page, selector) => page.locator(selector).first().innerText()
for (const phone of [false, true]) { const at = phone ? ' (phone)' : ''
  let p = await open('/', phone)
  check(await p.evaluate(() => document.fonts.check('16px Geist')), 'fonts' + at); check(await p.locator('.entrance-world svg').count() === 3, 'three worlds drawn' + at)
  for (const world of ['birthday', 'festival', 'enterprise']) { await p.goto(base + '/#view=entrance'); await p.locator(`.entrance-world[data-world=${world}]`).click(); await p.waitForTimeout(500); check(p.url().includes('world=' + world) && await p.locator('.map-node').count() === 9, 'enter ' + world + at) }
  await p.context().close()
  p = await open('/#view=lab&change=capacity&step=one', phone); await p.locator('.lab-action').click(); await p.waitForTimeout(800)
  check(await p.locator('.lab-booth svg:not([hidden])').count() === 5 && /2 resources/.test(await text(p, '.lab-stage')) && /profile\.json rewritten/.test(await text(p, '[data-slot=workspace]')) && /unchanged/.test(await text(p, '[data-slot=catalog]')), 'one to five' + at)
  await p.locator('.lab-action').click(); await p.waitForTimeout(400); check(await p.locator('.lab-booth svg:not([hidden])').count() === 1, 'back to one' + at)
  await p.reload(); check(/step=back/.test(p.url()), 'reload keeps the step' + at); await p.goBack(); await p.waitForTimeout(300); check(await p.locator('.lab-booth svg:not([hidden])').count() === 5, 'Back returns to five' + at)
  await p.locator('[data-lab-panel=roles]').click(); check(await p.locator('.lab-role').count() === 7, 'who does what' + at); await p.context().close()
  p = await open('/#view=lab&change=printing&step=declared', phone); check(/0 digital jobs/.test(await text(p, '.lab-stage')), 'printer without jobs' + at); await p.locator('.lab-action').click(); await p.waitForTimeout(400); check(/No paper came out/.test(await text(p, '.lab-stage')), 'job without paper' + at); await p.context().close()
  p = await open('/#view=camera&input=replay', phone); for (const input of ['webcam', 'generated', 'cabin']) { await p.locator(`.cam-source-btn[data-input=${input}]`).click(); await p.waitForTimeout(600); check(/const camera = yield\* CaptureInput/.test(await text(p, '.cam-shutter')), 'camera ' + input + at) } check(/Nobody has built the plug/.test(await text(p, '.cam-consequence')), 'cabin has no plug' + at); await p.context().close()
  for (const cap of ['camera', 'printing']) { p = await open(`/#view=workspace&world=festival&cap=${cap}&depth=compare`, phone); check((await text(p, '#inspector-host')).length > 400, 'compare ' + cap + at); await p.context().close() }
  p = await open('/#view=workspace&world=festival&cap=storage&map=full', phone); check(await p.locator('.map-edges path').count() > 8, 'full map' + at); await p.locator('[data-map-view=resources]').click(); check(await p.locator('[data-resource]').count() === 3, 'what must exist' + at); await p.context().close()
  p = await open('/#view=workspace&world=festival&cap=pickup&story=5', phone); await p.locator('[data-decision=cancel]').click(); check(/ticket is refused/.test(await text(p, '.scene')), 'festival ending' + at); await p.context().close()
  p = await open('/#view=workspace&world=enterprise&cap=coordination&story=6', phone); await p.locator('[data-campaign=sport]').click(); check(/Scoring\. Nobody has written it/.test(await text(p, '.scene')), 'campaign' + at); await p.context().close()
  p = await open('/#view=workspace&world=birthday&cap=camera', phone); await p.locator('#app-launch-btn').click(); const app = p.frameLocator('dialog iframe:not([hidden])')
  await app.getByRole('button', { name: /Auslösen/ }).first().click(); await app.getByRole('button', { name: /Speichern/ }).first().click({ timeout: 9000 }); await p.waitForTimeout(500)
  const photos = () => p.evaluate(() => JSON.parse(sessionStorage['frame04:album:birthday'] ?? '{"photos":[]}').photos.length); check(await photos() === 1, 'photo saved' + at); await p.reload(); check(await photos() === 1, 'photo survives reload' + at); await p.context().close()
}
console.log(name, ok.length, 'ok', bad.length ? '\nBAD\n' + [...new Set(bad)].join('\n') : 'all good'); await browser.close(); process.exit(bad.length ? 1 : 0)
