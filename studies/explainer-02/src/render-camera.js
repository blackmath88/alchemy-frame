import { escapeHtml } from './content.js';
import { renderListing, sourceLink } from './render-code.js';

const SOURCES = {
  replay: {
    id: 'replay',
    name: 'Garden replay',
    tag: 'local-replay',
    worldHint: 'Birthday · Festival',
    inputExpr: "{ kind: 'local-replay', source: 'birthday' }",
    captureInputField: "'local-replay'",
    branchPath: 'browser/src/frame/cameraSources.ts',
    branchLines: [126, 135],
    excerpts: ['camera-replay', 'camera-canvas'],
    focus: [126, 127, 128, 134, 135],
    checks: [
      'Finds #booth-display video[data-scenic-source] in the page.',
      'Checks dataset.scenicSource matches input.source and playback is not failed.',
      'Checks !video.error, readyState >= 2 and videoWidth > 0.',
      'Creates a 2D canvas, draws the current frame and returns PNG base64.',
    ],
    okSummary: 'Draws the current replay video frame onto a canvas and returns PNG bytes.',
    failError: 'Scenic replay unavailable. Retry when the video is ready or choose Enable webcam.',
    failLine: 128,
    artLabel: 'Garden replay PNG (illustration)',
  },
  webcam: {
    id: 'webcam',
    name: 'Webcam',
    tag: 'local-webcam',
    worldHint: 'Birthday · Festival',
    inputExpr: "{ kind: 'local-webcam' }",
    captureInputField: "'webcam'",
    branchPath: 'browser/src/frame/cameraSources.ts',
    branchLines: [115, 119],
    excerpts: ['camera-adapter'],
    focus: [115, 116, 117, 118],
    checks: [
      'Calls captureWebcamPngBase64() in browser/src/frame/webcam.ts:78–97.',
      'Checks an opted-in MediaStream is active, readyState >= 2 and the video track is live.',
      'Draws the hidden stream video to a 2D canvas and slices base64 PNG.',
      'Throws if no PNG string comes back; never prompts on page load.',
    ],
    okSummary: 'Reads one PNG frame from the opted-in browser MediaStream.',
    failError: 'Webcam frame unavailable.',
    failLine: 117,
    artLabel: 'Live webcam PNG (illustration)',
  },
  generated: {
    id: 'generated',
    name: 'Generated image',
    tag: 'generated',
    worldHint: 'Enterprise',
    inputExpr: "{ kind: 'generated' }",
    captureInputField: "'generated'",
    branchPath: 'browser/src/frame/cameraSources.ts',
    branchLines: [120, 125],
    excerpts: ['camera-adapter'],
    focus: [120, 121, 122, 123, 124],
    checks: [
      'Finds .fixture-feed img already rendered in the booth.',
      'Checks frame.complete and frame.naturalWidth > 0.',
      'Checks frame.src starts with data:image/png;base64,.',
      'Slices the base64 PNG directly without opening a camera or canvas.',
    ],
    okSummary: 'Slices PNG bytes straight from the generated image already on screen.',
    failError: 'Generated camera frame unavailable. Please retry.',
    failLine: 123,
    artLabel: 'Generated studio PNG (illustration)',
  },
  cabin: {
    id: 'cabin',
    name: 'Professional cabin',
    tag: 'no branch',
    worldHint: 'Not written yet',
    inputExpr: '— no BoothInput variant —',
    captureInputField: null,
    branchPath: 'browser/src/frame/cameraSources.ts',
    branchLines: [106, 139],
    excerpts: [],
    focus: [],
    checks: [],
    okSummary: null,
    failError: null,
    failLine: null,
    artLabel: null,
  },
};

const SOURCE_ORDER = ['replay', 'webcam', 'generated', 'cabin'];

function illustratedFrameSvg(id) {
  if (id === 'replay') {
    return `<svg class="cam-result-svg" viewBox="0 0 180 96" aria-hidden="true">
      <rect x="4" y="4" width="172" height="88" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <path d="M18 74 L58 38 L92 64 L122 44 L162 74" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <circle cx="136" cy="26" r="9" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <line x1="18" y1="74" x2="162" y2="74" stroke="#164bad" stroke-width="1"/>
    </svg>`;
  }
  if (id === 'webcam') {
    return `<svg class="cam-result-svg" viewBox="0 0 180 96" aria-hidden="true">
      <rect x="4" y="4" width="172" height="88" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <circle cx="90" cy="40" r="15" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <path d="M58 82 C62 63 118 63 122 82" fill="none" stroke="#164bad" stroke-width="1.5"/>
      <circle cx="156" cy="18" r="4" fill="#164bad"/>
    </svg>`;
  }
  return `<svg class="cam-result-svg" viewBox="0 0 180 96" aria-hidden="true">
    <rect x="4" y="4" width="172" height="88" fill="none" stroke="#164bad" stroke-width="1.5"/>
    <rect x="26" y="20" width="44" height="56" fill="none" stroke="#164bad" stroke-width="1.5"/>
    <circle cx="122" cy="48" r="24" fill="none" stroke="#164bad" stroke-width="1.5"/>
    <line x1="70" y1="48" x2="98" y2="48" stroke="#164bad" stroke-width="1.5" stroke-dasharray="3 3"/>
  </svg>`;
}

function renderResultPanel(src, outcome) {
  if (src.id === 'cabin') {
    return `
      <div class="cam-result is-empty">
        <span class="cam-panel-eyebrow">Output · empty socket</span>
        <div class="cam-empty-socket">
          <strong>No result</strong>
          <p><code>captureInputLayer</code> has no branch for a professional cabin. Nothing supplies <code>CaptureInput</code>.</p>
        </div>
      </div>`;
  }
  if (outcome === 'fail') {
    return `
      <div class="cam-result is-fail">
        <span class="cam-panel-eyebrow">Output · same failure path</span>
        <div class="cam-fail-box">
          <strong>CameraUnavailable → FailedCaptureDraft</strong>
          <p class="cam-fail-reason">“${escapeHtml(src.failError)}”</p>
          <p class="cam-fail-trace">
            Caught at ${sourceLink('browser/src/frame/cameraSources.ts', 137, 137, 'cameraSources.ts:137')} as <code>CameraUnavailable</code>, then turned into <code>Message.FailedCaptureDraft</code> at ${sourceLink('browser/src/frame/command.ts', 245, 245, 'command.ts:245')}.
          </p>
        </div>
      </div>`;
  }
  return `
    <div class="cam-result is-ok">
      <span class="cam-panel-eyebrow">Output · CompletedCaptureDraft</span>
      ${illustratedFrameSvg(src.id)}
      <p class="cam-result-note">${escapeHtml(src.okSummary)}</p>
      <p class="cam-result-meta">
        <span><code>captureInput: ${escapeHtml(src.captureInputField)}</code></span>
        ${sourceLink('browser/src/frame/command.ts', 239, 239, 'command.ts:239')}
      </p>
    </div>`;
}

function renderBranchSection(src) {
  if (src.id === 'cabin') {
    return `
      <section class="cam-branch is-missing" aria-label="Missing camera branch">
        <header class="cam-branch-head">
          <h3>No branch in <code>captureInputLayer</code></h3>
          <span>${sourceLink('browser/src/frame/cameraSources.ts', 106, 139, 'browser/src/frame/cameraSources.ts:106–139')}</span>
        </header>
        <p class="cam-branch-lead">
          <code>BoothInput</code> only defines three kinds: <code>local-replay</code>, <code>local-webcam</code> and <code>generated</code>. The socket stays empty until someone writes a fourth adapter.
        </p>
        <div class="cam-todo">
          <h4>What somebody would have to write</h4>
          <ul>
            <li>Add a fourth variant to <code>BoothInput</code> in <code>cameraSources.ts</code> and handle it in <code>captureInputLayer</code>.</li>
            <li>Connect a device driver and shutter protocol that return original PNG bytes as <code>framePng</code>.</li>
            <li>Map disconnects, timeouts and busy hardware to <code>CameraUnavailable</code> so line 245 handles them.</li>
            <li>Update line 239 in <code>command.ts</code> if the draft must record the new source name, and test on the real booth at the venue.</li>
          </ul>
        </div>
      </section>`;
  }

  return `
    <section class="cam-branch" aria-label="Real branch in captureInputLayer">
      <header class="cam-branch-head">
        <h3>Real branch answering <code>CaptureInput</code></h3>
        <span>${sourceLink(src.branchPath, src.branchLines[0], src.branchLines[1])}</span>
      </header>
      <div class="cam-branch-grid">
        <div class="cam-branch-code">
          ${renderListing(src.excerpts, { lines: src.branchLines, focus: src.focus, open: true })}
        </div>
        <div class="cam-branch-checks">
          <h4>What this branch checks</h4>
          <ul>
            ${src.checks.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}
          </ul>
          <p class="cam-branch-catch">
            Any thrown error is wrapped into <code>CameraUnavailable</code> at ${sourceLink('browser/src/frame/cameraSources.ts', 137, 137, 'line 137')}.
          </p>
        </div>
      </div>
    </section>`;
}

export function renderCameraSwap(container, state, callbacks) {
  const input = SOURCES[state.input] ? state.input : 'replay';
  const src = SOURCES[input];
  const outcome = input === 'cabin' ? 'ok' : state.outcome === 'fail' ? 'fail' : 'ok';

  const sourceButtons = SOURCE_ORDER.map((id) => {
    const item = SOURCES[id];
    const active = id === input;
    return `
      <button
        type="button"
        class="cam-source-btn${active ? ' is-active' : ''}${id === 'cabin' ? ' is-empty-source' : ''}"
        data-action="select-camera-input"
        data-input="${id}"
        aria-pressed="${active ? 'true' : 'false'}"
      >
        <strong>${escapeHtml(item.name)}</strong>
        <span>${escapeHtml(item.worldHint)}</span>
      </button>`;
  }).join('');

  const outcomeControls = `
    <div class="cam-outcome-group" role="group" aria-label="Source outcome">
      <button
        type="button"
        class="cam-outcome-btn${outcome === 'ok' && input !== 'cabin' ? ' is-active' : ''}"
        data-action="select-camera-outcome"
        data-outcome="ok"
        aria-pressed="${outcome === 'ok' && input !== 'cabin' ? 'true' : 'false'}"
        ${input === 'cabin' ? 'disabled' : ''}
      >Source returns PNG</button>
      <button
        type="button"
        class="cam-outcome-btn${outcome === 'fail' ? ' is-active' : ''}"
        data-action="select-camera-outcome"
        data-outcome="fail"
        aria-pressed="${outcome === 'fail' ? 'true' : 'false'}"
        ${input === 'cabin' ? 'disabled' : ''}
      >Let source fail</button>
    </div>`;

  container.innerHTML = `
    <div class="cam-shell">
      <header class="cam-topbar">
        <button type="button" class="back-btn cam-back-btn" data-action="back-to-camera-compare">← Camera comparison</button>
        <small>Illustration of pinned source · never asks for a camera</small>
      </header>

      <header class="cam-head">
        <h1 id="camera-swap-title" tabindex="-1">Can I change the camera without rewriting the shutter?</h1>
        <p class="cam-sub">
          Plug four sources into the same two lines of <code>CaptureDraftPhoto</code>. This view illustrates the pinned code and never accesses any device.
        </p>
      </header>

      <section class="cam-workbench" aria-label="Camera swap workbench">
        <div class="cam-controls">
          <span class="cam-panel-eyebrow">1 · Plug in a source</span>
          <div class="cam-source-list" role="group" aria-label="Camera source">
            ${sourceButtons}
          </div>
          <span class="cam-panel-eyebrow cam-outcome-eyebrow">2 · Test success or failure</span>
          ${outcomeControls}
        </div>

        <div class="cam-shutter-fixed" id="cam-shutter-fixed" aria-label="Fixed shutter lines">
          <span class="cam-panel-eyebrow">Fixed shutter core · never rewritten</span>
          <div class="cam-socket-line">
            <span>Input:</span>
            <code>${escapeHtml(src.inputExpr)}</code>
          </div>
          <figure class="cam-fixed-code">
            <pre><code><span class="cam-fixed-line"><span class="ln">230</span><span class="src">const camera = yield* CaptureInput</span></span><span class="cam-fixed-line"><span class="ln">231</span><span class="src">const png = yield* camera.framePng</span></span></code></pre>
            <figcaption>
              ${sourceLink('browser/src/frame/command.ts', 230, 231, 'browser/src/frame/command.ts:230–231')}
              <span class="cam-provide-tag">${input === 'cabin' ? '○ Unprovided' : '← Effect.provide(captureInputLayer(input))'}</span>
            </figcaption>
          </figure>
        </div>

        ${renderResultPanel(src, outcome)}
      </section>

      ${renderBranchSection(src)}

      <section class="cam-honest" aria-label="Two honest qualifications">
        <div class="cam-honest-col">
          <h3>The command is not blind</h3>
          <p>
            Lines 230–231 ask <code>CaptureInput</code> for PNG bytes without naming a device, but <code>CaptureDraftPhoto</code> is not blind to the source. Line 239 looks at the chosen <code>input</code> again to record where the picture came from:
          </p>
          ${renderListing(['camera-draft'], { lines: [237, 241], focus: [239], open: true })}
        </div>

        <div class="cam-honest-col">
          <h3>An ordinary function parameter could also swap the camera</h3>
          <p>
            You do not need Effect just to pass in a different picture source. Plain TypeScript can swap the camera with a callback argument:
          </p>
          <figure class="listing is-open cam-illustration-listing">
            <pre><code><span class="code-line" style="--indent:0ch;--folded-indent:0ch"><span class="ln">1</span><span class="src">// Illustration — not in this repository</span></span><span class="code-line" style="--indent:0ch;--folded-indent:0ch"><span class="ln">2</span><span class="src">async function captureDraft(getFramePng: () =&gt; Promise&lt;string&gt;) {</span></span><span class="code-line" style="--indent:2ch;--folded-indent:2ch"><span class="ln">3</span><span class="src">const png = await getFramePng()</span></span><span class="code-line" style="--indent:2ch;--folded-indent:2ch"><span class="ln">4</span><span class="src">return buildDraft(png)</span></span><span class="code-line" style="--indent:0ch;--folded-indent:0ch"><span class="ln">5</span><span class="src">}</span></span></code></pre>
            <figcaption><span>Illustration (plain TypeScript alternative)</span></figcaption>
          </figure>
          <p class="cam-effect-adds">
            <strong>What Effect 4.2.0 adds here:</strong> the need for <code>CaptureInput</code> is part of the Effect’s requirement type (<code>R</code>); TypeScript rejects <code>CaptureDraftPhoto</code> until <code>Effect.provide(captureInputLayer(input))</code> (line 244) supplies it; and failure (<code>CameraUnavailable</code>) is a typed error value in <code>E</code> that <code>Effect.catch</code> (line 245) must handle alongside the digest error before the command compiles.
          </p>
        </div>
      </section>
    </div>
  `;

  container.querySelector('[data-action="back-to-camera-compare"]').addEventListener('click', () => {
    callbacks.onBackToCompare();
  });

  container.querySelectorAll('[data-action="select-camera-input"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onInputChange(btn.dataset.input);
    });
  });

  container.querySelectorAll('[data-action="select-camera-outcome"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      callbacks.onOutcomeChange(btn.dataset.outcome);
    });
  });
}
