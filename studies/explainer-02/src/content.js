import { capabilities, commit, excerpts, lenses, resources } from '../content.generated.js';

export const COMMIT = commit;
export const RESOURCES = resources;

export const WORLD_META = {
  birthday: {
    id: 'birthday',
    name: 'Birthday',
    shortCaption: 'One booth, one family',
    question: 'Can Leni keep her picture and take a print home?',
    appStyle: 'physical',
    appMode: 'birthday',
    appLabel: 'Birthday app',
    appHint: 'Press Auslösen and then Speichern. Albums stay separate per world.',
  },
  festival: {
    id: 'festival',
    name: 'Festival',
    shortCaption: 'Four guest booths, one for artists',
    question: 'Can hundreds of guests each find only their own?',
    appStyle: 'world',
    appMode: 'festival',
    appLabel: 'Festival app',
    appHint: 'Choose booth E on the map, take a photo and open the album.',
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    shortCaption: 'Three venues, independent teams',
    question: 'Can three teams each avoid starting from zero?',
    appStyle: 'instrument',
    appMode: 'campaign',
    appLabel: 'Enterprise app',
    appHint: 'Choose a location and open Zentrale to compare totals.',
  },
};

export const PRESENCE_META = {
  operational: { symbol: '■', label: 'Working', cls: 'status-operational', built: true },
  simulated: { symbol: '◧', label: 'Simulated', cls: 'status-simulated', built: false },
  proposed: { symbol: '◇', label: 'Proposed', cls: 'status-proposed', built: false },
  manual: { symbol: '○', label: 'Manual', cls: 'status-manual', built: false },
  absent: { symbol: '×', label: 'Not in this world', cls: 'status-absent', built: false },
};

export const PROOF_KIND_META = {
  'live-local': { symbol: '■', label: 'Live local code' },
  recorded: { symbol: '●', label: 'Recorded local run' },
  simulation: { symbol: '◧', label: 'Simulation' },
  proposal: { symbol: '◇', label: 'Proposal only' },
  none: { symbol: '×', label: 'No proof yet' },
};

export const SHARED_STATUS_META = {
  shared: { symbol: '＝', label: 'Shared source', explain: 'The same lines run in every world. They appear once, here.' },
  'shared-core': { symbol: '≈', label: 'Shared core', explain: 'A shared function with different wiring or rules around it. Where a world takes its own route, the notes say so.' },
  changed: { symbol: '≠', label: 'No single shared path', explain: 'These worlds take different routes through the code. This is what each route starts from.' },
  unverified: { symbol: '?', label: 'Not verified', explain: 'Nobody has shown that these worlds share this code.' },
};

export const DEPTH_TABS = [
  { id: 'app', question: 'What does the app ask for?', shortLabel: 'App code' },
  { id: 'effect', question: 'What supplies it here?', shortLabel: 'Supplied by' },
  { id: 'alchemy', question: 'What must exist first?', shortLabel: 'Alchemy' },
  { id: 'evidence', question: 'What actually ran?', shortLabel: 'Evidence' },
  { id: 'compare', question: 'Compare all three', shortLabel: 'Compare all three', isCompare: true },
];

// Top-anchored row positions (y = top of node figure) so figures stay pixel-identical across all worlds
// while node bottoms hug actual text cleanly.
export const MAP_POSITIONS = {
  camera: { x: 9.5, y: 7, col: 0, row: 0 },
  storage: { x: 29.75, y: 7, col: 1, row: 0 },
  processing: { x: 50, y: 7, col: 2, row: 0 },
  coordination: { x: 70.25, y: 7, col: 3, row: 0 },
  printing: { x: 90.5, y: 7, col: 4, row: 0 },
  identity: { x: 9.5, y: 60, col: 0, row: 1 },
  moderation: { x: 50, y: 60, col: 2, row: 1 },
  display: { x: 70.25, y: 60, col: 3, row: 1 },
  pickup: { x: 90.5, y: 60, col: 4, row: 1 },
};

export const MAP_EDGES = [
  { from: 'camera', to: 'storage', label: 'Capture', main: true },
  { from: 'storage', to: 'processing', label: 'Save', main: true },
  { from: 'processing', to: 'coordination', label: 'Process', main: true },
  { from: 'coordination', to: 'pickup', label: 'Deliver', main: true, worlds: ['festival', 'enterprise'] },
  { from: 'coordination', to: 'printing', label: 'Deliver', main: true, worlds: ['birthday'] },
  { from: 'identity', to: 'camera', label: 'Station ID', main: false },
  { from: 'coordination', to: 'printing', label: 'Print job', main: false, worlds: ['festival', 'enterprise'] },
  { from: 'coordination', to: 'pickup', label: 'Claim ticket', main: false, worlds: ['birthday'] },
  { from: 'processing', to: 'moderation', label: 'Review copy', main: false },
  { from: 'moderation', to: 'display', label: 'Approved feed', main: false },
];

// Short names for the map and column heads. The full wording and the status live in content/<id>.json.
const MAP_LABELS = {
  camera: { birthday: ['Laptop webcam or replay', '1'], festival: ['4 booths + 1 artist', '5'], enterprise: ['3 venue profiles', '3'] },
  identity: { birthday: ['One booth', '1'], festival: ['Stations A–E', '5'], enterprise: ['3 event keys', '3'] },
  storage: { birthday: ['Browser album', '1'], festival: ['One shared album', '1'], enterprise: ['3 scoped albums', '3'] },
  processing: { birthday: ['Framed copy', '1'], festival: ['Artist thumbnail', '1'], enterprise: ['Output recipes', '–'] },
  printing: { birthday: ['Print dialog', '1'], festival: ['Rehearsal print desk', '1'], enterprise: ['Retail queue', '–'] },
  pickup: { birthday: ['Direct download', '1'], festival: ['Private ticket', '1'], enterprise: ['Remote pickup', '–'] },
  display: { birthday: ['Family wall', '1'], festival: ['Stage screen', '1'], enterprise: ['Central overview', '3'] },
  moderation: { birthday: ['Host approves', '1'], festival: ['Stage operator', '1'], enterprise: ['Local approval', '3'] },
  coordination: { birthday: ['1 admitted station', '1'], festival: ['5 admitted stations', '5'], enterprise: ['Regional rollout', '–'] },
};

export function mapLabel(capId, worldId) {
  const [name, count] = MAP_LABELS[capId][worldId];
  return { name, count };
}

export const getCapability = (id) => capabilities[id];
export const getLens = (id) => lenses[id] ?? null;
export const getExcerpt = (id) => excerpts[id];

export function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Turns the shared app document into the one for this world.
export function fillEmbeddedApp(html, worldId) {
  const meta = WORLD_META[worldId];
  return html
    .replaceAll('STYLEHERE', meta.appStyle)
    .replaceAll('MODEHERE', meta.appMode)
    .replaceAll('WORLDKEYHERE', `frame04-${worldId}`)
    .replaceAll('WORLDIDHERE', worldId);
}

// Parts whose supplier really is an Effect service, provided as a Layer. The others vary through ordinary code.
const EFFECT_PARTS = ['camera', 'identity', 'storage', 'processing'];
export const suppliedByEffect = (id) => EFFECT_PARTS.includes(id);
