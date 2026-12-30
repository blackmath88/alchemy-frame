import { WORLD_META, escapeHtml, fillEmbeddedApp, getCapability } from './content.js';

const STORAGE_PREFIX = 'frame04:album:';
const MAX_RAW_LEN = 200000;

// What the visitor did, and what this simulation did with it. None of it reaches the Effect services in the comparisons.
const ACTIONS = {
  shoot: 'Picture taken. The app shows a stored test photo, no camera is used.',
  save: 'Picture saved in this browser tab, for this world only.',
  copy: 'Copy saved. The original stays as it was.',
  order: 'Print counted. No printer is involved.',
  fav: 'Favourite changed in this tab.',
  pickup: 'Pickup desk opened. It compares ticket codes with this album.',
  queue: 'Approval desk opened. Nothing is on stage until you approve it.',
  stage: 'Stage opened. It shows approved pictures from this album.',
  overview: 'Overview opened. It counts the three albums in this tab.',
  wall: 'Control desk opened.',
};

// The part of the system a step in the simulation stands for. The comparison shows the code that really does it.
const ACTION_PART = { shoot: 'camera', save: 'storage', copy: 'processing', order: 'printing', pickup: 'pickup', queue: 'moderation', stage: 'display' };

const SIMULATION_NOTE = 'You are trying a browser simulation. It does not run the code quoted on this page.';

let appsLoading = null;
function loadApps() {
  appsLoading ??= new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = './apps.js';
    script.onload = () => resolve(window.frame04Html);
    document.head.append(script);
  });
  return appsLoading;
}

function readSessionAlbum(worldId) {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_PREFIX + worldId);
    if (!raw || raw.length > MAX_RAW_LEN) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.photos)) return null;
    const first = parsed.photos[0];
    const lastCode =
      first && typeof first.station === 'string' && typeof first.seq === 'number'
        ? `${first.station}·${String(first.seq).padStart(4, '0')}`
        : '';
    return { raw, count: parsed.photos.length, lastCode };
  } catch {
    return null;
  }
}

function writeSessionAlbum(worldId, raw) {
  try {
    window.sessionStorage.setItem(STORAGE_PREFIX + worldId, raw);
  } catch {}
}

function describeAction(actionId) {
  if (actionId?.startsWith('station')) return 'Station changed.';
  return ACTIONS[actionId] ?? '';
}

export function createAppController(previewContainer, dialogEl, callbacks = {}) {
  const modalFrames = new Map();
  const previewFrames = new Map();
  const knownSources = new Map(); // contentWindow -> { worldId, iframe, isPreview }
  const albumSummaries = new Map(); // worldId -> { count, lastCode }
  const lastActions = new Map(); // worldId -> sentence
  const lastParts = new Map(); // worldId -> capability id

  let currentPreviewWorld = null;
  let returnFocusEl = null;

  for (const w of Object.keys(WORLD_META)) {
    const stored = readSessionAlbum(w);
    if (stored) {
      albumSummaries.set(w, { count: stored.count, lastCode: stored.lastCode });
    } else {
      albumSummaries.set(w, { count: 0, lastCode: '' });
    }
  }

  function registerFrame(iframe, worldId, isPreview) {
    iframe.addEventListener('load', () => {
      if (iframe.contentWindow) {
        knownSources.set(iframe.contentWindow, { worldId, iframe, isPreview });
        const stored = readSessionAlbum(worldId);
        if (stored) {
          iframe.contentWindow.postMessage(
            { type: 'frame04:hydrate', world: worldId, raw: stored.raw },
            '*'
          );
        }
      }
    });
  }

  function makeIframe(worldId, isPreview) {
    const meta = WORLD_META[worldId];
    const iframe = document.createElement('iframe');
    iframe.setAttribute('sandbox', 'allow-scripts');
    iframe.title = `${meta.name} ${isPreview ? 'preview' : 'interactive app'} (German interface, simulated)`;
    loadApps().then((html) => { iframe.srcdoc = fillEmbeddedApp(html, worldId); });
    if (isPreview) {
      iframe.tabIndex = -1;
    }
    registerFrame(iframe, worldId, isPreview);
    return iframe;
  }

  function hydrateOtherFrames(worldId, raw, key, excludeSource) {
    for (const [win, entry] of knownSources.entries()) {
      if (entry.worldId !== worldId || win === excludeSource) continue;
      if (!document.contains(entry.iframe)) {
        knownSources.delete(win);
        continue;
      }
      try {
        win.postMessage({ type: 'frame04:hydrate', world: worldId, key, raw }, '*');
      } catch {}
    }
  }

  function updateStatusReadouts(worldId) {
    const summary = albumSummaries.get(worldId) || { count: 0, lastCode: '' };
    const act = lastActions.get(worldId) || null;

    if (currentPreviewWorld === worldId) {
      const savedEl = previewContainer.querySelector('#app-saved-status');
      const handlerEl = previewContainer.querySelector('#app-handler-status');
      if (savedEl) {
        savedEl.textContent =
          summary.count > 0
            ? `◧ Simulation · ${summary.count} saved ${summary.count === 1 ? 'photo' : 'photos'}${summary.lastCode ? ` (${summary.lastCode})` : ''}`
            : SIMULATION_NOTE;
        savedEl.classList.toggle('has-saved', summary.count > 0);
      }
      if (handlerEl) {
        if (act) {
          handlerEl.hidden = false;
          handlerEl.textContent = act;
        } else {
          handlerEl.hidden = true;
        }
      }
    }

    if (dialogEl.open && dialogEl.dataset.world === worldId) {
      dialogEl.querySelector('#dialog-hint').textContent = act ?? WORLD_META[worldId].appHint;
      const part = lastParts.get(worldId) ?? 'camera';
      const link = dialogEl.querySelector('#dialog-code');
      link.href = `#view=workspace&world=${worldId}&cap=${part}&depth=compare`;
      link.textContent = `See the real code for ${getCapability(part).name} →`;
    }
  }

  window.addEventListener('message', (event) => {
    // Sandboxed srcdoc iframes without allow-same-origin always have opaque origin 'null'.
    if (event.origin !== 'null') return;
    const entry = knownSources.get(event.source);
    if (!entry) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) return;
    if (typeof data.type !== 'string' || data.world !== entry.worldId) return;

    const worldId = entry.worldId;

    if (data.type === 'frame04:ready') {
      const stored = readSessionAlbum(worldId);
      if (stored) {
        try {
          event.source.postMessage(
            { type: 'frame04:hydrate', world: worldId, key: typeof data.key === 'string' ? data.key : '', raw: stored.raw },
            '*'
          );
        } catch {}
      }
      return;
    }

    if (data.type === 'frame04:action') {
      if (typeof data.action !== 'string' || data.action.length > 40) return;
      const station = typeof data.station === 'string' ? data.station.slice(0, 8) : '';
      lastActions.set(worldId, describeAction(data.action));
      if (Object.hasOwn(ACTION_PART, data.action)) lastParts.set(worldId, ACTION_PART[data.action]);
      updateStatusReadouts(worldId);
      return;
    }

    if (data.type === 'frame04:saved') {
      if (typeof data.raw !== 'string' || data.raw.length === 0 || data.raw.length > MAX_RAW_LEN) return;
      let parsed;
      try {
        parsed = JSON.parse(data.raw);
      } catch {
        return;
      }
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.photos)) return;

      writeSessionAlbum(worldId, data.raw);
      const first = parsed.photos[0];
      const lastCode =
        first && typeof first.station === 'string' && typeof first.seq === 'number'
          ? `${first.station}·${String(first.seq).padStart(4, '0')}`
          : '';
      const summary = { count: parsed.photos.length, lastCode };
      albumSummaries.set(worldId, summary);
      if (typeof data.action === 'string' && data.action) {
        lastActions.set(worldId, describeAction(data.action));
      }
      hydrateOtherFrames(worldId, data.raw, typeof data.key === 'string' ? data.key : '', event.source);
      updateStatusReadouts(worldId);
      if (typeof callbacks.onAlbumChange === 'function') {
        callbacks.onAlbumChange(worldId, summary);
      }
    }
  });

  function syncPreviewSize() {
    const screen = previewContainer.querySelector('#app-screen');
    const mini = previewContainer.querySelector('#app-mini');
    if (!screen || !mini) return;
    const w = screen.clientWidth;
    const h = screen.clientHeight;
    if (!w || !h) return;
    // Frame the app cleanly at a legible virtual desktop/tablet width so content fills the preview
    const virtualW = 460;
    const z = w / virtualW;
    mini.style.width = `${virtualW}px`;
    mini.style.height = `${Math.ceil(h / z)}px`;
    mini.style.transform = `scale(${z})`;
  }

  let resizeObserver = null;

  function renderPreview(worldId) {
    const meta = WORLD_META[worldId];
    if (!previewContainer.querySelector('#app-screen')) {
      previewContainer.innerHTML = `
        <div class="section-bar">
          <small id="app-preview-title"></small>
          <button type="button" id="app-launch-btn" class="app-launch-btn">Enlarge app ↗</button>
        </div>
        <div id="app-screen" class="app-screen">
          <div id="app-mini" class="app-mini" inert></div>
          <button type="button" id="app-open-overlay" class="app-open-overlay" aria-label="Enlarge interactive app"></button>
        </div>
        <div class="map-legend app-legend">
          <span id="app-saved-status">${SIMULATION_NOTE}</span>
          <span id="app-handler-status" class="app-handler-status" hidden></span>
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
      let f = previewFrames.get(worldId);
      if (!f) {
        f = makeIframe(worldId, true);
        previewFrames.set(worldId, f);
      }
      mini.replaceChildren(f);
      // Re-register after DOM re-attach
      if (f.contentWindow) {
        knownSources.set(f.contentWindow, { worldId, iframe: f, isPreview: true });
        const stored = readSessionAlbum(worldId);
        if (stored) {
          f.contentWindow.postMessage({ type: 'frame04:hydrate', world: worldId, raw: stored.raw }, '*');
        }
      }
      syncPreviewSize();
    }
    updateStatusReadouts(worldId);
  }

  function openModal(worldId, triggerEl) {
    returnFocusEl = triggerEl || document.activeElement;
    const meta = WORLD_META[worldId];
    dialogEl.dataset.world = worldId;
    dialogEl.querySelector('#dialog-title').textContent = `${meta.name} app · simulation`;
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
    updateStatusReadouts(worldId);
    dialogEl.querySelector('#dialog-close').focus({ preventScroll: true });
  }

  function closeModal() {
    if (dialogEl.open) {
      dialogEl.close();
    }
  }

  function getAlbumSummary(worldId) {
    return albumSummaries.get(worldId) || { count: 0, lastCode: '' };
  }

  dialogEl.addEventListener('close', () => {
    if (returnFocusEl && typeof returnFocusEl.focus === 'function' && document.contains(returnFocusEl)) {
      returnFocusEl.focus({ preventScroll: true });
    }
  });

  dialogEl.querySelector('#dialog-close').addEventListener('click', closeModal);

  return { renderPreview, openModal, closeModal, getAlbumSummary };
}
