import { lab } from '../content.generated.js';
import { STORY_SCENES } from './story.js';

export const WORLDS = ['birthday', 'festival', 'enterprise'];

export const CAPABILITIES = [
  'camera',
  'identity',
  'storage',
  'processing',
  'printing',
  'pickup',
  'display',
  'moderation',
  'coordination',
];

export const DEPTHS = ['app', 'effect', 'alchemy', 'evidence', 'compare'];
export const LAB_PANELS = ['roles', 'plan', 'simpler', 'repeat'];

export const COMPARE_SECTIONS = ['overview', 'app', 'effect', 'alchemy', 'tested', 'worth'];

export const COMPARE_PAIRS = ['birthday-festival', 'festival-enterprise', 'birthday-enterprise'];

export const CAMERA_INPUTS = ['replay', 'webcam', 'generated', 'cabin'];

export const CAMERA_OUTCOMES = ['ok', 'fail'];

export const DEFAULT_STATE = {
  view: 'entrance',
  world: 'birthday',
  cap: 'camera',
  depth: 'app',
  map: 'focused',
  pick: false,
  story: null,
  section: null,
  pair: null,
  input: 'replay',
  outcome: 'ok',
};

function valid(list, value, fallback) {
  return list.includes(value) ? value : fallback;
}

export function resolveLab(change, stepId) {
  const experiment = lab.experiments.find(item => item.id === change) ?? lab.experiments[0];
  const step = experiment.steps.find(item => item.id === stepId)
    ?? experiment.steps.find(item => item.id === experiment.initial);
  return { experiment, step };
}

function labTokens(value, allowed) {
  return [...new Set((value ?? '').split(',').filter(token => token && allowed(token)))].join(',');
}

export function parseStateFromLocation(loc = window.location) {
  const hashRaw = (loc.hash || '').replace(/^#/, '');
  const searchRaw = (loc.search || '').replace(/^\?/, '');
  const raw = hashRaw || searchRaw;
  if (!raw) return { ...DEFAULT_STATE };

  const params = new URLSearchParams(raw);
  const hasWorkspaceParam =
    params.has('world') ||
    params.has('cap') ||
    params.has('depth') ||
    params.has('story') ||
    params.has('map') ||
    params.has('section') ||
    params.has('pair');

  const viewParam = params.get('view');
  const view =
    ['entrance', 'workspace', 'lab', 'camera'].includes(viewParam)
      ? viewParam
      : params.has('input')
        ? 'camera'
        : hasWorkspaceParam
          ? 'workspace'
          : 'entrance';

  const storyRaw = params.get('story');
  const storyNum = storyRaw !== null && storyRaw !== '' ? Number(storyRaw) : null;
  const story =
    Number.isInteger(storyNum) && storyNum >= 0 && storyNum <= 6 ? storyNum : null;

  const { experiment, step } = resolveLab(params.get('change'), params.get('step'));
  const sectionParam = params.get('section');
  const section = COMPARE_SECTIONS.includes(sectionParam) && sectionParam !== 'overview' ? sectionParam : null;

  const pairParam = params.get('pair');
  const pair = COMPARE_PAIRS.includes(pairParam) ? pairParam : null;

  const input = valid(CAMERA_INPUTS, params.get('input'), DEFAULT_STATE.input);
  const outcome = input === 'cabin' ? 'ok' : valid(CAMERA_OUTCOMES, params.get('outcome'), DEFAULT_STATE.outcome);

  const capAsked = valid(CAPABILITIES, params.get('cap'), DEFAULT_STATE.cap) !== DEFAULT_STATE.cap;
  return {
    view,
    // Is a part selected, or is the map at rest? Naming a part in the address selects it.
    pick: params.has('pick') ? params.get('pick') === '1' : capAsked,
    // A scene belongs to one world and one part, whatever else the address says.
    world: story !== null ? STORY_SCENES[story].world : valid(WORLDS, params.get('world'), DEFAULT_STATE.world),
    cap: story !== null && !params.has('cap') ? STORY_SCENES[story].cap : valid(CAPABILITIES, params.get('cap'), DEFAULT_STATE.cap),
    depth: valid(DEPTHS, params.get('depth'), DEFAULT_STATE.depth),
    map: valid(['focused', 'full', 'resources'], params.get('map'), 'focused'),
    story,
    change: experiment.id,
    step: step.id,
    labPanels: labTokens(params.get('open'), token => LAB_PANELS.includes(token)),
    labSources: labTokens(params.get('source'), token => /^[a-z-]+$/.test(token)),
    section,
    pair,
    input,
    outcome,
  };
}

export function serializeStateToHash(state) {
  if (state.view === 'entrance') {
    return '#view=entrance';
  }
  if (state.view === 'camera') {
    const params = new URLSearchParams();
    params.set('view', 'camera');
    params.set('input', valid(CAMERA_INPUTS, state.input, 'replay'));
    if (state.input !== 'cabin' && state.outcome === 'fail') params.set('outcome', 'fail');
    return '#' + params.toString();
  }
  const params = new URLSearchParams();
  if (state.view === 'lab') {
    const { experiment, step } = resolveLab(state.change, state.step);
    params.set('view', 'lab');
    params.set('change', experiment.id);
    params.set('step', step.id);
    if (state.labPanels) params.set('open', state.labPanels);
    if (state.labSources) params.set('source', state.labSources);
    return '#' + params.toString();
  }
  params.set('view', 'workspace');
  params.set('world', state.world);
  params.set('cap', state.cap);
  params.set('depth', state.depth);
  if (state.map === 'full' || state.map === 'resources') params.set('map', state.map);
  if (state.story !== null) params.set('story', String(state.story));
  else if (state.pick !== (state.cap !== DEFAULT_STATE.cap)) params.set('pick', state.pick ? '1' : '0');
  if (state.depth === 'compare') {
    if (state.section && state.section !== 'overview') params.set('section', state.section);
    if (state.pair) params.set('pair', state.pair);
  }
  return '#' + params.toString();
}

export function createStore(initialState) {
  let state = { ...DEFAULT_STATE, ...initialState };
  const listeners = new Set();

  function getState() {
    return state;
  }

  function setState(patch, options = {}) {
    const next = { ...state, ...patch };
    const changed = Object.keys(next).some((k) => next[k] !== state[k]);
    if (!changed) return;
    state = next;
    const hash = serializeStateToHash(state);
    if (!options.silentUrl && typeof window !== 'undefined' && window.location.hash !== hash) {
      if (options.replace) {
        window.history.replaceState(state, '', hash);
      } else {
        window.history.pushState(state, '', hash);
      }
    }
    for (const fn of listeners) fn(state, options);
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return { getState, setState, subscribe };
}
