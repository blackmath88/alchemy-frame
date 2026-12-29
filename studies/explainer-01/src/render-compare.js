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
} from './content.js';
import { renderExcerpt, renderListing, sourceLink } from './render-code.js';

const ROWS = [
  { key: 'requirement', question: 'What does the app ask for?', term: 'Requirement' },
  { key: 'binding', question: 'What supplies it?', term: 'Binding · Effect' },
  { key: 'resource', question: 'What must exist first?', term: 'Resource · Alchemy' },
  { key: 'behaviour', question: 'What happens then?', term: 'Behaviour' },
  { key: 'proof', question: 'How do we know?', term: 'Proof' },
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

// A world that runs the same lines as an earlier column points there instead of printing them again.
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

function renderRow(row, cap, lens, sharedIds, activeWorld) {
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
            <div class="cmp-grid">${WORLDS.map((id) => `<div class="cmp-cell">${worldLabel(id)}<p>${escapeHtml(cap.worlds[id][row.key].text)}</p>${cap.worlds[id][row.key].excerpts.filter((ex) => !sharedIds.has(ex)).map(renderExcerpt).join('')}</div>`).join('')}</div>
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
    return `<div class="cmp-cell${id === activeWorld ? ' is-active' : ''}" data-world="${id}">${worldLabel(id)}${body}</div>`;
  }).join('');
  return `<section class="cmp-row" data-row="${row.key}">${head}<div class="cmp-grid">${cells}</div></section>`;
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

const VERDICT = [
  ['easier', 'What became easier'],
  ['moved', 'Where the complexity moved'],
  ['remains', 'What still needs work'],
  ['simpler', 'When something simpler will do'],
];

export function renderCompare(cap, activeWorld) {
  const lens = getLens(cap.id);
  const sharedIds = new Set(cap.shared.excerpts);
  const heads = WORLDS.map((id) => {
    const world = cap.worlds[id];
    const presence = presenceOf(world);
    return `
      <div class="cmp-col${id === activeWorld ? ' is-active' : ''}" data-world="${id}">
        <strong>${WORLD_META[id].name}</strong>
        <span class="cmp-col-name">${escapeHtml(mapLabel(cap.id, id).name)}</span>
        <span class="presence ${presence.cls}">${presence.symbol} ${presence.label}</span>
      </div>`;
  }).join('');
  const boundary = lens?.boundary;
  return `
    <article class="compare" data-cap="${cap.id}">
      <header class="compare-head">
        <button type="button" class="back-btn" data-action="close-compare">← System map</button>
        <h2 id="compare-title" tabindex="-1">${escapeHtml(lens?.headline ?? cap.claim)}</h2>
        ${lens ? `<p class="compare-claim"><small>The claim to check</small>${escapeHtml(cap.claim)}</p>` : `<p class="compare-claim">${escapeHtml(cap.question)}</p>`}
      </header>
      ${renderShared(cap, lens)}
      <div class="matrix">
        <div class="cmp-cols">${heads}</div>
        ${ROWS.map((row) => renderRow(row, cap, lens, sharedIds, activeWorld)).join('')}
      </div>
      ${boundary ? `<aside class="boundary"><h3>${escapeHtml(boundary.title)}</h3><p>${escapeHtml(boundary.text)}</p>${boundary.code ? renderListing([boundary.code.excerpt], { lines: boundary.code.lines }) : ''}</aside>` : ''}
      <section class="verdict" aria-label="Engineering verdict">
        <h2>The verdict on ${escapeHtml(cap.name.toLowerCase())}</h2>
        <dl>${VERDICT.map(([key, label]) => `<div><dt>${label}</dt><dd>${escapeHtml(cap.verdict[key])}</dd></div>`).join('')}</dl>
      </section>
    </article>`;
}
