import { WORLDS } from './state.js';
import {
  PRESENCE_META,
  PROOF_KIND_META,
  SHARED_STATUS_META,
  WORLD_META,
  escapeHtml,
  getExcerpt,
  getLens,
  mapLabel,
  suppliedByEffect,
} from './content.js';
import { renderExcerpt, renderListing, sourceLink } from './render-code.js';

const ROWS = {
  requirement: { key: 'requirement', question: 'What does the app ask for?', term: 'Requirement' },
  binding: { key: 'binding', question: 'What supplies it?', term: 'Binding' },
  resource: { key: 'resource', question: 'What must exist first?', term: 'Resource · Alchemy' },
  behaviour: { key: 'behaviour', question: 'What happens then?', term: 'Behaviour' },
  proof: { key: 'proof', question: 'How do we know?', term: 'Proof' },
};

export const COMPARE_DEPTH_BAR = [
  { id: 'overview', label: 'Overview' },
  { id: 'app', label: 'The app’s code' },
  { id: 'effect', label: 'What supplies it' },
  { id: 'alchemy', label: 'What must exist (Alchemy)' },
  { id: 'tested', label: 'What was tested' },
  { id: 'worth', label: 'Is it worth it?' },
];

const VERDICT = [
  ['same', 'What stayed the same'],
  ['changed', 'What changed'],
  ['easier', 'What got easier'],
  ['moved', 'Where the work moved'],
  ['remains', 'What remains hard'],
  ['simpler', 'When something simpler is enough'],
];

const presenceOf = (world) => PRESENCE_META[world.presence];

function worldLabel(worldId) {
  return `<span class="cell-world">${WORLD_META[worldId].name}</span>`;
}

function fragment({ excerpt, line, text }) {
  const { path } = getExcerpt(excerpt);
  return `<div class="fragment"><code>${escapeHtml(text)}</code>${sourceLink(path, line, line, `line ${line}`)}</div>`;
}

function missingBox({ title, text }) {
  return `<div class="missing"><span class="missing-tag">× Not written yet</span><strong>${escapeHtml(title)}</strong><p>${escapeHtml(text)}</p></div>`;
}

function moreAbout(text, ids, label = 'Detail and source') {
  if (!text && !ids.length) return '';
  return `<details class="more"><summary>${label}</summary>${text ? `<p>${escapeHtml(text)}</p>` : ''}${ids.map(renderExcerpt).join('')}</details>`;
}

const quoted = (cell) => JSON.stringify([cell.fragments ?? null, cell.code ?? null]);

function sameCodeAs(cells, worldId) {
  const own = quoted(cells[worldId]);
  if (own === '[null,null]') return null;
  return WORLDS.slice(0, WORLDS.indexOf(worldId)).find((id) => quoted(cells[id]) === own) ?? null;
}

function lensCell(cell, detail, twin) {
  if (twin) {
    return `
      <p class="say">${escapeHtml(cell.say)}</p>
      <p class="same-code">＝ Same code as ${WORLD_META[twin].name}</p>
      ${cell.missing ? missingBox(cell.missing) : ''}
      ${moreAbout(detail.text, detail.excerpts)}`;
  }
  return `
    <p class="say">${escapeHtml(cell.say)}</p>
    ${(cell.fragments ?? []).map(fragment).join('')}
    ${cell.code ? renderListing([cell.code.excerpt], { lines: cell.code.lines, focus: cell.code.focus }) : ''}
    ${cell.missing ? missingBox(cell.missing) : ''}
    ${moreAbout(detail.text, detail.excerpts)}`;
}

function plainCell(detail, sharedIds, presence) {
  const own = detail.excerpts.filter((id) => !sharedIds.has(id));
  const onlyShared = detail.excerpts.length > 0 && own.length === 0;
  return `
    <p class="say">${escapeHtml(detail.text)}</p>
    ${own.length ? renderListing([own[0]]) : ''}
    ${onlyShared ? '<p class="see-above">↑ Uses the shared source above</p>' : ''}
    ${!own.length && !onlyShared && presence === 'proposed' ? '<p class="see-above">◇ No code in this repository</p>' : ''}
    ${own.length > 1 ? moreAbout('', own.slice(1), `${own.length - 1} more ${own.length === 2 ? 'source' : 'sources'}`) : ''}`;
}

function proofCell(proof) {
  const kind = PROOF_KIND_META[proof.kind];
  return `
    <p class="proof-kind">${kind.symbol} ${kind.label}</p>
    <p class="proof-text">${escapeHtml(proof.text)}</p>
    <ul class="proof-links">${proof.links.map((link) => `<li>${sourceLink(link.path, null, null, link.label)}</li>`).join('')}</ul>`;
}

function renderRow(row, cap, lens, sharedIds, activeWorld, pairWorlds) {
  const spec = lens?.rows[row.key];
  const head = `<header class="cmp-row-head"><h3>${row.question}</h3><small>${row.term}</small></header>`;
  if (spec?.same) {
    return `
      <section class="cmp-row is-same" data-row="${row.key}">
        ${head}
        <div class="same-cell">
          <span class="same-tag">${spec.same.none ? '○ None in all three' : '＝ Same in all three'}</span>
          <p class="say">${escapeHtml(spec.same.say)}</p>
          ${spec.same.seeAbove ? `<p class="see-above">↑ ${escapeHtml(spec.same.seeAbove)}, shown above</p>` : ''}
          <details class="more"><summary>What each world adds</summary>
            <div class="cmp-grid">${WORLDS.map((id) => `<div class="cmp-cell${pairWorlds && !pairWorlds.includes(id) ? ' is-pair-hidden' : ''}" data-world="${id}">${worldLabel(id)}<p>${escapeHtml(cap.worlds[id][row.key].text)}</p>${cap.worlds[id][row.key].excerpts.filter((ex) => !sharedIds.has(ex)).map(renderExcerpt).join('')}</div>`).join('')}</div>
          </details>
        </div>
      </section>`;
  }
  const cells = WORLDS.map((id) => {
    const world = cap.worlds[id];
    const body =
      row.key === 'proof'
        ? proofCell(world.proof)
        : spec
          ? lensCell(spec[id], world[row.key], sameCodeAs(spec, id))
          : plainCell(world[row.key], sharedIds, world.presence);
    const hiddenByPair = pairWorlds && !pairWorlds.includes(id);
    return `<div class="cmp-cell${id === activeWorld ? ' is-active' : ''}${hiddenByPair ? ' is-pair-hidden' : ''}" data-world="${id}">${worldLabel(id)}${body}</div>`;
  }).join('');
  return `<section class="cmp-row" data-row="${row.key}">${head}<div class="cmp-grid${pairWorlds ? ' is-pair' : ''}">${cells}</div></section>`;
}

function renderShared(cap, lens) {
  const status = SHARED_STATUS_META[cap.shared.status];
  const blocks = lens
    ? lens.shared.map((block, i) => `
        <div class="shared-block">
          <h3><i>${i + 1}</i>${escapeHtml(block.label)}</h3>
          ${renderListing(block.excerpts, { focus: block.focus })}
          <p>${escapeHtml(block.note)}</p>
        </div>`).join('')
    : groupByFile(cap.shared.excerpts).map((ids) => `
        <div class="shared-block">
          <h3>${escapeHtml(getExcerpt(ids[0]).caption)}</h3>
          ${renderListing(ids)}
        </div>`).join('');
  return `
    <section class="shared" aria-label="Shared source">
      <header class="shared-head">
        <span class="shared-tag">${status.symbol} ${status.label}</span>
        <p>${status.explain}</p>
      </header>
      <div class="shared-blocks" data-count="${lens ? lens.shared.length : groupByFile(cap.shared.excerpts).length}">${blocks}</div>
      ${moreAbout(cap.shared.why, lens ? cap.shared.excerpts.filter((id) => !lens.shared.some((b) => b.excerpts.includes(id))) : [], 'How this was traced')}
    </section>`;
}

function groupByFile(ids) {
  const groups = new Map();
  for (const id of ids) {
    const { path } = getExcerpt(id);
    groups.set(path, [...(groups.get(path) ?? []), id]);
  }
  return [...groups.values()];
}

function renderOverview(cap, lens, activeWorld) {
  const overview = lens?.overview;
  if (!overview) return '';
  const colHeads = WORLDS.map((id) => `
    <div class="ov-col-head${id === activeWorld ? ' is-active' : ''}" data-world="${id}">
      <strong>${WORLD_META[id].name}</strong>
    </div>`).join('');

  const rowsHtml = overview.rows.map((row) => {
    if (row.same) {
      const emptyCls = row.same.empty ? ' is-empty' : '';
      return `
        <div class="ov-row is-same">
          <div class="ov-label">${escapeHtml(row.label)}</div>
          <div class="ov-same${emptyCls}">
            <span class="ov-same-mark" aria-hidden="true">${row.same.empty ? '○' : '＝'}</span>
            <span>${escapeHtml(row.same.text)}</span>
          </div>
        </div>`;
    }
    const cellsHtml = WORLDS.map((id) => {
      const c = row[id];
      const emptyCls = c.empty ? ' is-empty' : '';
      return `
        <div class="ov-cell${id === activeWorld ? ' is-active' : ''}${emptyCls}" data-world="${id}">
          <span class="ov-cell-world">${WORLD_META[id].name}</span>
          <span class="ov-cell-val">${escapeHtml(c.text)}</span>
        </div>`;
    }).join('');
    return `
      <div class="ov-row">
        <div class="ov-label">${escapeHtml(row.label)}</div>
        <div class="ov-cells">${cellsHtml}</div>
      </div>`;
  }).join('');

  return `
    <section class="cmp-overview" id="cmp-overview" aria-label="At-a-glance overview">
      <div class="ov-head">
        <div class="ov-head-spacer" aria-hidden="true"></div>
        <div class="ov-col-heads">${colHeads}</div>
      </div>
      <div class="ov-rows">${rowsHtml}</div>
    </section>`;
}

function renderDepthBar(activeSection) {
  const current = activeSection || 'overview';
  return `
    <nav class="cmp-depth-bar" aria-label="Comparison depth">
      ${COMPARE_DEPTH_BAR.map((item) => `
        <button
          type="button"
          class="cmp-depth-btn${current === item.id ? ' is-active' : ''}"
          data-action="compare-section"
          data-section="${item.id}"
          aria-pressed="${current === item.id ? 'true' : 'false'}"
        >${escapeHtml(item.label)}</button>`).join('')}
    </nav>`;
}

function renderPhoneBar(cap, activeWorld, pairWorlds) {
  const pairActive = Boolean(pairWorlds);
  const worldBtns = WORLDS.map((id) => {
    const selected = pairActive ? pairWorlds.includes(id) : id === activeWorld;
    return `
      <button
        type="button"
        class="phone-world-btn${selected ? ' is-selected' : ''}"
        data-action="phone-world"
        data-world="${id}"
        aria-pressed="${selected ? 'true' : 'false'}"
      >${WORLD_META[id].name}</button>`;
  }).join('');

  return `
    <div class="cmp-phone-bar" aria-label="Phone navigation and world filter">
      <div class="cmp-phone-top">
        <button type="button" class="back-btn phone-back-btn" data-action="close-compare">← System map</button>
        <span class="phone-part-name">${escapeHtml(cap.name)}</span>
        ${pairActive
          ? `<button type="button" class="phone-all-btn is-active" data-action="phone-all-worlds">All 3</button>`
          : `<span class="phone-mode-hint">All 3 worlds</span>`}
      </div>
      <div class="cmp-phone-worlds" role="group" aria-label="Compare worlds">
        ${worldBtns}
      </div>
    </div>`;
}

function renderSection(id, title, subtitle, innerHtml, isOpen) {
  return `
    <details class="cmp-section" id="cmp-section-${id}" data-section="${id}"${isOpen ? ' open' : ''}>
      <summary class="cmp-section-head">
        <span class="cmp-section-title">${escapeHtml(title)}</span>
        <span class="cmp-section-sub">${escapeHtml(subtitle)}</span>
      </summary>
      <div class="cmp-section-body">
        ${innerHtml}
      </div>
    </details>`;
}

export function renderCompare(cap, activeWorld, options = {}) {
  const { section = null, pair = null, isPhone = false } = options;
  const lens = getLens(cap.id);
  const sharedIds = new Set(cap.shared.excerpts);
  const pairWorlds = pair ? pair.split('-') : null;

  const heads = WORLDS.map((id) => {
    const world = cap.worlds[id];
    const presence = presenceOf(world);
    const hiddenByPair = pairWorlds && !pairWorlds.includes(id);
    return `
      <div class="cmp-col${id === activeWorld ? ' is-active' : ''}${hiddenByPair ? ' is-pair-hidden' : ''}" data-world="${id}">
        <strong>${WORLD_META[id].name}</strong>
        <span class="cmp-col-name">${escapeHtml(mapLabel(cap.id, id).name)}</span>
        <span class="presence ${presence.cls}">${presence.symbol} ${presence.label}</span>
      </div>`;
  }).join('');

  const boundary = lens?.boundary;
  const verdictData = {
    same: lens?.verdict?.same ?? cap.shared.why,
    changed: lens?.verdict?.changed ?? lens?.headline ?? cap.claim,
    easier: cap.verdict.easier,
    moved: cap.verdict.moved,
    remains: cap.verdict.remains,
    simpler: cap.verdict.simpler,
  };

  const openFor = (id) => {
    if (!isPhone) return true;
    return section === id;
  };

  const appHtml = `
    ${renderShared(cap, lens)}
    ${renderRow(ROWS.requirement, cap, lens, sharedIds, activeWorld, pairWorlds)}
  `;
  const effectHtml = `
    ${renderRow(ROWS.binding, cap, lens, sharedIds, activeWorld, pairWorlds)}
    ${renderRow(ROWS.behaviour, cap, lens, sharedIds, activeWorld, pairWorlds)}
  `;
  const alchemyHtml = `
    ${renderRow(ROWS.resource, cap, lens, sharedIds, activeWorld, pairWorlds)}
  `;
  const testedHtml = `
    ${renderRow(ROWS.proof, cap, lens, sharedIds, activeWorld, pairWorlds)}
    ${boundary ? `<aside class="boundary"><h3>${escapeHtml(boundary.title)}</h3><p>${escapeHtml(boundary.text)}</p>${boundary.code ? renderListing([boundary.code.excerpt], { lines: boundary.code.lines }) : ''}</aside>` : ''}
  `;
  const worthHtml = `
    <section class="verdict" aria-label="Engineering verdict">
      <dl>${VERDICT.map(([key, label]) => `<div><dt>${label}</dt><dd>${escapeHtml(verdictData[key])}</dd></div>`).join('')}</dl>
    </section>
  `;

  const cameraSwapLink =
    cap.id === 'camera'
      ? `<a class="swap-camera-link" href="#view=camera&input=replay" data-action="open-camera-swap">Swap the camera →</a>`
      : '';

  return `
    <article class="compare${pairWorlds ? ' is-pair-mode' : ''}" data-cap="${cap.id}">
      ${renderPhoneBar(cap, activeWorld, pairWorlds)}
      <header class="compare-head">
        <div class="compare-top-actions">
          <button type="button" class="back-btn desktop-back-btn" data-action="close-compare">← System map</button>
          ${cameraSwapLink}
        </div>
        <p class="compare-question">${escapeHtml(cap.question)}</p>
        <h2 id="compare-title" tabindex="-1">${escapeHtml(lens?.overview?.answer ?? lens?.headline ?? cap.claim)}</h2>
      </header>
      ${renderOverview(cap, lens, activeWorld)}
      ${renderDepthBar(section)}
      <div class="matrix">
        <div class="cmp-cols${pairWorlds ? ' is-pair' : ''}">${heads}</div>
        ${renderSection('app', 'The app’s code', 'Shared source and what the app asks for', appHtml, openFor('app'))}
        ${renderSection('effect', 'What supplies it', suppliedByEffect(cap.id) ? 'Effect plugs it in, and what happens then' : 'Ordinary code here, and what happens then', effectHtml, openFor('effect'))}
        ${renderSection('alchemy', 'What must exist (Alchemy)', 'What resources must be prepared first', alchemyHtml, openFor('alchemy'))}
        ${renderSection('tested', 'What was tested', 'Proof receipts and where the test stops', testedHtml, openFor('tested'))}
        ${renderSection('worth', 'Is it worth it?', 'Six-part engineering judgement', worthHtml, openFor('worth'))}
      </div>
    </article>`;
}
