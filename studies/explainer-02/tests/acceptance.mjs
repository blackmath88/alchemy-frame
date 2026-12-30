// Browser acceptance for the built explainer. Needs Playwright with its browsers, which this repository does not install:
//   PLAYWRIGHT=/path/to/node_modules/playwright node studies/explainer-02/tests/acceptance.mjs [chromium|firefox|webkit]
import { createRequire } from 'node:module'
const pw = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright')
const name = process.argv[2] ?? 'chromium', base = new URL('../dist/index.html', import.meta.url).href
const caps = 'camera identity storage processing printing pickup display moderation coordination'.split(' '), worlds = ['birthday', 'festival', 'enterprise']
const b = await pw[name].launch(), bad = [], ok = [], check = (c, m) => (c ? ok : bad).push(m)
const open = async (w, hash, opt = {}) => { const c = await b.newContext({ viewport: { width: w, height: w < 700 ? 844 : 900 }, ...opt }), p = await c.newPage(); p.errs = []; p.net = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => m.type() == 'error' && p.errs.push(m.text())); p.on('request', r => /^(https?|wss?):/.test(r.url()) && p.net.push(r.url())); await p.goto(base + hash); await p.evaluate(() => document.fonts.ready); return p }
const url = (w, c, d, x = '') => `#view=workspace&world=${w}&cap=${c}&depth=${d}${x}`
// 1. 27 × 5 routes, overflow, positions
const pos = {}
for (const w of [1440, 390]) { const p = await open(w, url('birthday', 'camera', 'app'))
  for (const W of worlds) for (const c of caps) for (const d of ['app', 'effect', 'alchemy', 'evidence', 'compare']) {
    await p.evaluate(h => { location.hash = h }, url(W, c, d)); await p.waitForTimeout(15)
    const r = await p.evaluate(() => ({ o: document.documentElement.scrollWidth - innerWidth, t: document.querySelector('#inspector-host').innerText.length, u: (() => { const c = document.body.cloneNode(true); c.querySelectorAll('pre,.fragment,script').forEach(e => e.remove()); return /\bundefined\b|\[object|\bNaN\b/.test(c.textContent) })() }))
    if (r.o > 0) bad.push(`overflow ${w} ${W}/${c}/${d} ${r.o}`); if (r.t < 200) bad.push(`thin ${W}/${c}/${d}`); if (r.u) bad.push(`undefined text ${W}/${c}/${d}`)
    if (d === 'app') { const n = await p.$$eval('.map-node', a => a.map(e => e.dataset.cap + e.style.left + e.style.top).join()); pos[w] ??= n; if (pos[w] !== n) bad.push(`map moved ${w} ${W}`) }
  }
  check(!p.errs.length, `no console errors ${w} ${p.errs[0] ?? ''}`); check(!p.net.length, `no network ${w} ${p.net[0] ?? ''}`); await p.context().close() }
// 2. overflow at all widths, plus 200 % zoom equivalent
for (const w of [320, 390, 640, 768, 960, 1024, 1140, 1440]) { const p = await open(w, '')
  for (const h of ['#view=entrance', url('festival', 'camera', 'app', '&map=full'), url('festival', 'camera', 'compare'), url('birthday', 'printing', 'compare'), ...[0, 1, 2, 3, 4, 5, 6].map(i => `#view=workspace&world=festival&cap=camera&depth=app&story=${i}`)]) { await p.evaluate(h => { location.hash = h }, h); await p.waitForTimeout(60); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(`overflow ${w} ${h} ${o}`) }
  await p.context().close() }
// 3. comparison
{ const p = await open(1440, url('festival', 'camera', 'compare'))
  const r = await p.evaluate(() => ({ code: [...document.querySelectorAll('.shared-blocks .code-line')].map(e => e.closest('.listing').querySelector('.source-link').textContent.split(':')[0] + e.querySelector('.ln').textContent), cols: ['.cmp-col', '[data-row=binding] .cmp-cell', '[data-row=proof] .cmp-cell'].map(s => [...document.querySelectorAll(s)].slice(0, 3).map(e => Math.round(e.getBoundingClientRect().x)).join()), miss: document.querySelectorAll('.missing').length, wide: [...document.querySelectorAll('.listing pre')].filter(e => e.scrollWidth > e.clientWidth + 1).length }))
  check(new Set(r.code).size === r.code.length, 'shared lines appear once'); check(new Set(r.cols).size === 1, 'columns aligned ' + r.cols); check(r.miss >= 2, 'missing adapters shown'); check(!r.wide, 'no hidden code')
  await p.locator('#worlds-nav [data-world=enterprise]').click(); check(/world=enterprise.*cap=camera.*depth=compare/.test(p.url()), 'world switch keeps comparison'); check(await p.evaluate(() => document.activeElement.dataset.world) === 'enterprise', 'focus on world')
  await p.goBack(); check(/world=festival.*depth=compare/.test(p.url()), 'back restores'); await p.reload(); check(/world=festival.*depth=compare/.test(p.url()), 'reload keeps'); await p.context().close() }
// 4. clicks from the entrance
{ const p = await open(1440, ''); await p.locator('.entrance-world').first().click(); await p.locator('[data-action=open-compare], .is-compare-tab').first().click(); check(/cap=camera.*depth=compare/.test(p.url()), 'comparison in two clicks'); await p.context().close() }
// 5. keyboard focus never falls to body
{ const p = await open(1440, url('birthday', 'camera', 'app')); for (const s of ['#part-nav [data-cap=identity]', '#story-nav button:nth-child(3)', '.map-node[data-cap=storage]', '[data-action=toggle-map-mode]', '.depth-tab[data-depth=effect]', '#worlds-nav [data-world=festival]']) { await p.locator(s).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(80); const t = await p.evaluate(() => document.activeElement.tagName); check(t !== 'BODY', 'focus kept after ' + s) } await p.context().close() }
// 6. apps: capture, save, isolation, reload
{ const p = await open(1440, url('birthday', 'camera', 'app')); const count = async () => { const t = await p.frameLocator('dialog iframe:not([hidden])').locator('body').innerText(); return t.match(/Album\s*(\d+)/)?.[1] }
  // The album itself, not a label that may be missing from the current screen.
  const album = w => p.evaluate(w => { const key = Object.keys(sessionStorage).find(k => k.includes(w)); return key ? JSON.parse(JSON.parse(sessionStorage[key]).raw ?? sessionStorage[key]).photos ?? [] : [] }, w)
  const go = async w => { await p.locator(`#worlds-nav [data-world=${w}]`).click(); await p.locator('#app-launch-btn').click(); await p.waitForTimeout(500) }, close = async () => { await p.keyboard.press('Escape'); await p.waitForTimeout(150); if (await p.locator('dialog[open]').count()) await p.locator('#dialog-close').click(); await p.waitForTimeout(100) }
  try { await go('birthday'); const f = p.frameLocator('dialog iframe:not([hidden])'); await f.getByRole('button', { name: /Auslösen/ }).first().click(); await f.getByRole('button', { name: /Speichern/ }).first().click({ timeout: 9000 }); await p.waitForTimeout(500); const saved = await album('birthday'); check(saved.length === 1 && saved[0].src && saved[0].station, 'one photo with a source and a station is in the album ' + JSON.stringify(saved).slice(0, 80)); await close(); check(await p.evaluate(() => document.activeElement.id === 'app-launch-btn'), 'focus returns to Open app'); await go('enterprise'); check(await count() === '00' && !(await album('enterprise')).length, 'enterprise empty ' + await count()); await close(); await p.reload(); await go('birthday'); check(Number(await count()) >= 1, 'album survives reload ' + await count()) } catch (e) { bad.push('app flow ' + e.message.split('\n')[0]) }
  await p.context().close() }
// 7. map text and overlaps
for (const w of [320, 390, 768, 1024, 1440]) for (const W of worlds) { const p = await open(w, url(W, 'camera', 'app', '&map=full')); const r = await p.evaluate(() => { const vis = e => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).display !== 'none' }, box = e => e.getBoundingClientRect(), nodes = [...document.querySelectorAll('.map-node')], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1, out = []
    const parts = nodes.flatMap(n => [...n.children].filter(vis).map(c => [n.dataset.cap, box(c)])), labels = [...document.querySelectorAll('.edge-label')].filter(vis)
    labels.forEach((l, i) => { parts.forEach(([c, r]) => hit(box(l), r) && out.push(l.innerText + '×' + c)); labels.slice(i + 1).forEach(m => hit(box(l), box(m)) && out.push(l.innerText + '×' + m.innerText)) }); parts.forEach(([c, r], i) => parts.slice(i + 1).forEach(([d, s]) => c !== d && hit(r, s) && out.push(c + '×' + d)))
    const small = [...document.querySelectorAll('.map-canvas *')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType == 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize)); return { out, min: Math.min(...small) } }); if (r.out.length) bad.push(`map ${w} ${W}: ${r.out.slice(0, 4)}`); if (r.min < 11) bad.push(`map ${w} text ${r.min}px`); await p.context().close() }
// 8. the seven scenes: every sentence visible, every action changes the words and the drawing
for (const w of [1440, 390]) { const p = await open(w, url('birthday', 'camera', 'app', '&story=0'), { reducedMotion: 'reduce' })
  for (let i = 0; i < 7; i++) { await p.evaluate(h => { location.hash = h }, url('festival', 'camera', 'app', '&story=' + i)); await p.waitForTimeout(80)
    const hidden = await p.$$eval('.scene p, .scene footer, .scene figcaption', a => a.filter(e => !e.getClientRects().length || !e.innerText.trim()).length); check(!hidden, `scene ${i + 1} text visible ${w}`)
    const look = () => p.evaluate(() => [document.querySelector('.scene-body').innerText, document.querySelector('.story-art').outerHTML]), before = await look()
    await p.locator(i < 5 ? '[data-story=step]' : i === 5 ? '[data-decision=cancel]' : '[data-campaign=sport]').click(); const after = await look()
    check(before[0] !== after[0] && before[1] !== after[1], `scene ${i + 1} action changes words and drawing ${w}`); check(await p.evaluate(() => document.activeElement.closest('.scene') !== null), `scene ${i + 1} keeps focus ${w}`) }
  check(/Nobody has written it/.test(await p.locator('.scene').innerText()), 'scoring shown as not written'); await p.context().close() }
// 9. Back puts focus on a control inside the viewport
{ const p = await open(390, url('birthday', 'camera', 'app')); await p.locator('.depth-tab[data-depth=effect]').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(100); await p.goBack(); await p.waitForTimeout(200)
  const r = await p.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return [document.activeElement.dataset.depth, b.top >= 0 && b.bottom <= innerHeight] }); check(r[0] === 'app' && r[1], 'back focus visible ' + r); await p.context().close() }
{ const p = await open(390, url('festival', 'pickup', 'app', '&story=5')); await p.locator('[data-story=next]').click(); await p.waitForTimeout(100); await p.locator('#app-launch-btn').click(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.goBack(); await p.waitForTimeout(400)
  const y = await p.evaluate(() => { const b = document.activeElement.getBoundingClientRect(); return [document.activeElement.tagName, b.top >= 0 && b.bottom <= innerHeight] }); check(['BUTTON', 'H2'].includes(y[0]) && y[1], 'back to a scene keeps focus in view ' + y); await p.context().close() }
{ const p = await open(1440, url('birthday', 'camera', 'app')); await p.locator('#worlds-nav [data-world=festival]').click(); await p.locator('#app-launch-btn').click(); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(300)
  check(!(await p.locator('dialog[open]').count()) && /world=birthday/.test(p.url()), 'back closes the open app'); await p.context().close() }
// 10. every control has a name and a touch-sized target on a phone
{ const p = await open(390, url('festival', 'camera', 'compare')); const bad10 = await p.$$eval('button, summary', a => a.filter(e => e.checkVisibility() && !e.closest('details:not([open]) > :not(summary)') && (!(e.innerText.trim() || e.getAttribute('aria-label')) || e.getBoundingClientRect().height < 24)).map(e => Math.round(e.getBoundingClientRect().height) + ' ' + e.outerHTML.slice(0, 80))); check(!bad10.length, 'targets ' + bad10[0]); await p.context().close() }
console.log(name, ok.length, 'ok\n' + (bad.length ? 'BAD\n' + bad.join('\n') : 'all good')); await b.close(); process.exit(bad.length ? 1 : 0)
