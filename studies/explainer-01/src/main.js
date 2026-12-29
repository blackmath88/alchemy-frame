import {
  CAPABILITIES,
  WORLDS,
  createStore,
  parseStateFromLocation,
  serializeStateToHash,
} from './state.js';
import {
  STORY_STEPS,
  WORLD_META,
  escapeHtml,
  getCapability,
} from './content.js';
import { svgDefsMarkup, worldSceneSvg } from './illustrations.js';
import { renderEntrance } from './render-entrance.js';
import { renderMap } from './render-map.js';
import { renderInspector } from './render-inspector.js';
import { createAppController } from './render-app.js';
import { bindFolds } from './render-code.js';

export function boot() {
  document.body.insertAdjacentHTML('afterbegin', svgDefsMarkup());

  const initial = parseStateFromLocation(window.location);
  const store = createStore(initial);

  // Ensure initial URL state is recorded cleanly without creating an extra history entry
  if (!window.location.hash) {
    window.history.replaceState(initial, '', serializeStateToHash(initial));
  }

  const entranceEl = document.getElementById('entrance-view');
  const workspaceEl = document.getElementById('workspace-view');
  const storyNavEl = document.getElementById('story-nav');
  const partNavEl = document.getElementById('part-nav');
  const worldsNavEl = document.getElementById('worlds-nav');
  const storyTitleEl = document.getElementById('story-title');
  const storyLeadEl = document.getElementById('story-lead');
  const mapHostEl = document.getElementById('map-host');
  const appHostEl = document.getElementById('app-host');
  const inspectorHostEl = document.getElementById('inspector-host');
  const prevBtn = document.getElementById('story-prev');
  const nextBtn = document.getElementById('story-next');
  const backToEntranceBtn = document.getElementById('back-to-entrance');
  const dialogEl = document.getElementById('app-dialog');

  const appController = createAppController(appHostEl, dialogEl);

  // Track whether the user has explicitly selected a node on the map so at rest
  // the map starts with ONLY the clean main path (Capture -> Save -> Process -> Deliver).
  let mapSelectionRevealed = false;
  let pendingFocus = null;
  let shownDepth = null;

  function renderStoryRail(state) {
    storyNavEl.innerHTML = STORY_STEPS.map((step) => {
      const current = state.story === step.id;
      return `<button type="button" class="rail-btn" data-story="${step.id}" ${current ? 'aria-current="step"' : ''}><i>0${step.id + 1}</i><span>${escapeHtml(step.short)}</span></button>`;
    }).join('');
    storyNavEl.querySelectorAll('.rail-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.story);
        const step = STORY_STEPS[idx];
        mapSelectionRevealed = true;
        store.setState({
          view: 'workspace',
          story: idx,
          world: step.world,
          cap: step.cap,
        });
      });
    });

    partNavEl.innerHTML = CAPABILITIES.map((capId) => {
      const cap = getCapability(capId);
      const current = state.cap === capId;
      return `<button type="button" class="rail-btn" data-cap="${capId}" ${current ? 'aria-current="true"' : ''}>${escapeHtml(cap.name)}</button>`;
    }).join('');
    partNavEl.querySelectorAll('.rail-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        mapSelectionRevealed = true;
        store.setState({ cap: btn.dataset.cap, story: null });
      });
    });
  }

  function renderWorldSwitcher(state) {
    worldsNavEl.innerHTML = WORLDS.map((wId) => {
      const meta = WORLD_META[wId];
      const active = state.world === wId;
      return `
        <button type="button" class="world-btn" data-world="${wId}" aria-pressed="${active ? 'true' : 'false'}">
          ${worldSceneSvg(wId)}
          <strong>${escapeHtml(meta.name)}</strong>
          <span>${escapeHtml(meta.shortCaption)}</span>
        </button>
      `;
    }).join('');
    worldsNavEl.querySelectorAll('.world-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        // World, capability and depth are independent: changing world preserves cap and depth!
        pendingFocus = { selector: `#worlds-nav [data-world="${btn.dataset.world}"]` };
        store.setState({ world: btn.dataset.world, story: null });
      });
    });
  }

  function render(state) {
    const isEntrance = state.view === 'entrance';
    entranceEl.hidden = !isEntrance;
    workspaceEl.hidden = isEntrance;
    document.body.dataset.view = state.view;
    document.body.dataset.depth = isEntrance ? '' : state.depth;

    if (isEntrance) {
      renderEntrance(entranceEl, {
        onEnterWorld(worldId) {
          mapSelectionRevealed = false;
          store.setState({ view: 'workspace', world: worldId, cap: 'camera', depth: 'app', story: null });
        },
        onEnterCameraCompare() {
          mapSelectionRevealed = false;
          store.setState({ view: 'workspace', world: 'birthday', cap: 'camera', depth: 'compare', story: null });
        },
      });
      return;
    }

    renderStoryRail(state);
    renderWorldSwitcher(state);

    const activeStep = state.story !== null ? STORY_STEPS[state.story] : null;
    const cap = getCapability(state.cap);
    storyTitleEl.textContent = activeStep
      ? activeStep.title
      : `${cap.name} · ${WORLD_META[state.world].name}`;
    storyLeadEl.textContent = activeStep ? activeStep.lead : cap.question;

    renderMap(
      mapHostEl,
      state,
      { revealDirect: mapSelectionRevealed },
      {
        onToggleMapMode() {
          pendingFocus = { selector: '[data-action="toggle-map-mode"]' };
          store.setState({ map: state.map === 'full' ? 'focused' : 'full' });
        },
        onSelectCap(capId, opts = {}) {
          const wasRevealed = mapSelectionRevealed;
          mapSelectionRevealed = true;
          if (opts.focusMapNode) {
            pendingFocus = { selector: `.map-node[data-cap="${capId}"]` };
          }
          if (state.cap === capId && state.story === null && !wasRevealed) {
            render(store.getState());
          } else {
            store.setState({ cap: capId, story: null });
          }
        },
      }
    );

    appController.renderPreview(state.world);

    renderInspector(inspectorHostEl, state, {
      onDepthChange(depthId) {
        pendingFocus = { selector: depthId === 'compare' ? '#compare-title' : `.depth-tab[data-depth="${shownDepth === 'compare' ? 'compare' : depthId}"]` };
        store.setState({ depth: depthId });
      },
    });

    const curIdx = state.story !== null ? state.story : 0;
    const prevIdx = (curIdx + STORY_STEPS.length - 1) % STORY_STEPS.length;
    const nextIdx = (curIdx + 1) % STORY_STEPS.length;
    prevBtn.textContent = `← ${STORY_STEPS[prevIdx].short}`;
    prevBtn.dataset.targetStory = String(prevIdx);
    nextBtn.textContent = `${STORY_STEPS[nextIdx].short} →`;
    nextBtn.dataset.targetStory = String(nextIdx);

    // The comparison replaces the map, so entering it starts at the top and leaving it returns to the inspector.
    const movedLayout = shownDepth !== null && (shownDepth === 'compare') !== (state.depth === 'compare');
    shownDepth = state.depth;
    if (movedLayout) {
      if (state.depth === 'compare') window.scrollTo(0, 0);
      else inspectorHostEl.scrollIntoView({ block: 'nearest' });
    }

    if (pendingFocus) {
      const target = document.querySelector(pendingFocus.selector);
      pendingFocus = null;
      if (target) target.focus({ preventScroll: true });
    }
  }

  prevBtn.addEventListener('click', () => {
    const idx = Number(prevBtn.dataset.targetStory || 0);
    const step = STORY_STEPS[idx];
    mapSelectionRevealed = true;
    store.setState({ story: idx, world: step.world, cap: step.cap });
  });

  nextBtn.addEventListener('click', () => {
    const idx = Number(nextBtn.dataset.targetStory || 0);
    const step = STORY_STEPS[idx];
    mapSelectionRevealed = true;
    store.setState({ story: idx, world: step.world, cap: step.cap });
  });

  backToEntranceBtn.addEventListener('click', () => {
    store.setState({ view: 'entrance' });
  });

  window.addEventListener('popstate', () => {
    const restored = parseStateFromLocation(window.location);
    if (restored.view === 'workspace') {
      pendingFocus = { selector: `.map-node[data-cap="${restored.cap}"]` };
    }
    store.setState(restored, { silentUrl: true });
  });

  window.addEventListener('hashchange', () => {
    const restored = parseStateFromLocation(window.location);
    store.setState(restored, { silentUrl: true });
  });

  bindFolds(document.body);
  store.subscribe(render);
  render(store.getState());
}

boot();
