import { getExcerpt, escapeHtml } from './content.js';
import { renderListing } from './render-code.js';

const cameraChoices = {
  replay: {
    name: 'Garden replay', worlds: 'Birthday and Festival', excerpts: ['camera-replay', 'camera-canvas'], lines: [126, 135],
    checks: ['Finds the matching garden video and checks it is ready, with no playback error.', 'Draws the current frame to a canvas and reads it as PNG.'],
    error: 'Scenic replay unavailable. Retry when the video is ready or choose Enable webcam.',
  },
  webcam: {
    name: 'Webcam', worlds: 'Birthday and Festival', excerpts: ['camera-adapter'], lines: [115, 119],
    checks: ['Checks that the stream you enabled is ready and its video track is live.', 'Draws a frame from the hidden video to a canvas and reads it as PNG.'],
    error: 'Camera frame unavailable. Retry or select a fixture camera.',
  },
  generated: {
    name: 'Test image', worlds: 'Enterprise', excerpts: ['camera-adapter'], lines: [120, 125],
    checks: ['Checks that the image in the booth is loaded, has a width and contains PNG data.', 'Reads the PNG straight from that image. No camera or canvas needed.'],
    error: 'Generated camera frame unavailable. Please retry.',
  },
  cabin: {
    name: 'Pro cabin', worlds: 'None', checks: ['There is no cabin input to check or a driver to ask.'],
  },
};

// Oblique front faces, depth (+d, -d/2), upper-left light and 1.5 / 1.15 / .95 scene strokes.
const cameraGarden = `
  <path class="cam-light" d="M0 0H44V31H0Z"/>
  <path class="cam-mid cam-detail" d="M0 23Q12 11 25 22Q34 16 44 20V31H0Z"/>
  <path class="cam-white cam-fine" d="M4 31Q25 23 38 22Q30 26 23 31Z"/>
  <circle class="cam-white cam-fine" cx="32" cy="8" r="3.5"/>
  <path class="cam-shade cam-fine" d="m8 20 4-10 4 10Z"/>
  <path class="cam-fine" d="M12 19v4m24 3h7m-5-3v6m4-6v6"/>`;
const cameraTarget = `
  <path class="cam-light" d="M0 0H44V31H0Z"/>
  <path class="cam-mid cam-fine" d="M3 3h6v25H3Zm8 0h6v25h-6Z"/>
  <path class="cam-white cam-fine" d="M27 3h14v25H27Z"/>
  <circle class="cam-shade cam-detail" cx="27" cy="15.5" r="9"/>
  <circle class="cam-white cam-fine" cx="27" cy="15.5" r="5"/>
  <path class="cam-fine" d="M15 15.5h24M27 4v23"/>`;
const cameraArt = {
  replay: `
    <path class="cam-light" d="M6 17 14 13h56l-8 4Z"/>
    <path class="cam-shade" d="M62 17l8-4v49l-8 4Z"/>
    <path class="cam-white" d="M6 17h56v49H6Z"/>
    <g transform="translate(12 26)">${cameraGarden}</g>
    <path class="cam-ink" d="M11 20h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5zM11 61h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5zm10 0h5v2h-5z"/>`,
  webcam: `
    <path class="cam-light" d="M11 17l6-3h55l-6 3Z"/>
    <path class="cam-shade" d="M66 17l6-3v38l-6 3Z"/>
    <path class="cam-white" d="M11 17h55v38H11Z"/>
    <path class="cam-light cam-detail" d="M15 24h47v27H15Z"/>
    <path class="cam-white cam-detail" d="M33 18v-5h12v5Z"/>
    <circle class="cam-ink" cx="39" cy="15.5" r="1"/>
    <use href="#sym-person-child" transform="translate(37 50) scale(.52)" stroke="none"/>
    <path class="cam-light" d="M11 55h55l9 9H2Z"/>
    <path class="cam-shade" d="M2 64h73v3H2Z"/>
    <path class="cam-fine" d="M16 58h44m-47 2h49m-30 2h13"/>`,
  generated: `
    <path class="cam-light" d="M10 15l8-4h52l-8 4Z"/>
    <path class="cam-shade" d="M62 15l8-4v47l-8 4Z"/>
    <path class="cam-white" d="M10 15h52v47H10Z"/>
    <g transform="translate(14 22)">${cameraTarget}</g>
    <path class="cam-detail" d="M14 57h18m4 0h7m4 0h11m-25 5-7 5h24l-7-5"/>`,
  cabin: `
    <path class="cam-light" d="M8 27l12-6h45l-12 6Z"/>
    <path class="cam-shade" d="M53 27l12-6v32l-12 6Z"/>
    <path class="cam-white" d="M8 27h45v32H8Z"/>
    <path class="cam-mid" d="M19 27v-8l7-4h19v12Z"/>
    <path class="cam-white cam-detail" d="M22 18v-4h16v4Z"/>
    <path class="cam-mid cam-detail" d="M28 34 39 28q8 0 8 9t-8 12l-11 6Z"/>
    <ellipse class="cam-shade" cx="28" cy="44" rx="9" ry="11"/>
    <ellipse class="cam-ink" cx="28" cy="44" rx="5.6" ry="7.5"/>
    <path class="cam-glint cam-fine" d="M25 42q0-3 3-3"/>
    <path class="cam-fine" d="M57 33l4-2m-4 6 4-2m-4 6 4-2"/>
    <path class="cam-detail" d="M19 59l-5 9m29-9 5 9m-17-9v9"/>`,
};

const cameraSvg = (viewBox, art, klass = '') =>
  `<svg class="${klass}" viewBox="${viewBox}" aria-hidden="true" focusable="false"><g class="cam-engraving">${art}</g></svg>`;
const cameraDevice = id => cameraSvg('0 7 78 65', cameraArt[id], 'cam-device');

const cameraBooth = `<svg class="cam-booth" viewBox="0 0 680 315" preserveAspectRatio="none" aria-hidden="true">
  <g class="cam-engraving">
    <path class="cam-light" d="M12 52l42-21h616l-42 21Z"/>
    <path class="cam-shade" d="M628 52l42-21v254l-42 21Z"/>
    <path class="cam-light" d="M12 280l42-21h616l-42 21Z"/>
    <path class="cam-white" d="M12 280h616v26H12Z"/>
    <path class="cam-shade" d="M12 52l42-21v228l-42 21Z"/>
    <path class="cam-white" d="M12 52h616v15H12Z"/>
    <path class="cam-mid" d="M32 44l22-11h130l-22 11Z"/>
    <path class="cam-white" d="M32 44h130v-24H32Z"/>
    <path class="cam-shade" d="M162 44l22-11V9l-22 11Z"/>
    <path class="cam-light" d="M32 20 54 9h130l-22 11Z"/>
    <path class="cam-ink" d="M44 28h76v7H44Z"/>
    <circle class="cam-light cam-detail" cx="142" cy="31" r="5"/>
    <path class="cam-fine" d="M18 57v5m7-5v5m7-5v5m581-5v5m7-5v5M18 287v11m7-11v11m7-11v11m581-11v11m7-11v11"/>
    <path class="cam-detail" d="M210 265h320m-300 7h278M64 87h103m372 0h69"/>
    <path class="cam-white" d="M628 52l12-6v254l-12 6Z"/>
    <path class="cam-detail" d="M647 66v76m7-80v76m7-80v76"/>
    <path class="cam-mid cam-detail" d="M643 149l21-10v103l-21 10Z"/>
    <path class="cam-fine" d="M650 153v85m7-89v85"/>
  </g>
</svg>`;

const cameraUpright = `<svg class="cam-booth cam-upright" viewBox="0 0 360 294" preserveAspectRatio="none" aria-hidden="true">
  <g class="cam-engraving">
    <path class="cam-light" d="M5 38 31 25h321l-26 13Z"/>
    <path class="cam-shade" d="m326 38 26-13v248l-26 13Z"/>
    <path class="cam-light" d="m5 267 26-13h321l-26 13Z"/>
    <path class="cam-shade" d="m5 38 19-9v229l-19 9Z"/>
    <path class="cam-white" d="M5 38h321v12H5Zm0 229h321v19H5Z"/>
    <path class="cam-light" d="m19 14 18-9h65l-18 9Z"/>
    <path class="cam-shade" d="m84 14 18-9v21l-18 9Z"/>
    <path class="cam-white" d="M19 14h65v21H19Z"/>
    <path class="cam-ink" d="M26 21h33v6H26Z"/>
    <circle class="cam-light cam-detail" cx="73" cy="24" r="4"/>
    <path class="cam-fine" d="M11 42v4m6-4v4m297-4v4m6-4v4M11 273v7m6-7v7m297-7v7m6-7v7"/>
    <path class="cam-detail" d="M37 241h67m-51 8h79m206-196v69m7-73v69m-7 54v81m7-85v81"/>
  </g>
</svg>`;

const cameraLens = cameraSvg('0 0 118 48', `
  <path class="cam-light" d="M7 14 25 5h81l-18 9Z"/>
  <path class="cam-shade" d="m88 14 18-9v30l-18 9Z"/>
  <path class="cam-white" d="M7 14h81v30H7Z"/>
  <path class="cam-light cam-detail" d="M13 21h15v6H13Zm54 12h14v5H67Z"/>
  <circle class="cam-shade" cx="48" cy="29" r="11"/>
  <circle class="cam-ink" cx="48" cy="29" r="6"/>
  <path class="cam-glint cam-detail" d="M44 28q0-3 3-3"/>
  <path class="cam-fine" d="m93 21 8-4m-8 8 8-4m-8 8 8-4"/>`, 'cam-lens');

const cameraIncoming = id => `
  ${cameraDevice(id)}
  <svg class="cam-lead" viewBox="0 0 46 20" preserveAspectRatio="${id === 'cabin' ? 'xMinYMid meet' : 'none'}" aria-hidden="true"><g class="cam-engraving">
    ${id === 'cabin'
      ? '<path class="cam-detail" d="M0 10h4"/><circle class="cam-light" cx="9.5" cy="10" r="5.5"/><path class="cam-fine" d="M8.5 8h2m-2 4h2"/>'
      : '<path class="cam-detail" d="M0 10h24"/><path class="cam-light" d="M23 5h16v10H23Z"/><path class="cam-white cam-detail" d="M39 7h7v6h-7Z"/><path class="cam-fine" d="M26 7v6m4-6v6"/>'}
  </g></svg>
  <svg class="cam-downlead" viewBox="0 0 56 48" aria-hidden="true"><g class="cam-engraving">
    ${id === 'cabin'
      ? '<path class="cam-detail" d="M0 10h13"/><circle class="cam-light" cx="19" cy="10" r="6"/><path class="cam-fine" d="M18 8h2m-2 4h2"/>'
      : '<path class="cam-detail" d="M0 10h25q10 0 10 10v10"/><path class="cam-light" d="M30 30h10v13H30Z"/><path class="cam-white cam-detail" d="M32 43h6v5h-6Z"/><path class="cam-fine" d="M32 33h6m-6 3h6"/>'}
  </g></svg>`;

const cameraSocket = `<span class="cam-jack">${cameraSvg('0 0 28 24', `
  <path class="cam-light" d="M1 5 9 1h18l-8 4Z"/>
  <path class="cam-shade" d="m19 5 8-4v18l-8 4Z"/>
  <path class="cam-white" d="M1 5h18v18H1Z"/>
  <path class="cam-ink" d="M3 10h11v7H3Z"/>
  <path class="cam-glint cam-fine" d="M5 13h6"/>`)}</span>`;

const cameraPrint = (id, failed) => cameraSvg('0 0 62 56', id === 'cabin'
  ? '<path class="cam-dotted cam-detail" d="M5 7h52v43H5Z"/><path class="cam-fine" d="M24 28h14"/>'
  : `<path class="cam-light cam-detail" d="M5 7l3-1.5h52l-3 1.5Z"/>
    <path class="cam-shade cam-detail" d="M57 7l3-1.5v43l-3 1.5Z"/>
    <path class="cam-white" d="M5 7h52v43H5Z"/>
    ${failed ? '<path class="cam-light cam-detail" d="M9 11h44v30H9Z"/><circle class="cam-white cam-detail" cx="31" cy="26" r="9"/><path d="m25 32 12-12"/>' :
      id === 'webcam' ? '<path class="cam-light cam-detail" d="M9 11h44v31H9Z"/><use href="#sym-person-child" transform="translate(28 40) scale(.64)" stroke="none"/>'
        : `<g transform="translate(9 11)">${id === 'replay' ? cameraGarden : cameraTarget}</g>`}
    <path class="cam-fine" d="M10 46h11m3 0h3"/>`, 'cam-print');

const cameraShutter = () => getExcerpt('camera-consume').text.split('\n').map((line, i) =>
  `<span class="cam-fixed-line" data-line="${230 + i}">${escapeHtml(line.trim())}</span>`).join('');

const cameraPlainExample = `type Frame =
  | { ok: true; png: string }
  | { ok: false; reason: string }
type Camera = () => Promise<Frame>

async function shutter(camera: Camera) {
  const frame = await camera()
  return frame.ok
    ? { draft: frame.png }
    : { failed: frame.reason }
}`;

const cameraBranch = id => {
  const source = cameraChoices[id];
  if (id === 'cabin') return `
    <p>There’s nothing to call. <code>BoothInput</code> has these three kinds, and a provider player doesn’t supply a capture layer.</p>
    ${renderListing(['camera-contract'], { lines: [106, 113], open: true })}`;
  return `
    <p><code>captureInputLayer</code> supplies <code>CaptureInput</code>. This is the branch that answers for ${id === 'generated' ? 'the generated test image' : escapeHtml(source.name)}.</p>
    ${renderListing(source.excerpts, { lines: source.lines, open: true })}
    ${id === 'webcam' ? `<p>Enabling the webcam is a separate, explicit action. If the stream isn’t ready or live, the helper throws the error shown in “Let it fail”. If it returns no PNG, the branch says “Webcam frame unavailable.” instead.</p>
    ${renderListing(['camera-webcam-check', 'camera-webcam-frame'], { open: true })}` : ''}
    ${id === 'replay' ? '<p>If the video is ready but the canvas is unavailable, the branch has a separate error for that too.</p>' : ''}
    <p>Each of the three routes returns PNG data. If a reader throws, the layer keeps the reason and wraps it as <code>CameraUnavailable</code>.</p>
    ${renderListing(['camera-unavailable'], { open: true })}
    <p>The command catches the typed failure and returns a <code>FailedCaptureDraft</code> message with that reason.</p>
    ${renderListing(['camera-provide'], { lines: [244, 246], open: true })}`;
};

const cameraEvidence = () => `
  <details class="lab-fold cam-look">
    <summary>Look closer</summary>
    <div class="lab-fold-body">
      <details class="lab-fold cam-subfold">
        <summary>The code that answers</summary>
        <div class="lab-fold-body" data-camera-branch></div>
      </details>
      <details class="lab-fold cam-subfold">
        <summary>Is the shutter really blind?</summary>
        <div class="lab-fold-body">
          <p>Not the whole command. Lines 230–231 just ask for a picture. Line 239 looks at the choice again to label where it came from. A successful capture returns a draft with the PNG and its digest, not a saved photo.</p>
          ${renderListing(['camera-draft'], { lines: [239, 239], open: true })}
        </div>
      </details>
      <details class="lab-fold cam-subfold">
        <summary>Would a plain parameter do?</summary>
        <div class="lab-fold-body cam-comparison">
          <div>
            <h3>Plain TypeScript</h3>
            <p>Yes. Pass a different function and leave the shutter alone. Plain TypeScript can describe the failure too. In this command, where the camera is chosen and plugged in a few lines apart, it would be enough.</p>
            <figure class="cam-plain">
              <figcaption class="lab-label">Illustration, not FRAME source</figcaption>
              <pre><code>${escapeHtml(cameraPlainExample)}</code></pre>
            </figure>
          </div>
          <div>
            <h3>Effect 4.2.0 in FRAME</h3>
            <p><code>CaptureInput</code> is part of the effect’s requirement type. The effect can be written on its own, but FRAME’s command runner won’t accept it with that requirement still open. Line 244 supplies it.</p>
            <p><code>CameraUnavailable</code> is a value in the error type. It can be passed on in an effect, but this command has to return a message. Line 245 catches it (and the digest error) and turns the reason into a failed-draft message.</p>
            <p>That pays off when many steps need many services. Saving a picture is the stronger example: one unchanged workflow, two kinds of storage, supplied from outside.</p>
            <p><a class="cam-elsewhere" data-go href="#view=workspace&world=birthday&cap=storage&depth=compare">See Storage in all three worlds</a></p>
            ${renderListing(['camera-provide'], { lines: [244, 246], open: true })}
          </div>
        </div>
      </details>
      <details class="lab-fold cam-subfold">
        <summary>What would a professional camera take?</summary>
        <div class="lab-fold-body">
          <ol class="cam-cabin-work">
            <li>Add a cabin kind to <code>BoothInput</code> and a matching branch in <code>captureInputLayer</code>.</li>
            <li>Write the driver and shutter protocol so <code>framePng</code> can return the original PNG data.</li>
            <li>Recover after a disconnect. Report disconnects, timeouts and busy hardware as <code>CameraUnavailable</code>.</li>
            <li>Let the command choose it: a new argument and a new case on lines 227–228, and the new kind in <code>CapturedSourceKind</code>, so line 239 may record it.</li>
            <li>Test the actual cabin at the venue.</li>
          </ol>
          ${renderListing(['camera-contract'], { lines: [100, 113], open: true })}
        </div>
      </details>
    </div>
  </details>`;

function cameraBuild(container) {
  container.innerHTML = `
    <header class="lab-heading cam-heading">
      <h1 id="camera-title" tabindex="-1">Can I change the camera without rewriting the shutter?</h1>
    </header>
    <section class="cam-spread" aria-label="Swap the camera">
      <aside class="cam-controls" aria-labelledby="camera-choose">
        <h2 class="lab-label" id="camera-choose">Which camera?</h2>
        <div class="cam-choices" role="group" aria-labelledby="camera-choose">
          ${Object.entries(cameraChoices).map(([id, choice]) => `<button type="button" class="cam-source-btn" data-input="${id}" aria-pressed="false">${cameraDevice(id)}<span>${choice.name}</span></button>`).join('')}
        </div>
        <button type="button" class="cam-outcome-btn lab-action" aria-pressed="false"><span>Let it fail</span><span class="cam-toggle-mark" aria-hidden="true"></span></button>
      </aside>
      <figure class="cam-stage" aria-label="A cutaway drawing of the booth">
        <div class="lab-layer"><span>Inside the booth</span><strong data-camera-socket></strong></div>
        <div class="cam-machine">
          ${cameraBooth}${cameraUpright}
          <div class="cam-path">
            <div class="cam-input-track" data-camera-input-art></div>
            <div class="cam-shutter">
              ${cameraLens}
              <span class="cam-part">Shutter</span>
              <pre><code>${cameraShutter()}</code></pre>
              ${cameraSocket}
            </div>
            <div class="cam-output-track" data-camera-output-art></div>
          </div>
        </div>
      </figure>
      <div class="lab-result cam-consequence">
        <div class="lab-label">What happens</div>
        <div data-camera-consequence></div>
      </div>
      <div class="cam-record">
        <p class="lab-lesson">The two lines ask for a picture and name no camera. Effect is the socket. The same command picks a camera and plugs it in.</p>
        <p class="cam-honest">This is a drawing of the source. It doesn’t run the shutter code or ask for a camera.</p>
      </div>
    </section>
    <div class="lab-deep cam-evidence">${cameraEvidence()}</div>
    <div class="cam-live" role="status" aria-atomic="true"></div>
    <button type="button" class="cam-back" data-action="back-to-camera-compare">← Camera comparison</button>`;
}

function cameraMotion(container, moved, output, initial) {
  const active = container.cameraAnimations ??= new Set();
  for (const animation of active) animation.cancel();
  container.querySelectorAll('.cam-ghost').forEach(ghost => ghost.remove());
  if (initial || container.hidden || cameraMotionPreference.matches) return;
  const incoming = container.querySelector('.cam-incoming');
  const travel = [{ opacity: 0, transform: 'var(--cam-from)' }, { opacity: 1, transform: 'none' }];
  const ease = 'cubic-bezier(.2,.7,.25,1)';
  function move(element, frames, options, done) {
    const animation = element.animate(frames, options);
    active.add(animation);
    const clean = () => { active.delete(animation); done?.(); };
    animation.finished.then(clean, clean);
  }
  if (moved) {
    moved.classList.add('cam-ghost');
    incoming.before(moved);
    move(moved, [...travel].reverse(), { duration: 135, easing: ease }, () => moved.remove());
    move(incoming, travel, { delay: 120, duration: 200, easing: ease, fill: 'backwards' });
  }
  move(output, [{ opacity: 0, transform: 'var(--cam-out-from)' }, { opacity: 1, transform: 'none' }],
    { delay: moved ? 305 : 65, duration: 165, easing: ease, fill: 'backwards' });
}

const cameraMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

export function renderCameraSwap(container, state, callbacks) {
  const id = Object.hasOwn(cameraChoices, state.input) ? state.input : 'replay';
  const choice = cameraChoices[id];
  const absent = id === 'cabin';
  const failed = !absent && state.outcome === 'fail';
  const outcome = failed ? 'fail' : 'ok';
  if (!container.firstElementChild) {
    cameraBuild(container);
    cameraMotionPreference.addEventListener('change', ({ matches }) => {
      if (matches) for (const animation of container.cameraAnimations ?? []) animation.cancel();
    });
    container.addEventListener('click', event => {
      const source = event.target.closest('.cam-source-btn');
      if (source) container.cameraActions.onInputChange(source.dataset.input);
      if (event.target.closest('.cam-outcome-btn')) container.cameraActions.onOutcomeChange(container.dataset.outcome === 'fail' ? 'ok' : 'fail');
      if (event.target.closest('.cam-back')) container.cameraActions.onBackToCompare();
    });
  }
  container.cameraActions = callbacks;
  if (container.dataset.input === id && container.dataset.outcome === outcome) return;
  const initial = !container.dataset.input;
  const sourceChanged = container.dataset.input !== id;
  const previous = sourceChanged && container.querySelector('.cam-incoming:not(.cam-ghost)')?.cloneNode(true);
  container.dataset.input = id;
  container.dataset.outcome = outcome;
  container.querySelectorAll('.cam-source-btn').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.input === id)));
  const toggle = container.querySelector('.cam-outcome-btn');
  toggle.disabled = absent;
  toggle.setAttribute('aria-pressed', String(failed));
  container.querySelector('[data-camera-socket]').textContent = absent ? 'Socket empty' : 'Socket connected';
  if (sourceChanged) container.querySelector('[data-camera-input-art]').innerHTML = `<div class="cam-incoming">${cameraIncoming(id)}</div>`;
  const outputTrack = container.querySelector('[data-camera-output-art]');
  outputTrack.innerHTML = `<div class="cam-output ${absent ? 'is-empty' : ''}">${cameraPrint(id, failed)}<span>${absent ? 'No result' : failed ? 'Picture refused' : 'Draft picture'}</span></div>`;
  cameraMotion(container, previous, outputTrack.firstElementChild, initial);
  container.querySelector('[data-camera-consequence]').innerHTML = `
    <h2>${absent ? 'Nobody has built the plug.' : failed ? 'Different cameras fail the same way.' : id === 'replay' ? 'A garden film answers the shutter.' : 'Another camera, the same shutter.'}</h2>
    ${failed ? `<p class="cam-error"><q>${choice.error}</q></p>
    <p class="cam-error-path"><code>CameraUnavailable</code><span aria-hidden="true">→</span><span class="cam-spoken"> then </span><code>FailedCaptureDraft</code></p>` : ''}
    ${choice.checks.map(check => `<p>${check}</p>`).join('')}
    <p class="cam-worlds"><b>Used in</b> ${choice.worlds}</p>`;
  if (sourceChanged) container.querySelector('[data-camera-branch]').innerHTML = cameraBranch(id);
  container.querySelector('.cam-live[role=status]').textContent = absent
    ? 'Pro cabin. The socket is empty. No result.'
    : failed ? `${choice.name}. ${choice.error} CameraUnavailable, then a failed draft instead of a picture.`
      : `${choice.name} connected. Draft picture. The shutter stays the same.`;
}
