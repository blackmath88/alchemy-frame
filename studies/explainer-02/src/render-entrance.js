import { WORLDS } from './state.js';
import { WORLD_META, escapeHtml } from './content.js';
import { worldSceneSvg } from './illustrations.js';

const WAYS = [
  { hash: '#view=workspace&world=birthday&cap=camera&depth=app&story=0', ask: 'How does a photo booth become an enterprise system?', does: 'Follow the story in seven scenes' },
  { hash: '#view=camera&input=replay', ask: 'Can I change the camera?', does: 'Swap it, and see what Effect does' },
  { hash: '#view=lab&change=capacity&step=one', ask: 'What happens when one booth becomes five?', does: 'Try it, and see what Alchemy does' },
];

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
          Take a picture, keep it, hand it over. Everybody knows a photo booth. Follow one from a birthday to a festival to a campaign, and see which code stays, what changes underneath, and what somebody still has to write.
        </p>
      </div>

      <div class="entrance-triptych" role="group" aria-label="Choose a world to enter">
        ${cardsHtml}
      </div>

      <nav class="entrance-ways" aria-label="Ways to begin">
        ${WAYS.map(({ hash, ask, does }) => `<a data-go href="${hash}"><strong>${escapeHtml(ask)}</strong><span>${escapeHtml(does)} →</span></a>`).join('')}
      </nav>
      <p class="entrance-note">Every photo here is synthetic. Every quoted line of code is real.</p>
    </div>
  `;

  container.querySelectorAll('.entrance-world').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onEnterWorld(btn.dataset.world);
    });
  });
}
