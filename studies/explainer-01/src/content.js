import { capabilities, commit, excerpts, lenses } from '../content.generated.js';

export const COMMIT = commit;

export const WORLD_META = {
  birthday: {
    id: 'birthday',
    name: 'Birthday',
    shortCaption: 'Laptop · 1 camera · 1 family',
    question: 'Leni wants to keep a picture and take home a print.',
    appStyle: 'physical',
    appMode: 'birthday',
    appLabel: 'Birthday app',
    appHint: 'Press Auslösen and then Speichern. Albums stay separate per world.',
  },
  festival: {
    id: 'festival',
    name: 'Festival',
    shortCaption: '4 visitor booths + 1 artist camera',
    question: 'Five stations share an album, pickup tickets, printing and a public stage.',
    appStyle: 'world',
    appMode: 'festival',
    appLabel: 'Festival app',
    appHint: 'Choose booth E on the map, take a photo and open the album.',
  },
  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    shortCaption: '3 venues · Independent teams',
    question: 'Music, sport and retail teams launch different events without rebuilding every integration.',
    appStyle: 'instrument',
    appMode: 'campaign',
    appLabel: 'Enterprise app',
    appHint: 'Choose a location and open Zentrale to compare totals.',
  },
};

export const PRESENCE_META = {
  operational: { symbol: '■', label: 'Operational', cls: 'status-operational' },
  simulated: { symbol: '◧', label: 'Simulated', cls: 'status-simulated' },
  proposed: { symbol: '◇', label: 'Proposed', cls: 'status-proposed' },
  manual: { symbol: '○', label: 'Manual', cls: 'status-manual' },
  absent: { symbol: '×', label: 'Not in this world', cls: 'status-absent' },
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
  'shared-core': { symbol: '≈', label: 'Shared core', explain: 'One function serves several worlds, with different rules or wiring around it.' },
  changed: { symbol: '≠', label: 'No single shared path', explain: 'These worlds take different routes through the code. This is what each route starts from.' },
  unverified: { symbol: '?', label: 'Not verified', explain: 'Nobody has shown that these worlds share this code.' },
};

export const DEPTH_TABS = [
  { id: 'app', question: 'What does the app ask for?', shortLabel: 'App code' },
  { id: 'effect', question: 'What supplies it here?', shortLabel: 'Effect' },
  { id: 'alchemy', question: 'What must exist first?', shortLabel: 'Alchemy' },
  { id: 'evidence', question: 'What actually ran?', shortLabel: 'Evidence' },
  { id: 'compare', question: 'Compare all three', shortLabel: 'Compare all three', isCompare: true },
];

// Fixed spatial positions across all three worlds (percentages in the 4-col drafting grid)
export const MAP_POSITIONS = {
  camera: { x: 12.5, y: 26, col: 0, row: 0 },
  identity: { x: 12.5, y: 76, col: 0, row: 1 },
  storage: { x: 37.5, y: 26, col: 1, row: 0 },
  processing: { x: 37.5, y: 76, col: 1, row: 1 },
  coordination: { x: 62.5, y: 26, col: 2, row: 0 },
  moderation: { x: 62.5, y: 76, col: 2, row: 1 },
  printing: { x: 87.5, y: 17, col: 3, row: 0 },
  pickup: { x: 87.5, y: 50, col: 3, row: 1 },
  display: { x: 87.5, y: 83, col: 3, row: 2 },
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

export const STORY_STEPS = [
  {
    id: 0,
    short: 'Keep a photo',
    world: 'birthday',
    cap: 'storage',
    title: 'Keep the birthday photos',
    lead: 'Leni wants to open her album tomorrow. Where should the original bytes live?',
  },
  {
    id: 1,
    short: 'Change camera',
    world: 'festival',
    cap: 'camera',
    title: 'Replace the webcam',
    lead: 'Four visitor cabins and an artist camera replace the laptop. Which lines of code must know the difference?',
  },
  {
    id: 2,
    short: 'Add printing',
    world: 'festival',
    cap: 'printing',
    title: 'Print without stopping the booth',
    lead: 'A visitor asks for a print. Queuing an order, provisioning a spool and completing a job are separate steps.',
  },
  {
    id: 3,
    short: 'Visitor pickup',
    world: 'festival',
    cap: 'pickup',
    title: 'Give each visitor a ticket',
    lead: 'Guests share a booth. Each guest needs to collect only their own photo without browsing the event album.',
  },
  {
    id: 4,
    short: 'Stage approval',
    world: 'festival',
    cap: 'moderation',
    title: 'Decide what appears on stage',
    lead: 'An artist agrees to a photo. Storage cannot decide who sees it — a moderator and policy do.',
  },
  {
    id: 5,
    short: 'After the festival',
    world: 'festival',
    cap: 'identity',
    title: 'What survives when booths go offline?',
    lead: 'Stopping intake, revoking pickup tickets and retaining original files are three separate decisions.',
  },
  {
    id: 6,
    short: 'Roll out events',
    world: 'enterprise',
    cap: 'coordination',
    title: 'Assemble a different campaign',
    lead: 'Music needs stage approval, sport adds scoring rules and retail wants a print. Show what is composed versus new.',
  },
];

// Short names for the map and column heads. The full wording and the status live in content/<id>.json.
const MAP_LABELS = {
  camera: { birthday: ['Laptop webcam', '1'], festival: ['4 booths + 1 artist', '5'], enterprise: ['Venue profiles', '3'] },
  identity: { birthday: ['One booth', '1'], festival: ['Stations A–E', '5'], enterprise: ['Event keys', '3'] },
  storage: { birthday: ['Browser album', '1'], festival: ['One shared album', '1'], enterprise: ['Separate albums', '3'] },
  processing: { birthday: ['Framed copy', '1'], festival: ['Artist thumbnail', '1'], enterprise: ['Event branding', '–'] },
  printing: { birthday: ['Print dialog', '1'], festival: ['Print desk', '1'], enterprise: ['Retail queue', '–'] },
  pickup: { birthday: ['Direct download', '1'], festival: ['Private ticket', '1'], enterprise: ['Remote pickup', '–'] },
  display: { birthday: ['Family wall', '1'], festival: ['Stage screen', '1'], enterprise: ['Central overview', '1'] },
  moderation: { birthday: ['Host approves', '1'], festival: ['Stage operator', '1'], enterprise: ['Local approval', '3'] },
  coordination: { birthday: ['1 station', '1'], festival: ['5 stations admitted', '5'], enterprise: ['Regional rollout', '–'] },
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
