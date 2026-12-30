// Use an installed Playwright and Chromium. Run against dist via file://, with every network request blocked.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const engine = process.argv[2] ?? 'chromium';
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT ?? 'playwright');
const browser = await playwright[engine].launch(engine === 'chromium' ? {
  channel: 'chromium',
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--disable-background-networking', '--disable-gpu', '--host-resolver-rules=MAP * ~NOTFOUND'],
} : {});
const base = new URL('../dist/index.html', import.meta.url).href;
const shotDir = new URL('../screenshots/', import.meta.url);
const failures = {
  replay: 'Scenic replay unavailable. Retry when the video is ready or choose Enable webcam.',
  webcam: 'Camera frame unavailable. Retry or select a fixture camera.',
  generated: 'Generated camera frame unavailable. Please retry.',
};
const cameras = [...Object.keys(failures), 'cabin'];
const problems = [];
const shot = async (page, name) => {
  if (!process.env.CAMERA_SCREENSHOTS) return;
  await mkdir(shotDir, { recursive: true });
  await page.screenshot({ path: fileURLToPath(new URL(name + '.png', shotDir)) });
};
const cameraUrl = (id, failed = false) => base + `#view=camera&input=${id}${failed ? '&outcome=fail' : ''}`;
const input = (page, id) => page.locator(`.cam-source-btn[data-input="${id}"]`);
const fail = page => page.getByRole('button', { name: 'Let it fail', exact: true });
const pageFocus = locator => locator.evaluate(el => document.activeElement === el);
const layout = page => page.locator('.cam-fixed-line').evaluateAll(lines => lines.map(e => {
  const range = document.createRange();
  range.selectNodeContents(e);
  return Array.from(range.getClientRects(), ({ x, y, width, height }) => [x, y + scrollY, width, height]);
}));

async function setup(width, height, options = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width < 550, reducedMotion: 'reduce', ...options,
  });
  await context.route(/^(https?|wss?):/, route => {
    problems.push('Network: ' + route.request().url());
    return route.abort();
  });
  await context.addInitScript(() => {
    window.cameraRequests = 0;
    const trap = () => {
      window.cameraRequests++;
      throw new Error('Unexpected camera request');
    };
    const media = navigator.mediaDevices ?? {};
    Object.defineProperty(media, 'getUserMedia', { value: trap, configurable: true });
    if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: media });
    for (const key of ['getUserMedia', 'webkitGetUserMedia', 'mozGetUserMedia']) {
      Object.defineProperty(navigator, key, { value: trap, configurable: true });
    }
  });
  const page = await context.newPage();
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
  return page;
}

async function go(page, id, failed = false) {
  await page.goto(cameraUrl(id, failed));
  await input(page, id).waitFor();
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0); });
}

async function noOverflow(page, label) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), label);
}

try {
  for (const [width, height] of [[1440, 900], [768, 900], [390, 844], [320, 844], [550, 844], [1024, 900], [720, 450]]) {
    // At 720 CSS pixels with 2x DPR we test layout and raster scaling equivalent to a 1440px window at 200%.
    const page = await setup(width, height, width === 720 ? { deviceScaleFactor: 2 } : {});
    await go(page, 'replay');
    const stable = await layout(page);
    if ([1440, 768, 390].includes(width)) assert.deepEqual(stable.map(line => line.length), [1, 1], `Shutter wraps at ${width}`);
    for (const id of cameras) {
      for (const failed of id === 'cabin' ? [false] : [false, true]) {
        await go(page, id, failed);
        assert.deepEqual(await layout(page), stable, `Shutter moved: ${width} ${id} ${failed}`);
        assert.deepEqual(await page.locator('.cam-fixed-line').allTextContents(), [
          'const camera = yield* CaptureInput', 'const png = yield* camera.framePng',
        ]);
        assert.equal(await input(page, id).getAttribute('aria-pressed'), 'true');
        assert.equal(await fail(page).isDisabled(), id === 'cabin');
        assert.equal(await page.locator('[data-camera-socket]').textContent(), id === 'cabin' ? 'Socket empty' : 'Socket connected');
        if (failed) {
          assert.equal(await page.locator('.cam-error q').textContent(), failures[id]);
          assert.deepEqual(await page.locator('.cam-error-path code').allTextContents(), ['CameraUnavailable', 'FailedCaptureDraft']);
        }
        await noOverflow(page, `Overflow: ${width} ${id} ${failed}`);
        if ([1440, 390].includes(width)) {
          for (const selector of ['.cam-choices', '.cam-outcome-btn', '.cam-shutter', '.cam-jack', '.cam-output', '.cam-output span', ...(failed ? ['.cam-error', '.cam-error-path'] : [])]) {
            const box = await page.locator(selector).boundingBox();
            assert.ok(box.y >= 0 && box.y + box.height <= height, `${width} ${id} ${selector} is not above the fold`);
          }
          await shot(page, `${width === 390 ? 'phone' : 'desktop'}-${id}${failed ? '-failure' : ''}`);
        }
      }
    }
    await go(page, 'webcam');
    await page.getByText('Look closer', { exact: true }).click();
    assert.equal(await page.getByText('The code that answers', { exact: true }).evaluate(el => getComputedStyle(el, '::after').content), '"+"');
    for (const question of ['The code that answers', 'Is the shutter really blind?', 'Would a plain parameter do?', 'What would a professional camera take?']) {
      await page.getByText(question, { exact: true }).click();
    }
    assert.match(await page.locator('.cam-evidence').innerText(), /captureInput: input\.kind === 'local-webcam' \? 'webcam' : input\.kind,/);
    assert.match(await page.locator('.cam-evidence').innerText(), /Effect\.catch\(error => Effect\.succeed\(Message\.FailedCaptureDraft/);
    assert.match(await page.locator('.cam-evidence').innerText(), /Plain TypeScript/);
    assert.match(await page.locator('[data-camera-branch]').innerText(), /Camera frame unavailable\. Retry or select a fixture camera\./);
    await noOverflow(page, `Open folds at ${width}`);
    if (width === 1440) {
      await page.getByText('The code that answers', { exact: true }).click();
      await page.getByText('Is the shutter really blind?', { exact: true }).click();
      await page.getByText('What would a professional camera take?', { exact: true }).click();
      await page.locator('.cam-look > summary').evaluate(el => el.scrollIntoView({ block: 'start' }));
      await shot(page, 'desktop-look-closer');
    }
    if (width <= 550) {
      for (const box of await page.locator('#camera-host :is(button, summary, a):visible').evaluateAll(elements => elements.map(e => [e.textContent.trim(), e.getBoundingClientRect().height]))) {
        assert.ok(box[1] >= 44, `Touch height ${width} ${box.join(' ')}`);
      }
    }
    assert.equal(await page.evaluate(() => cameraRequests), 0);
    await page.context().close();
  }

  const page = await setup(1440, 900, { reducedMotion: 'no-preference' });
  await go(page, 'replay');
  await input(page, 'webcam').focus();
  await page.keyboard.press('Enter');
  assert.equal(await pageFocus(input(page, 'webcam')), true);
  assert.equal(page.url(), cameraUrl('webcam'));
  const animationTimes = await page.locator('.cam-machine').evaluate(e =>
    e.getAnimations({ subtree: true }).map(animation => animation.effect.getComputedTiming().endTime));
  assert.equal(animationTimes.length, 3);
  assert.ok(Math.max(...animationTimes) < 700);
  await page.waitForFunction(() => !document.querySelector('.cam-ghost') && !document.querySelector('.cam-machine').getAnimations({ subtree: true }).length);
  await fail(page).click();
  assert.equal(await pageFocus(fail(page)), true);
  assert.equal(page.url(), cameraUrl('webcam', true));
  await page.goBack();
  assert.equal(page.url(), cameraUrl('webcam'));
  assert.equal(await pageFocus(fail(page)), true);
  await page.goBack();
  assert.equal(page.url(), cameraUrl('replay'));
  assert.equal(await pageFocus(input(page, 'replay')), true);
  await page.goForward();
  await page.goForward();
  await page.reload();
  assert.equal(await fail(page).getAttribute('aria-pressed'), 'true');
  await page.locator('.cam-choices').evaluate(grid => {
    const buttons = [...grid.querySelectorAll('button')];
    for (const i of [0, 1, 2, 1, 3, 0, 2, 3, 1, 2]) buttons[i].click();
  });
  await page.waitForFunction(() => !document.querySelector('.cam-ghost') && !document.querySelector('.cam-machine').getAnimations({ subtree: true }).length);
  assert.equal(page.url(), cameraUrl('generated'));
  assert.equal(await page.locator('.cam-incoming').count(), 1);
  assert.equal(await page.locator('.cam-output').innerText(), 'Draft picture');
  assert.equal(await pageFocus(input(page, 'generated')), true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await input(page, 'replay').click();
  assert.equal(await page.locator('.cam-machine').evaluate(e => e.getAnimations({ subtree: true }).length), 0);
  await page.getByRole('button', { name: 'Camera comparison' }).click();
  assert.match(page.url(), /depth=compare/);
  await page.getByRole('link', { name: 'Swap the camera →' }).click();
  assert.equal(page.url(), cameraUrl('replay'));
  assert.equal(await pageFocus(page.locator('#camera-title')), true);
  await page.goto(base + '#view=lab&change=capacity&step=five');
  await page.locator('#lab-host[data-lab-step="five"]').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await shot(page, 'desktop-lab-reference');
  assert.equal(await page.evaluate(() => cameraRequests), 0);
  await page.context().close();

  const touch = await setup(390, 844);
  await go(touch, 'replay');
  await input(touch, 'webcam').tap();
  await fail(touch).tap();
  assert.equal(touch.url(), cameraUrl('webcam', true));
  await touch.context().close();
  const sweep = await setup(320, 844);
  await go(sweep, 'replay', true);
  for (const width of new Set([...Array.from({ length: 71 }, (_, i) => 320 + i * 16), 345, 346, 550, 551, 760, 761, 960, 961, 1100, 1101])) {
    await sweep.setViewportSize({ width, height: 900 });
    await noOverflow(sweep, `Width sweep: ${width}`);
  }
  await sweep.context().close();
  assert.deepEqual(problems, []);
  {
  // The cabin's plug stays round and clear of the socket at every width between phone and desktop.
  const context = await browser.newContext({ viewport: { width: 768, height: 900 }, reducedMotion: 'reduce' }), page = await context.newPage();
  await page.goto(base + '#view=camera&input=cabin');
  for (const width of [761, 768, 820, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const plug = await page.locator('.cam-lead circle').boundingBox(), jack = await page.locator('.cam-jack').boundingBox();
    assert.ok(plug.x + plug.width < jack.x && Math.abs(plug.width - plug.height) < 1.5, `Cabin plug at ${width}: ${JSON.stringify([plug, jack.x])}`);
  }
  await page.goto(base + '#view=camera&input=webcam'); await page.locator('.cam-outcome-btn').click();
  assert.match(await page.locator('.cam-live[role=status]').textContent(), /CameraUnavailable, then a failed draft/);
  assert.match(await page.locator('.cam-error-path').textContent(), /CameraUnavailable.*then.*FailedCaptureDraft/);
  await context.close();
}
console.log('Camera acceptance passed: offline routes, fixed geometry, first screens, folds, touch, focus, history, motion and no camera calls.');
} finally {
  await browser.close();
}
