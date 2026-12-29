import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let playwright;
try {
  playwright = require('playwright');
} catch {
  playwright = require('/home/user/node_modules/playwright');
}
const { chromium } = playwright;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const studyDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(studyDir, '../..');
const distIndex = path.join(studyDir, 'dist', 'index.html');
const fileUrl = 'file://' + distIndex;

const WORLDS = ['birthday', 'festival', 'enterprise'];
const CAPABILITIES = [
  'camera',
  'identity',
  'storage',
  'processing',
  'printing',
  'pickup',
  'display',
  'moderation',
  'coordination',
];

async function runTests() {
  // 1. Drift check: mutating 1 character in a copied source file must fail build-excerpts.mjs and name the excerpt
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'frame-drift-'));
  try {
    const quotedFiles = [
      'browser/src/frame/command.ts',
      'browser/src/frame/cameraSources.ts',
      'browser/src/frame/webcam.ts',
      'browser/src/frame/worlds.ts',
      'browser/src/study05/engine.ts',
      'browser/src/study05/bindings.ts',
      'companion/workspace.mjs',
    ];
    for (const rel of quotedFiles) {
      const dst = path.join(tmpDir, rel);
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(path.join(repoRoot, rel), dst);
    }
    const cmdPath = path.join(tmpDir, 'browser/src/frame/command.ts');
    const lines = fs.readFileSync(cmdPath, 'utf8').split(/\r?\n/);
    lines[229] = lines[229].replace('CaptureInput', 'CaptureInpuX');
    fs.writeFileSync(cmdPath, lines.join('\n'), 'utf8');

    let failed = false;
    let errMsg = '';
    try {
      execFileSync(process.execPath, [
        path.join(studyDir, 'build-excerpts.mjs'),
        '--repo',
        tmpDir,
        '--out',
        path.join(tmpDir, 'out.js'),
      ], { stdio: 'pipe' });
    } catch (e) {
      failed = true;
      errMsg = String(e.stderr || e.message);
    }
    assert.equal(failed, true, 'build-excerpts.mjs must fail when a quoted source line changes');
    assert.match(errMsg, /camera-consume/, 'Failure must name the affected excerpt');
    console.log('✓ Drift verification passed (named excerpt "camera-consume")');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const browser = await chromium.launch({ headless: true });
  try {
    // 2. Zero console errors & zero network requests from dist/
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const consoleErrors = [];
    const networkRequests = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    page.on('request', (req) => {
      const url = req.url();
      if (/^https?:/i.test(url)) networkRequests.push(url);
    });

    await page.goto(fileUrl, { waitUntil: 'load' });
    await page.waitForSelector('.entrance-world');
    const entranceWorlds = await page.locator('.entrance-world').count();
    assert.equal(entranceWorlds, 3, 'Entrance must show 3 worlds');

    // 3. Camera -> App code -> Compare all three in <= 3 clicks
    await page.click('[data-action="start-birthday"]'); // Click 1: enters workspace (camera, app)
    await page.waitForSelector('#workspace-view:not([hidden])');
    // Check map at rest: only the 4 main-path edges visible
    const restEdgeCount = await page.locator('.map-edges path').count();
    assert.equal(restEdgeCount, 4, `Map at rest should show 4 main-path edges, got ${restEdgeCount}`);

    // Click 2: Compare all three
    await page.click('.depth-tab[data-depth="compare"]');
    await page.waitForSelector('.compare-window');
    const sharedCount = await page.locator('.compare-shared').count();
    assert.equal(sharedCount, 1, 'Shared source must appear exactly once above the 3 columns');
    const colCount = await page.locator('.compare-cols-head .cmp-col-head').count();
    assert.equal(colCount, 3, 'Comparison must have 3 aligned columns');
    const compareText = await page.locator('.compare-window').textContent();
    assert.match(compareText, /CaptureInput/, 'Must show real CaptureInput code');
    assert.match(compareText, /Missing implementation: no professional cabin adapter exists/, 'Must show missing cabin adapter as honest empty state');
    assert.match(compareText, /Consequence:/, 'Must show plain-word consequences');
    assert.match(compareText, /dbe9fc0/, 'Must show pinned commit');
    console.log('✓ Camera → App code → Compare all three passed (2 clicks from entrance)');

    // 4. Direct link to Camera comparison
    await page.goto(fileUrl + '#view=workspace&world=festival&cap=camera&depth=compare', { waitUntil: 'load' });
    await page.waitForSelector('.compare-window');
    assert.equal(await page.locator('.world-btn[data-world="festival"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.depth-tab[data-depth="compare"]').getAttribute('aria-pressed'), 'true');
    console.log('✓ Direct link to Camera comparison passed');

    // 5. Switching world while comparing preserves capability & depth; Back & reload restore state
    await page.click('.world-btn[data-world="enterprise"]');
    assert.equal(await page.locator('.world-btn[data-world="enterprise"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.depth-tab[data-depth="compare"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.map-node[data-cap="camera"]').getAttribute('aria-pressed'), 'true');

    await page.reload({ waitUntil: 'load' });
    assert.equal(await page.locator('.world-btn[data-world="enterprise"]').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.depth-tab[data-depth="compare"]').getAttribute('aria-pressed'), 'true');

    await page.goBack();
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.world-btn[data-world="festival"]').getAttribute('aria-pressed'), 'true');
    console.log('✓ World switching, reload and Back restoration passed');

    // 6. Map selection reveals direct links; Show full system reveals all; Return collapses back (mouse + keyboard)
    await page.goto(fileUrl + '#view=workspace&world=festival&cap=camera&depth=app', { waitUntil: 'load' });
    assert.equal(await page.locator('.map-edges path').count(), 4, 'Rest mode shows 4 main edges');
    await page.click('.map-node[data-cap="camera"]');
    const afterSelectEdges = await page.locator('.map-edges path').count();
    assert.ok(afterSelectEdges > 4, `Selecting camera should reveal direct link(s), got ${afterSelectEdges}`);
    await page.click('[data-action="toggle-map-mode"]');
    const fullEdges = await page.locator('.map-edges path').count();
    assert.ok(fullEdges >= 8, `Full system should show >= 8 edges, got ${fullEdges}`);
    await page.keyboard.press('Enter'); // Focus stays on toggle button -> returns to main path
    const returnedEdges = await page.locator('.map-edges path').count();
    assert.equal(returnedEdges, afterSelectEdges, 'Keyboard Enter on toggle returns to focused path');
    console.log('✓ Map progressive disclosure (rest → direct → full → return) passed');

    // 7. All 27 world x capability combinations + fixed map node positions
    const baselinePos = {};
    for (const world of WORLDS) {
      await page.click(`.world-btn[data-world="${world}"]`);
      for (const cap of CAPABILITIES) {
        const node = page.locator(`.map-node[data-cap="${cap}"]`);
        const stylePos = await node.evaluate((el) => ({ left: el.style.left, top: el.style.top }));
        if (!baselinePos[cap]) {
          baselinePos[cap] = stylePos;
        } else {
          assert.deepEqual(stylePos, baselinePos[cap], `Node ${cap} moved in world ${world}`);
        }
        await node.click();
        assert.equal(await node.getAttribute('aria-pressed'), 'true');
      }
    }
    console.log('✓ All 27 world × capability combinations & fixed map positions passed');

    // 8. Embedded apps: take & save synthetic photo in each world, albums stay separate, focus restored on close
    for (const world of WORLDS) {
      await page.click(`.world-btn[data-world="${world}"]`);
      await page.click('#app-launch-btn');
      await page.waitForSelector('#app-dialog[open]');
      const frame = page.frameLocator(`#modal-app-${world}`);
      if (world === 'festival') {
        // Click booth E on the map first
        await frame.locator('button:has-text("E")').first().click();
      }
      await frame.locator('button[aria-label="Auslösen"]').click();
      await frame.locator('button:has-text("Speichern")').click();
      await page.waitForTimeout(150);
      const albumText = await frame.locator('button:has-text("Album")').first().textContent();
      assert.match(albumText, /01/, `${world} album should have 01 photo after saving, got "${albumText}"`);

      await page.click('#dialog-close');
      const focusedId = await page.evaluate(() => document.activeElement?.id);
      assert.equal(focusedId, 'app-launch-btn', `Closing ${world} app dialog must restore focus to launcher`);
    }
    console.log('✓ Embedded apps capture, save, separate per-world albums & focus restoration passed');

    // 9. Zero horizontal overflow across 320, 390, 768, 1024, 1440 px
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      for (const hash of [
        '#view=entrance',
        '#view=workspace&world=festival&cap=camera&depth=app',
        '#view=workspace&world=birthday&cap=camera&depth=compare',
      ]) {
        await page.goto(fileUrl + hash, { waitUntil: 'load' });
        await page.waitForTimeout(100);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        assert.ok(overflow <= 1, `Horizontal overflow of ${overflow}px at width ${width} for ${hash}`);
      }
    }
    console.log('✓ Zero horizontal page overflow at 320, 390, 768, 1024 and 1440 px passed');

    // 10. Reduced motion check: no content hidden or broken
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(fileUrl + '#view=workspace&world=birthday&cap=camera&depth=compare', { waitUntil: 'load' });
    assert.equal(await page.locator('.compare-window').isVisible(), true);
    console.log('✓ Reduced motion check passed');

    assert.equal(consoleErrors.length, 0, `Expected 0 console errors, got: ${consoleErrors.join('; ')}`);
    assert.equal(networkRequests.length, 0, `Expected 0 external network requests, got: ${networkRequests.join('; ')}`);
    console.log('✓ Zero console errors & zero network requests passed');
  } finally {
    await browser.close();
  }
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
