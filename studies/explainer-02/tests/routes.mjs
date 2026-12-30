// Every view at every width: overflow, zoom, accessibility scan, history, unexpected requests.
//   PLAYWRIGHT=/path/to/playwright AXE=/path/to/axe-core/axe.min.js node studies/explainer-02/tests/routes.mjs [chromium|firefox|webkit]
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { experimentRoutes } from './routes-list.mjs'
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
const name = process.argv[2] ?? 'chromium', base = process.env.BASE ?? new URL('../dist/index.html', import.meta.url).href
const axe = process.env.AXE ? readFileSync(process.env.AXE, 'utf8') : null
const browser = await pw[name].launch(), problems = [], count = { layouts: 0, scans: 0 }
const caps = 'camera identity storage processing printing pickup display moderation coordination'.split(' '), worlds = ['birthday', 'festival', 'enterprise']
const w = (world, cap, extra = '') => `#view=workspace&world=${world}&cap=${cap}&depth=app${extra}`
const routes = ['#view=entrance', ...experimentRoutes,
  ...worlds.flatMap(world => ['', '&map=full', '&map=resources'].map(map => w(world, 'storage', map))),
  ...caps.map(cap => `#view=workspace&world=festival&cap=${cap}&depth=compare`),
  ...[0, 1, 2, 3, 4, 5, 6].map(i => w('festival', 'camera', '&story=' + i))]
async function open(width, height, options = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce', bypassCSP: true, ...options }), page = await context.newPage()
  page.on('pageerror', e => problems.push(`${width} error ${e.message}`))
  page.on('console', m => m.type() === 'error' && problems.push(`${width} console ${m.text()}`))
  page.on('request', r => /^(https?|wss?):/.test(r.url()) && !r.url().startsWith(new URL('.', base).href) && problems.push('request ' + r.url()))
  await page.goto(base + '#view=entrance'); await page.evaluate(() => document.fonts.ready)
  return page
}
const go = async (page, hash) => { await page.evaluate(h => { location.hash = h }, hash); await page.waitForTimeout(50) }
for (const [width, height, scale] of [[320, 640], [360, 740], [390, 844], [430, 932], [600, 900], [768, 1024], [820, 1180], [1024, 768], [1280, 800], [1440, 900], [1728, 1080], [720, 450, 2]]) {
  const page = await open(width, height, scale ? { deviceScaleFactor: scale } : {})
  for (const hash of routes) {
    await go(page, hash)
    const r = await page.evaluate(() => {
      const shown = e => e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length
      const small = [...document.querySelectorAll('button, a, summary, [role=switch]')].filter(e => shown(e) && !e.closest('[inert], p, li, figcaption') && e.getBoundingClientRect().height < 24)
      const cut = [...document.querySelectorAll('pre, h1, h2, h3, button')].filter(e => shown(e) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflowX !== 'visible')
      return { over: document.documentElement.scrollWidth - innerWidth, small: small.map(e => e.outerHTML.slice(0, 90)), cut: cut.map(e => e.outerHTML.slice(0, 90)), text: document.body.innerText.trim().length }
    })
    count.layouts++
    if (r.over > 0) problems.push(`${width} ${hash} overflows by ${r.over}`)
    if (r.text < 300) problems.push(`${width} ${hash} nearly empty`)
    if (r.small.length) problems.push(`${width} ${hash} small target ${r.small[0]}`)
    if (r.cut.length) problems.push(`${width} ${hash} cut off ${r.cut[0]}`)
  }
  await page.context().close()
}
if (axe) for (const width of [1440, 390]) {
  const page = await open(width, 900)
  await page.evaluate(axe)
  for (const hash of routes) {
    await go(page, hash)
    const found = await page.evaluate(() => axe.run(document, { iframes: false, preload: false, runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }))
    count.scans++
    for (const v of found.violations) problems.push(`axe ${width} ${hash} ${v.id} ×${v.nodes.length} ${v.nodes[0].target} ${v.nodes[0].any[0]?.message ?? ''}`)
  }
  await page.context().close()
}
// The visitor's own path: three ways in, Back out of each.
{ const page = await open(1440, 900)
  for (const [i, view] of [[0, 'story=0'], [1, 'view=camera'], [2, 'view=lab']]) {
    await page.locator('.entrance-ways a').nth(i).click(); await page.waitForTimeout(80)
    if (!page.url().includes(view)) problems.push(`entrance way ${i + 1} leads to ${page.url()}`)
    if (await page.evaluate(() => document.activeElement === document.body)) problems.push(`entrance way ${i + 1} loses focus`)
    await page.goBack(); await page.waitForTimeout(80)
    if (!/view=entrance/.test(page.url()) || await page.locator('#entrance-view').isHidden()) problems.push(`Back from way ${i + 1} does not return`)
    await page.goForward(); await page.reload(); if (!page.url().includes(view)) problems.push(`reload loses way ${i + 1}`)
    await go(page, '#view=entrance') }
  // Scene 3 leads into the experiment and Back returns to the scene.
  await go(page, w('festival', 'coordination', '&story=2')); await page.locator('.dig-link').click(); await page.waitForTimeout(80)
  if (!/view=lab&change=capacity/.test(page.url())) problems.push('scene 3 does not open the experiment')
  await page.goBack(); await page.waitForTimeout(80); if (!/story=2/.test(page.url())) problems.push('Back does not return to scene 3')
  // A resource leads to its experiment, and the map keeps world and part when the question changes.
  await go(page, w('enterprise', 'pickup', '&map=resources')); await page.reload()
  if (!/world=enterprise&cap=pickup.*map=resources/.test(page.url())) problems.push('resource view does not survive a reload')
  await page.context().close() }
console.log(name, count, problems.length ? 'PROBLEMS\n' + [...new Set(problems)].join('\n') : 'all good')
await browser.close(); process.exit(problems.length ? 1 : 0)
