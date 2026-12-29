# Verification · 29 December 2026

[Stable study alias](https://study.frame-04-alchemy-frame.pages.dev/) · [Immutable Pages preview](https://9c22eb05.frame-04-alchemy-frame.pages.dev/) · [Study guide](README.md)

**Scope.** Built in a dedicated worktree from b3479b1. The HTML deployment is bd4312b. The later handoff commit adds documentation and test evidence. No reference application, infrastructure declaration, dependency pin, archived receipt or existing deployment was changed.

## Run locally

From repository root use `python3 -m http.server 4176 --bind 127.0.0.1 --directory studies/frame-04` and open [the hub](http://127.0.0.1:4176/review/). Plain Python does not process the Pages root redirect. No app install needed. Use a disposable browser profile.

The [journey script](check.cjs) uses Playwright 1.66.1 and axe-core 4.14.1 from a separate tooling directory. With matching browser binaries available, run from repository root in another shell.

```sh
tools=$(mktemp -d)
npm install --prefix "$tools" --no-audit --no-fund playwright@1.66.1 axe-core@4.14.1
export NODE_PATH="$tools/node_modules"
node docs/studies/frame-04/check.cjs chromium
node docs/studies/frame-04/check.cjs firefox
node docs/studies/frame-04/check.cjs webkit
```

Set CHROME to the Chromium executable when using a system browser. Set FRAME_URL to a test origin without a trailing slash for a remote run. Chromium test contexts permit injected axe scripts. Firefox and separate deployed Chromium checks used the actual CSP.

## Observations

- The standalone root passed `npm run typecheck`, `npm test` (20 browser and 14 companion), and `npm run build` (537 modules). [Standalone recovery](../frame-03/standalone.md) records the separate fresh native experiments. [Lab recovery](../frame-03/lab.md) records the pinned integration and its limitations.
- Chromium 155.0.8059.84, Firefox 162.0.1 and Playwright WebKit 27.2 each passed all three local journeys. Cancel by keyboard, retake by touch, save, mark, copy, reopen the original and refresh. Connect and print, inspect the count, visit the five-camera wall, reject A as a stage candidate, process E, publish to another tab, withdraw and collect E. Check the campaign counts and enter an empty second scope. Switch all three hub frames to the explanation and reset. No unexpected origins, HTTP failures, page exceptions or console errors in passing runs.
- Chromium checked document width for five views in every direction at 320, 390, 619, 620, 621, 768, 850, 851, 1024, 1440 and 1920 CSS pixels. A separate bounding-box check caught an off-left campaign label despite the document width passing. Its final 320 and 390 captures fit. Home screens and review hub also fit a 1280 px viewport with CSS zoom 2. This is an approximation of browser zoom. Touch was emulated.
- Axe found a zoom label mismatch, missing heading and station selector outside a landmark in earlier passes. Final scans of the three entries, camera, detail, explanation, moderation and top-level hub reported no violations. This is a sample, not WCAG certification. No physical device, assistive technology user, printer, camera or venue hardware was tested.
- Keyboard shutter cancellation, saved-photo identity after reload, motion suppression, stage removal and crop continuity were rechecked independently. A separate timing probe sampled 180 ms, 260 ms and instant disclosure, then interrupted the slow countdown at 2. No capture completed after cancellation. Motion stills illustrate geometry only.
- Playwright WebKit originally failed with `libicudata.so.74: cannot open shared object file`. An isolated copy with available ICU and XML runtime libraries worked. WebKit then exposed `ResizeObserver loop completed with undelivered notifications` in the hub. Moving layout writes into an animation frame fixed the rerun. This engine is not iOS Safari.
- Firefox completed the full journey script against the first Pages deployment. The final revision added focused-control scrolling, phone spacing, route placement and singular print copy. Final deployed Chromium used a 320×700 touch context and a second tab for each direction. A fresh E submission moved the first moderation control down. Focus remained on toggle1 with its top at 656 px. Enter approved that same photo. The other tab displayed it, then cleared on withdrawal. Capture, save, explanation refresh and connection also passed. Fullscreen entry and exit passed separately at 1280 and 320 px after waiting for fullscreen state. An earlier probe read the state prematurely and timed out looking for Reset. The final local WebKit journey and deployed Chromium tests passed.
- Review verdicts and changes appear in the [study guide](README.md). The initial three reviews requested corrections. The visual and educational recheck passed with minor findings. The second interaction review identified the offscreen decision, then the author reran the two-tab check after fixing it. Owner visual acceptance and a fresh independent review of the final commit are outstanding.

## Deployment boundary

Wrangler 4.177.0 listed no matching Pages project. Automatic Workers delegation initially failed with `Missing entry-point to Worker script or to assets directory`. Direct Pages project creation succeeded with reserved-main as the unused production branch. Deployed only an archive of studies/frame-04 excluding TypeScript declarations, with --branch=study on the dedicated project. The final upload comprised 20 files plus headers and redirects. No companion, bearer, runtime state or private data. The root redirected to /review/ and returned HTTP 200 with noindex, nofollow, noarchive, same-origin framing and camera and microphone disabled. This is a publicly reachable preview, not access-controlled hosting.
