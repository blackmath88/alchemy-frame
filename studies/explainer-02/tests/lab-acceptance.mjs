// Build first; use an existing Playwright installation. No HTTP server required.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const engine = process.argv[2] ?? 'chromium';
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const browser = await playwright[engine].launch(engine === 'chromium' ? {
  channel: 'chromium',
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--disable-background-networking', '--disable-gpu', '--host-resolver-rules=MAP * ~NOTFOUND'],
} : {});
const base = new URL('../dist/index.html', import.meta.url).href;
const routes = {
  capacity: ['one', 'five', 'back'], printing: ['before', 'declared', 'used'],
  same: ['applied', 'again', 'damaged', 'lost'], retire: ['running', 'removed'], missing: ['twelve', 'cabin', 'lab'],
};
const route = (experiment, step, suffix = '') => base + `#view=lab&change=${experiment}&step=${step}` + suffix;
const outside = [], errors = [];
const stageInfo = page => page.locator('.lab-stage').evaluate(stage => ({
  booths: stage.querySelectorAll('.lab-booth svg:not([hidden])').length,
  resources: [...stage.querySelectorAll('[data-lab-resource]')].map(e => {
    const r = e.querySelector('svg').getBoundingClientRect();
    return [e.dataset.labResource, Math.round(r.x), Math.round(r.y)];
  }),
}));

async function openPage(width, height, options) {
  const context = await browser.newContext({ viewport: { width, height }, ...options });
  await context.route(/^(https?|wss?):/, r => { outside.push(r.request().url()); return r.abort(); });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  return page;
}

async function go(page, exp, step, suffix) {
  await page.goto(route(exp, step, suffix));
  await page.locator(`#lab-host[data-lab-step="${step}"]`).waitFor();
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
}

try {
  for (const [width, height] of [[1440, 900], [390, 844]]) {
    const page = await openPage(width, height, { reducedMotion: 'reduce', hasTouch: width < 500 });
    await go(page, 'capacity', 'one');
    const one = await stageInfo(page);
    const control = page.locator('.lab-action');
    await control.focus();
    await page.keyboard.press('Enter');
    const five = await stageInfo(page);
    assert.equal(one.booths, 1);
    assert.equal(five.booths, 5);
    assert.deepEqual(one.resources, five.resources);
    assert.equal(five.resources.length, 2);
    assert.doesNotMatch(await page.locator('.lab-plan').innerText(), /Create/);
    assert.match(await page.locator('.lab-plan').innerText(), /2 Update[\s\S]*1 file changed/);
    assert.match(await page.locator('[data-slot=catalog] .lab-fate').innerText(), /planned: update[\s\S]*catalog\.sqlite unchanged/);
    assert.match(await page.locator('.lab-files').textContent(), /Rewritten: profile\.json[\s\S]*Identical: catalog\.sqlite/);
    assert.match(await page.locator('.lab-value').innerText(), /1 →\s*5/);
    assert.match(await page.locator('.lab-source .src:visible').innerText(), /stationCount: config\.stationCount/);
    await page.keyboard.press('Space');
    assert.equal((await stageInfo(page)).booths, 1);
    assert.match(await page.locator('.lab-checks').innerText(), /Refused: B, C, D, E/);
    await page.goBack();
    assert.match(page.url(), /step=five/);
    assert.equal((await stageInfo(page)).booths, 5);
    assert.equal(await control.evaluate(e => e === document.activeElement), true);
    await page.goForward();
    assert.match(page.url(), /step=back/);
    await page.reload();
    assert.equal((await stageInfo(page)).booths, 1);

    for (const step of ['one', 'five', 'back']) {
      await go(page, 'capacity', step);
      for (const part of ['.lab-stage', '.lab-value', '.lab-action']) {
        const box = await page.locator(part).boundingBox();
        assert.ok(box.y >= 0 && box.y + box.height <= height, `${width} ${step} ${part}`);
      }
    }

    await go(page, 'printing', 'before');
    if (width < 500) await control.tap();
    else await control.click();
    assert.equal((await stageInfo(page)).resources.length, 3);
    assert.match(await page.locator('.lab-stage').innerText(), /0 digital jobs/);
    await control.click();
    assert.match(await page.locator('.lab-stage').innerText(), /1 digital job · completed · No paper came out/);
    assert.match(await page.locator('.lab-plan').innerText(), /No plan ran/);
    await go(page, 'same', 'applied');
    await control.click();
    assert.match(await page.locator('.lab-plan').innerText(), /3 No change/);
    assert.match(await page.locator('.lab-plan').innerText(), /0 files changed/);
    await control.click();
    assert.match(await page.locator('.lab-stage').innerText(), /profile\.json rewritten/);
    await control.click();
    assert.match(await page.locator('[data-slot=virtual-ipp] .lab-fate').innerText(), /no change[\s\S]*folder missing/);
    assert.match(await page.locator('.lab-result h2').innerText(), /did not notice/);
    await go(page, 'retire', 'running');
    await control.click();
    assert.equal((await stageInfo(page)).resources.length, 0);
    assert.match(await page.locator('.lab-files').textContent(), /Deleted: profile\.json[\s\S]*Identical: .*ipp-job-1\.png/);

    await go(page, 'missing', 'twelve');
    const requests = [
      ['Twelve booths', /12[\s\S]*5/, /allow more/],
      ['A professional camera cabin', /professional-cabin[\s\S]*Not registered/, /camera driver/],
      ['Prints from a retail lab', /retail-lab[\s\S]*retail-lab/, /provider for the lab/],
    ];
    for (const [name, result, missing] of requests) {
      await page.getByRole('button', { name, exact: true }).click();
      assert.match(await page.locator('.lab-request').innerText(), result);
      assert.match(await page.locator('.lab-checks').innerText(), missing);
    }

    await go(page, 'capacity', 'one');
    const roles = page.locator('[data-lab-panel=roles]');
    await roles.click();
    assert.equal(await page.locator('.lab-role').count(), 7);
    const proof = q => page.locator('.lab-role').filter({ hasText: q });
    assert.match(await proof('Who refuses a station?').innerText(), /config\.stationCount/);
    assert.match(await proof('Who writes the change?').innerText(), /writeFileSync/);
    const writer = proof('Who writes the change?').locator('.fold-btn');
    await writer.click();
    assert.match(page.url(), /open=roles&source=role-lab-write/);
    await page.reload();
    assert.equal(await writer.getAttribute('aria-expanded'), 'true');
    assert.equal(await page.locator('.lab-fold[open]').count(), 1);
    await page.locator('[data-lab-panel=plan]').click();
    assert.match(await page.locator('.lab-fold [href^="https://unpkg.com"]').first().getAttribute('href'), /alchemy@.+\/src\/Plan\.ts/);
    await page.locator('[data-lab-panel=repeat]').click();
    assert.match(await page.locator('.lab-fold[open] .lab-command').last().innerText(), /node studies\/explainer-02\/experiments\/record\.mjs/);
    await page.context().close();
  }

  const dense = '&open=roles%2Cplan%2Csimpler%2Crepeat&source=declaration%2Crole-lab-write%2Cplan-lab-declare';
  for (const [width, scale] of [[320, 1], [390, 1], [768, 1], [1024, 1], [1440, 1], [720, 2]]) {
    const page = await openPage(width, 900 / scale, { deviceScaleFactor: scale, reducedMotion: 'reduce' });
    for (const [exp, steps] of Object.entries(routes)) {
      for (const step of steps) {
        await go(page, exp, step, dense);
        const measured = await page.locator('#lab-host').evaluate(host => {
          const visible = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
          const clips = [...host.querySelectorAll('pre, .lab-value')].filter(e => visible(e) && e.scrollWidth > e.clientWidth + 1);
          const thin = [...host.querySelectorAll('button, a, summary')].filter(e => visible(e) && e.getBoundingClientRect().height + .5 < 44);
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            clips: clips.map(e => e.textContent),
            thin: thin.map(e => e.textContent.trim()),
            animations: host.getAnimations({ subtree: true }).map(animation => [animation.constructor.name, animation.effect.target.className, animation.effect.getTiming().duration]),
          };
        });
        assert.ok(measured.overflow <= 0, `Width ${width}: ${exp}/${step} overflows`);
        assert.deepEqual(measured.clips, [], `Width ${width}: ${exp}/${step} clipped`);
        assert.deepEqual(measured.animations, [], `Width ${width}: ${exp}/${step} reduced-motion animations`);
        if (width <= 390) assert.deepEqual(measured.thin, [], `Width ${width}: ${exp}/${step} touch targets`);
      }
    }
    await page.context().close();
  }

  const motion = await openPage(1440, 900);
  await go(motion, 'capacity', 'one');
  const workspace = await motion.locator('[data-lab-resource]').first().elementHandle();
  const button = motion.locator('.lab-action');
  const box = await button.boundingBox();
  await button.evaluate(e => {
    window.clickSteps = [];
    e.addEventListener('click', () => window.clickSteps.push(document.querySelector('#lab-host').dataset.labStep));
  });
  await motion.mouse.click(box.x + 30, box.y + 20);
  assert.equal(await workspace.evaluate(e => e.isConnected), true);
  assert.equal(await motion.locator('#lab-host').evaluate(e => e.getAnimations({ subtree: true }).length > 0), true);
  for (let click = 1; click < 10; click++) await motion.mouse.click(box.x + 30, box.y + 20);
  assert.deepEqual(await motion.evaluate(() => window.clickSteps), ['one', ...Array.from({ length: 9 }, (_, i) => i % 2 ? 'back' : 'five')]);
  assert.match(await motion.evaluate(() => location.hash), /step=back/);
  assert.equal((await stageInfo(motion)).booths, 1);
  // Safari does not focus a button on a mouse click. Keyboard focus is checked above in every engine.
  if (engine !== 'webkit') assert.equal(await button.evaluate(e => e === document.activeElement), true);
  await motion.emulateMedia({ reducedMotion: 'reduce' });
  await button.press('Enter');
  assert.equal((await stageInfo(motion)).booths, 5);
  assert.equal(await motion.locator('#lab-host').evaluate(e => e.getAnimations({ subtree: true }).length), 0);

  assert.deepEqual(errors, []);
  assert.deepEqual(outside, []);
  console.log('FRAME Lab: browser checks passed; no errors or external requests.');
} finally {
  await browser.close();
}
