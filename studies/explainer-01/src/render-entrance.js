import { WORLDS } from './state.js';
import { WORLD_META, escapeHtml } from './content.js';
import { worldSceneSvg } from './illustrations.js';

export function renderEntrance(container, callbacks) {
  const cardsHtml = WORLDS.map((wId, idx) => {
    const meta = WORLD_META[wId];
    return `
      <button type="button" class="entrance-world" data-world="${wId}">
        <div class="entrance-world-top">
          <span class="entrance-index">0${idx + 1}</span>
          <span class="entrance-world-sub">${escapeHtml(meta.shortCaption)}</span>
        </div>
        <div class="entrance-drawing">
          ${worldSceneSvg(wId)}
        </div>
        <div class="entrance-world-copy">
          <span class="entrance-world-name">${escapeHtml(meta.name)}</span>
          <p class="entrance-question">${escapeHtml(meta.question)}</p>
          <span class="entrance-enter">Enter ${escapeHtml(meta.name)} →</span>
        </div>
      </button>
    `;
  }).join('');

  container.innerHTML = `
    <div class="entrance-shell">
      <header class="entrance-topbar">
        <div class="brand-mark">
          <svg width="28" height="28" viewBox="0 0 64 64" aria-hidden="true">
            <path d="M32 6L58 52H6Z" stroke="#12161c" stroke-width="3.5" fill="none"/>
            <circle cx="32" cy="36" r="9.5" fill="#12161c"/>
            <path stroke="#ffffff" stroke-width="3" d="M14 40H50"/>
          </svg>
          <span>Alchemy Lab</span>
        </div>
        <small>Field guide · Photo booth</small>
      </header>

      <div class="entrance-hero">
        <h1>One app. Three levels of scale.</h1>
        <p class="entrance-lead">
          What happens to the software when a birthday photo booth becomes a festival service and then a reusable enterprise campaign?
        </p>
      </div>

      <div class="entrance-triptych" role="group" aria-label="Choose a world to enter">
        ${cardsHtml}
      </div>

      <div class="entrance-bottom">
        <div class="entrance-actions">
          <button type="button" class="primary-btn" data-action="start-birthday">Start at Birthday →</button>
          <button type="button" class="secondary-btn" data-action="start-story">Follow the seven-scene story</button>
          <button type="button" class="secondary-btn" data-action="compare-camera">Go straight to Camera comparison</button>
        </div>
        <p class="entrance-note">Every photo here is synthetic. Every line of code is real.</p>
      </div>
    </div>
  `;

  container.querySelectorAll('.entrance-world').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onEnterWorld(btn.dataset.world);
    });
  });

  container.querySelector('[data-action="start-birthday"]')?.addEventListener('click', () => {
    callbacks.onEnterWorld('birthday');
  });

  container.querySelector('[data-action="start-story"]')?.addEventListener('click', () => {
    callbacks.onEnterStory(0);
  });

  container.querySelector('[data-action="compare-camera"]')?.addEventListener('click', () => {
    callbacks.onEnterCameraCompare();
  });
}
