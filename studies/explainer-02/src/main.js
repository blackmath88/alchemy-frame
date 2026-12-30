import {
  CAPABILITIES,
  WORLDS,
  createStore,
  parseStateFromLocation,
  resolveLab,
  serializeStateToHash,
} from './state.js';
import {
  WORLD_META,
  escapeHtml,
  getCapability,
} from './content.js';
import { STORY_SCENES } from './story.js';
import { svgDefsMarkup, worldSceneSvg } from './illustrations.js';
import { renderEntrance } from './render-entrance.js';
import { renderStoryScene } from './render-story.js';
import { renderMap } from './render-map.js';
import { renderInspector } from './render-inspector.js';
import { renderCameraSwap } from './render-camera.js';
import { createAppController } from './render-app.js';
import { bindFolds } from './render-code.js';
import { createLabController } from './lab.js';

export function boot() {
  document.body.insertAdjacentHTML('afterbegin', svgDefsMarkup());

  const initial = parseStateFromLocation(window.location);
  const store = createStore(initial);

  // Ensure initial URL state is recorded cleanly without creating an extra history entry
  if (!window.location.hash) {
    window.history.replaceState(initial, '', serializeStateToHash(initial));
  }

  const entranceEl = document.getElementById('entrance-view');
  const cameraEl = document.getElementById('camera-host');
  const workspaceEl = document.getElementById('workspace-view');
  const labHost = document.getElementById('lab-host');
  const labEntry = document.getElementById('open-frame-lab');
  const cameraEntry = document.getElementById('open-camera');
  const labRailToggle = document.getElementById('lab-rail-toggle');
  const labController = createLabController(labHost, store);
  const storyNavEl = document.getElementById('story-nav');
  const partNavEl = document.getElementById('part-nav');
  const worldsNavEl = document.getElementById('worlds-nav');
  const storyTitleEl = document.getElementById('story-title');
  const storyLeadEl = document.getElementById('story-lead');
  const storySceneHostEl = document.getElementById('story-scene-host');
  const mapHostEl = document.getElementById('map-host');
  const appHostEl = document.getElementById('app-host');
  const inspectorHostEl = document.getElementById('inspector-host');
  const prevBtn = document.getElementById('story-prev');
  const nextBtn = document.getElementById('story-next');
  const backToEntranceBtn = document.getElementById('back-to-entrance');
  const dialogEl = document.getElementById('app-dialog');

  let mapSelectionRevealed = initial.story !== null || initial.cap !== 'camera';
  let lastAppsMapMode = initial.map === 'full' ? 'full' : 'focused';
  let lastStoryId = initial.story;
  let pendingFocus = null;
  let shownDepth = null;

  const appController = createAppController(appHostEl, dialogEl, {
    onAlbumChange(worldId) {
      const current = store.getState();
      if (current.view === 'workspace' && current.world === worldId && current.depth !== 'compare') {
        renderCurrentMap(current);
      }
    },
  });

  function renderCurrentMap(state) {
    if (state.map === 'full' || state.map === 'focused') {
      lastAppsMapMode = state.map;
    }
    renderMap(
      mapHostEl,
      state,
      {
        revealDirect: mapSelectionRevealed,
        savedSummary: appController.getAlbumSummary(state.world),
      },
      {
        onToggleMapMode() {
          pendingFocus = { selector: '[data-action="toggle-map-mode"]' };
          const next = state.map === 'full' ? 'focused' : 'full';
          if (next === 'focused') mapSelectionRevealed = false;
          store.setState({ map: next });
        },
        onReturnToRest() {
          if (!mapSelectionRevealed && state.map === 'focused') return;
          mapSelectionRevealed = false;
          if (state.map !== 'focused') {
            store.setState({ map: 'focused' });
          } else {
            renderCurrentMap(store.getState());
          }
        },
        onSetMapView(view) {
          pendingFocus = { selector: `[data-map-view="${view}"]` };
          if (view === 'resources') {
            store.setState({ map: 'resources' });
          } else {
            store.setState({ map: lastAppsMapMode });
          }
        },
        onSelectCap(capId, opts = {}) {
          const wasRevealed = mapSelectionRevealed;
          if (opts.toggleRest && wasRevealed && state.cap === capId && state.map === 'focused' && state.story === null) {
            mapSelectionRevealed = false;
            if (opts.focusMapNode) {
              pendingFocus = { selector: `.map-node[data-cap="${capId}"]` };
            }
            renderCurrentMap(store.getState());
            applyPendingFocus();
            return;
          }
          mapSelectionRevealed = true;
          if (opts.focusMapNode) {
            pendingFocus = { selector: `.map-node[data-cap="${capId}"]` };
          }
          if (state.cap === capId && state.story === null && !wasRevealed) {
            render(store.getState());
          } else {
            store.setState({ cap: capId, story: null, section: null });
          }
        },
      }
    );
  }

  function renderStoryRail(state) {
    storyNavEl.innerHTML = STORY_SCENES.map((step) => {
      const current = state.story === step.id;
      return `<button type="button" class="rail-btn" data-story="${step.id}" ${current ? 'aria-current="step"' : ''}><i>0${step.id + 1}</i><span>${escapeHtml(step.short)}</span></button>`;
    }).join('');
    storyNavEl.querySelectorAll('.rail-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.story);
        const step = STORY_SCENES[idx];
        mapSelectionRevealed = true;
        lastStoryId = idx;
        pendingFocus = { selector: `#story-nav [data-story="${idx}"]` };
        store.setState({
          view: 'workspace',
          story: idx,
          world: step.world,
          cap: step.cap,
          depth: state.depth === 'compare' ? 'app' : state.depth,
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
        const capId = btn.dataset.cap;
        mapSelectionRevealed = true;
        pendingFocus = { selector: `#part-nav [data-cap="${capId}"]` };
        store.setState({ view: 'workspace', cap: capId, story: null, section: null });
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
        pendingFocus = { selector: `#worlds-nav [data-world="${btn.dataset.world}"]` };
        store.setState({ world: btn.dataset.world, story: null });
      });
    });
  }

  function applyPendingFocus() {
    if (!pendingFocus) return;
    const target = document.querySelector(pendingFocus.selector);
    pendingFocus = null;
    if (target && typeof target.focus === 'function') {
      target.focus({ preventScroll: true });
      const reveal = () => {
        const { top, bottom } = target.getBoundingClientRect();
        if (document.activeElement === target && (top < 0 || bottom > window.innerHeight)) target.scrollIntoView({ block: 'center' });
      };
      reveal();
      // After Back, the browser restores its own scroll position a little later and may push the control out again.
      requestAnimationFrame(() => requestAnimationFrame(reveal));
    }
  }

  function render(state) {
    const isEntrance = state.view === 'entrance';
    const isLab = state.view === 'lab';
    const isCamera = state.view === 'camera';
    const isTry = isLab || isCamera;
    entranceEl.hidden = !isEntrance;
    workspaceEl.hidden = isEntrance;
    labHost.hidden = !isLab;
    cameraEl.hidden = !isCamera;
    if (!isLab) labController.hide();
    if (!isTry) labRailToggle.setAttribute('aria-expanded', 'false');
    for (const [entry, current] of [[labEntry, isLab], [cameraEntry, isCamera]]) {
      if (current) entry.setAttribute('aria-current', 'page');
      else entry.removeAttribute('aria-current');
    }
    document.body.dataset.view = isTry ? 'lab' : state.view;
    document.body.dataset.depth = isEntrance || isTry ? '' : state.depth;
    document.body.dataset.story = isEntrance || isTry || state.story === null ? '' : String(state.story);
    if (isTry && (!storyNavEl.hasChildNodes() || storyNavEl.querySelector('[aria-current]') || partNavEl.querySelector('[aria-current]'))) {
      renderStoryRail({ ...state, story: null, cap: null });
    }

    if (isCamera) {
      renderCameraSwap(cameraEl, state, {
        onBackToCompare() {
          pendingFocus = { selector: '#compare-title' };
          store.setState({ view: 'workspace', cap: 'camera', depth: 'compare', section: null });
        },
        onInputChange(input) {
          if (input === state.input) return;
          pendingFocus = { selector: `.cam-source-btn[data-input="${input}"]` };
          store.setState({ input, outcome: input === 'cabin' ? 'ok' : state.outcome });
        },
        onOutcomeChange(outcome) {
          pendingFocus = { selector: '.cam-outcome-btn' };
          store.setState({ outcome });
        },
      });
      applyPendingFocus();
      return;
    }

    if (isEntrance) {
      renderEntrance(entranceEl, {
        onEnterWorld(worldId) {
          mapSelectionRevealed = false;
          pendingFocus = { selector: `#worlds-nav [data-world="${worldId}"]` };
          store.setState({ view: 'workspace', world: worldId, cap: 'camera', depth: 'app', story: null });
        },
      });
      applyPendingFocus();
      return;
    }
    if (isLab) {
      labController.render(state);
      applyPendingFocus();
      return;
    }

    if (state.story !== null) {
      lastStoryId = state.story;
    }

    renderStoryRail(state);
    renderWorldSwitcher(state);

    const activeStep = state.story !== null ? STORY_SCENES[state.story] : null;
    const cap = getCapability(state.cap);
    storyTitleEl.textContent = activeStep
      ? activeStep.title
      : `${cap.name} · ${WORLD_META[state.world].name}`;
    storyLeadEl.textContent = activeStep ? '' : cap.question;

    if (storySceneHostEl) {
      if (activeStep) {
        storySceneHostEl.hidden = false;
        renderStoryScene(storySceneHostEl, activeStep, {
          nextLabel: STORY_SCENES[activeStep.id + 1]?.short,
          onNext() {
            const step = STORY_SCENES[activeStep.id + 1];
            pendingFocus = { selector: '#story-title' };
            store.setState({ story: step.id, world: step.world, cap: step.cap, depth: 'app' });
            window.scrollTo(0, 0);
          },
          onOpenCompare(capId, worldId) {
            pendingFocus = { selector: '#compare-title' };
            store.setState({ world: worldId, cap: capId, depth: 'compare' });
          },
          onOpenApp(worldId, triggerEl) {
            appController.openModal(worldId, triggerEl);
          },
        });
      } else if (lastStoryId !== null && STORY_SCENES[lastStoryId]) {
        const resumeStep = STORY_SCENES[lastStoryId];
        storySceneHostEl.hidden = false;
        storySceneHostEl.innerHTML = `
          <div class="story-resume-bar">
            
            <button type="button" class="story-resume-btn" data-action="resume-story">← Back to scene ${resumeStep.id + 1}: ${escapeHtml(resumeStep.short)}</button>
          </div>
        `;
        storySceneHostEl.querySelector('[data-action="resume-story"]')?.addEventListener('click', () => {
          mapSelectionRevealed = true;
          pendingFocus = { selector: `#story-nav [data-story="${resumeStep.id}"]` };
          store.setState({
            view: 'workspace',
            story: resumeStep.id,
            world: resumeStep.world,
            cap: resumeStep.cap,
            depth: 'app',
          });
        });
      } else {
        storySceneHostEl.hidden = true;
        storySceneHostEl.innerHTML = '';
      }
    }

    renderCurrentMap(state);

    appController.renderPreview(state.world);

    renderInspector(inspectorHostEl, state, {
      onDepthChange(depthId) {
        pendingFocus = {
          selector:
            depthId === 'compare'
              ? '#compare-title'
              : `.depth-tab[data-depth="${shownDepth === 'compare' ? 'compare' : depthId}"]`,
        };
        store.setState({ depth: depthId, section: null, pair: null });
      },
      onSectionChange(sectionId) {
        const nextSec = sectionId === 'overview' ? null : sectionId;
        pendingFocus = { selector: `.cmp-depth-btn[data-section="${sectionId}"]` };
        if (state.section === nextSec) {
          const target = nextSec ? document.getElementById(`cmp-section-${nextSec}`) : document.getElementById('cmp-overview');
          if (target) target.scrollIntoView({ block: 'start' });
          return;
        }
        store.setState({ section: nextSec });
        requestAnimationFrame(() => {
          const target = nextSec ? document.getElementById(`cmp-section-${nextSec}`) : document.getElementById('cmp-overview');
          if (target) target.scrollIntoView({ block: 'start' });
        });
      },
      onPairChange(pair) {
        pendingFocus = { selector: `.phone-world-btn[data-world="${state.world}"]` };
        store.setState({ pair });
      },
      onPhoneWorldToggle(worldId) {
        const currentPair = state.pair ? state.pair.split('-') : null;
        let nextPair;
        if (!currentPair) {
          // Focus a 2-world pair: active world + tapped world (or next world if same)
          const other = worldId === state.world ? WORLDS[(WORLDS.indexOf(worldId) + 1) % 3] : state.world;
          const ordered = WORLDS.filter((w) => w === worldId || w === other);
          nextPair = ordered.join('-');
        } else if (currentPair.includes(worldId)) {
          // Tapping one of the two already-selected worlds makes it the active world
          pendingFocus = { selector: `.phone-world-btn[data-world="${worldId}"]` };
          store.setState({ world: worldId });
          return;
        } else {
          // 1-tap swap: replace the non-active world in the pair with the tapped world
          const keep = currentPair.includes(state.world) ? state.world : currentPair[0];
          const ordered = WORLDS.filter((w) => w === keep || w === worldId);
          nextPair = ordered.join('-');
        }
        pendingFocus = { selector: `.phone-world-btn[data-world="${worldId}"]` };
        store.setState({ world: worldId, pair: nextPair });
      },
      onOpenCameraSwap() {
        pendingFocus = { selector: '#camera-title' };
        store.setState({ view: 'camera', input: 'replay', outcome: 'ok' });
      },
    });

    const curIdx = state.story !== null ? state.story : 0;
    const prevIdx = (curIdx + STORY_SCENES.length - 1) % STORY_SCENES.length;
    const nextIdx = (curIdx + 1) % STORY_SCENES.length;
    prevBtn.textContent = `← 0${prevIdx + 1} ${STORY_SCENES[prevIdx].short}`;
    prevBtn.dataset.targetStory = String(prevIdx);
    nextBtn.textContent = `0${nextIdx + 1} ${STORY_SCENES[nextIdx].short} →`;
    nextBtn.dataset.targetStory = String(nextIdx);

    // The comparison replaces the map, so entering it starts at the top and leaving it returns to the inspector.
    const movedLayout = shownDepth !== null && (shownDepth === 'compare') !== (state.depth === 'compare');
    shownDepth = state.depth;
    if (movedLayout) {
      if (state.depth === 'compare') window.scrollTo(0, 0);
      else inspectorHostEl.scrollIntoView({ block: 'nearest' });
    }

    // On narrow screens both lists scroll sideways. Keep the current entry in sight.
    for (const list of [storyNavEl, partNavEl]) {
      const current = list.querySelector('[aria-current]');
      if (current && list.scrollWidth > list.clientWidth) list.scrollLeft = current.offsetLeft - list.offsetLeft - 16;
    }

    applyPendingFocus();
  }

  prevBtn.addEventListener('click', () => {
    const idx = Number(prevBtn.dataset.targetStory || 0);
    const step = STORY_SCENES[idx];
    mapSelectionRevealed = true;
    lastStoryId = idx;
    pendingFocus = { selector: '#story-prev' };
    store.setState({ story: idx, world: step.world, cap: step.cap, depth: 'app' });
  });

  nextBtn.addEventListener('click', () => {
    const idx = Number(nextBtn.dataset.targetStory || 0);
    const step = STORY_SCENES[idx];
    mapSelectionRevealed = true;
    lastStoryId = idx;
    pendingFocus = { selector: '#story-next' };
    store.setState({ story: idx, world: step.world, cap: step.cap, depth: 'app' });
  });

  backToEntranceBtn.addEventListener('click', () => {
    pendingFocus = { selector: '.entrance-world' };
    store.setState({ view: 'entrance' });
  });

  const labDefault = resolveLab();
  labRailToggle.addEventListener('click', () => {
    labRailToggle.setAttribute('aria-expanded', String(labRailToggle.getAttribute('aria-expanded') === 'false'));
  });
  labEntry.href = serializeStateToHash({ view: 'lab', change: labDefault.experiment.id, step: labDefault.step.id });
  document.addEventListener('click', event => {
    const entry = event.target.closest('[data-go], .lab-entry');
    if (!entry || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = parseStateFromLocation(new URL(entry.href, window.location.href));
    appController.closeModal();
    if (target.view === 'lab') pendingFocus = { selector: '#lab-title' };
    else if (target.depth === 'compare') pendingFocus = { selector: '#compare-title' };
    else if (target.view === 'camera') pendingFocus = { selector: '#camera-title' };
    else if (target.story !== null) {
      mapSelectionRevealed = true;
      lastStoryId = target.story;
      pendingFocus = { selector: '#story-title' };
    }
    store.setState(target);
    window.scrollTo(0, 0);
  });

  window.addEventListener('popstate', () => {
    const restored = parseStateFromLocation(window.location);
    const current = store.getState();
    appController.closeModal();
    if (restored.view === 'entrance') {
      pendingFocus = { selector: '.entrance-world' };
    } else if (restored.view === 'lab') {
      if (current.view !== 'lab') pendingFocus = { selector: '#lab-title' };
    } else if (restored.view === 'camera') {
      pendingFocus = { selector: current.view === 'camera' && current.input === restored.input && document.activeElement?.matches('.cam-outcome-btn')
        ? '.cam-outcome-btn'
        : `.cam-source-btn[data-input="${restored.input}"]` };
    } else if (restored.depth === 'compare') {
      pendingFocus = {
        selector: restored.section
          ? `.cmp-depth-btn[data-section="${restored.section}"]`
          : '#compare-title',
      };
    } else if (restored.story !== null) {
      pendingFocus = { selector: `#story-nav [data-story="${restored.story}"]` };
    } else if (restored.world !== current.world) {
      pendingFocus = { selector: `#worlds-nav [data-world="${restored.world}"]` };
    } else if (restored.cap === current.cap && restored.depth !== current.depth) {
      pendingFocus = { selector: `.depth-tab[data-depth="${restored.depth}"]` };
    } else if (restored.cap === current.cap && restored.map !== current.map) {
      pendingFocus = {
        selector: restored.map === 'resources'
          ? '[data-map-view="resources"]'
          : current.map === 'resources'
            ? '[data-map-view="needs"]'
            : '[data-action="toggle-map-mode"]',
      };
    } else {
      pendingFocus = { selector: `.map-node[data-cap="${restored.cap}"]` };
    }
    store.setState(restored, { silentUrl: true });
  });

  window.addEventListener('hashchange', () => {
    const restored = parseStateFromLocation(window.location);
    if (restored.cap !== 'camera' || restored.story !== null) {
      mapSelectionRevealed = true;
    }
    store.setState(restored, { silentUrl: true });
  });

  bindFolds(document.body);
  // The three drawings travel between the entrance and the workspace, so the visitor sees them become the navigation.
  let shownView = initial.view;
  let rendered = null;
  store.subscribe((state) => {
    const viewChanged = state.view !== shownView;
    const entranceTransition = (state.view === 'entrance') !== (shownView === 'entrance');
    shownView = state.view;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!entranceTransition || still || !document.startViewTransition) {
      rendered = state;
      render(state);
      if (viewChanged) window.scrollTo(0, 0);
      return;
    }
    const transition = document.startViewTransition(() => {
      // A quick Back and Forward queues several callbacks. Only the latest state may draw, once.
      const latest = store.getState();
      if (latest === rendered) return;
      rendered = latest;
      render(latest);
      window.scrollTo(0, 0);
    });
    transition.ready.catch(() => {});
  });
  render(store.getState());
}

boot();
