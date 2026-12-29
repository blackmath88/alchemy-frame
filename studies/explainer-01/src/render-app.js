import { EMBEDDED_FRAME04_HTML } from './embedded-apps.generated.js';
import { WORLD_META, escapeHtml } from './content.js';

export function createAppController(previewContainer, dialogEl) {
  const modalFrames = new Map();
  let currentPreviewWorld = null;
  let returnFocusEl = null;

  function makeIframe(worldId, isPreview) {
    const meta = WORLD_META[worldId];
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.title = `${meta.name} ${isPreview ? 'preview' : 'interactive app'} (German interface, simulated)`;
    iframe.srcdoc = EMBEDDED_FRAME04_HTML
      .replace('STYLEHERE', meta.appStyle)
      .replace('MODEHERE', meta.appMode)
      .replace('WORLDKEYHERE', `frame04-${worldId}`);
    if (isPreview) {
      iframe.tabIndex = -1;
    }
    return iframe;
  }

  function syncPreviewSize() {
    const screen = previewContainer.querySelector('#app-screen');
    const mini = previewContainer.querySelector('#app-mini');
    if (!screen || !mini) return;
    const w = screen.clientWidth;
    const h = screen.clientHeight;
    if (!w || !h) return;
    const z = Math.max(w / 590, h / 670);
    mini.style.width = `${Math.round(w / z)}px`;
    mini.style.height = `${Math.round(h / z)}px`;
    mini.style.transform = `scale(${z})`;
  }

  let resizeObserver = null;

  function renderPreview(worldId) {
    const meta = WORLD_META[worldId];
    if (!previewContainer.querySelector('#app-screen')) {
      previewContainer.innerHTML = `
        <div class="section-bar">
          <small id="app-preview-title"></small>
          <button type="button" id="app-launch-btn" class="app-launch-btn">Open app ↗</button>
        </div>
        <div id="app-screen" class="app-screen">
          <div id="app-mini" class="app-mini" inert></div>
          <button type="button" id="app-open-overlay" class="app-open-overlay" aria-label="Enlarge interactive app"></button>
        </div>
        <div class="map-legend app-legend">
          <span>◧ FRAME 04 · Interactive simulation · German UI</span>
        </div>
      `;
      previewContainer.querySelector('#app-launch-btn').addEventListener('click', (e) => {
        openModal(currentPreviewWorld, e.currentTarget);
      });
      previewContainer.querySelector('#app-open-overlay').addEventListener('click', (e) => {
        openModal(currentPreviewWorld, e.currentTarget);
      });
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(syncPreviewSize);
        resizeObserver.observe(previewContainer.querySelector('#app-screen'));
      }
    }

    previewContainer.querySelector('#app-preview-title').textContent = meta.appLabel;

    if (currentPreviewWorld !== worldId) {
      currentPreviewWorld = worldId;
      const mini = previewContainer.querySelector('#app-mini');
      const f = makeIframe(worldId, true);
      mini.replaceChildren(f);
      syncPreviewSize();
    }
  }

  function openModal(worldId, triggerEl) {
    returnFocusEl = triggerEl || document.activeElement;
    const meta = WORLD_META[worldId];
    dialogEl.querySelector('#dialog-title').textContent = `${meta.name} · FRAME 04 (Simulated)`;
    dialogEl.querySelector('#dialog-hint').textContent = meta.appHint;

    for (const [w, frame] of modalFrames.entries()) {
      frame.hidden = w !== worldId;
    }
    let frame = modalFrames.get(worldId);
    if (!frame) {
      frame = makeIframe(worldId, false);
      frame.id = `modal-app-${worldId}`;
      frame.dataset.world = worldId;
      modalFrames.set(worldId, frame);
      dialogEl.querySelector('#dialog-frame-host').append(frame);
    }
    frame.hidden = false;

    if (!dialogEl.open) {
      dialogEl.showModal();
    }
    dialogEl.querySelector('#dialog-close').focus({ preventScroll: true });
  }

  function closeModal() {
    if (dialogEl.open) {
      dialogEl.close();
    }
  }

  dialogEl.addEventListener('close', () => {
    if (returnFocusEl && typeof returnFocusEl.focus === 'function' && document.contains(returnFocusEl)) {
      returnFocusEl.focus({ preventScroll: true });
    }
  });

  dialogEl.querySelector('#dialog-close').addEventListener('click', closeModal);

  return { renderPreview, openModal, closeModal };
}
