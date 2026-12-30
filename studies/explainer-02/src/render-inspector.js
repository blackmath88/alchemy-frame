import {
  DEPTH_TABS,
  PRESENCE_META,
  PROOF_KIND_META,
  WORLD_META,
  escapeHtml,
  getCapability,
  mapLabel,
  suppliedByEffect,
} from './content.js';
import { renderCompare } from './render-compare.js';
import { renderExcerpt, sourceLink } from './render-code.js';

const DEPTH_ROWS = { app: 'requirement', effect: 'binding', alchemy: 'resource', evidence: 'behaviour' };

function renderSingleDepth(cap, worldId, depthId) {
  const world = cap.worlds[worldId];
  const row = world[DEPTH_ROWS[depthId]];
  const proof = world.proof;
  const kind = PROOF_KIND_META[proof.kind];
  const lead = depthId === 'evidence' ? proof.text : row.text;
  const second = { app: cap.claim, effect: world.behaviour.text, alchemy: cap.verdict.moved, evidence: row.text }[depthId];
  const links = proof.links.map((link) => `<li>${sourceLink(link.path, null, null, link.label)}</li>`).join('');
  const code = row.excerpts.map(renderExcerpt).join('');
  return `
    <div class="inspector-single">
      <div class="inspector-prose">
        ${depthId === 'evidence' ? `<p class="proof-kind">${kind.symbol} ${kind.label}</p>` : ''}
        <p class="inspector-lead">${escapeHtml(lead)}</p>
        <p class="inspector-note">${escapeHtml(second)}</p>
        ${depthId === 'evidence' ? `<ul class="proof-links">${links}</ul>` : ''}
        <button type="button" class="compare-cta-btn" data-action="open-compare">Compare all three worlds →</button>
      </div>
      <div class="inspector-code">
        ${code || `<p class="see-above">${world.presence === 'proposed' ? '◇ No code in this repository. This part is a proposal.' : '○ Nothing to show in the source for this question.'}</p>`}
      </div>
    </div>
  `;
}

export function renderInspector(container, state, callbacks) {
  const cap = getCapability(state.cap);
  const wData = cap.worlds[state.world];
  const presence = PRESENCE_META[wData.presence] || PRESENCE_META.proposed;
  const worldName = WORLD_META[state.world].name;

  if (state.depth === 'compare') {
    const isPhone = typeof window !== 'undefined' && window.innerWidth <= 767;
    container.innerHTML = renderCompare(cap, state.world, {
      section: state.section,
      pair: state.pair,
      isPhone,
    });
    container.querySelectorAll('[data-action="close-compare"]').forEach((btn) => {
      btn.addEventListener('click', () => callbacks.onDepthChange('app'));
    });
    container.querySelectorAll('[data-action="compare-section"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onSectionChange(btn.dataset.section);
      });
    });
    container.querySelectorAll('details.cmp-section > summary').forEach((sum) => {
      sum.addEventListener('click', (e) => {
        e.preventDefault();
        const details = sum.parentElement;
        const secId = details.dataset.section;
        if (details.open) {
          if (isPhone) {
            callbacks.onSectionChange('overview');
          } else {
            details.open = false;
          }
        } else {
          callbacks.onSectionChange(secId);
        }
      });
    });
    container.querySelectorAll('[data-action="phone-world"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onPhoneWorldToggle(btn.dataset.world);
      });
    });
    container.querySelectorAll('[data-action="phone-all-worlds"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        callbacks.onPairChange(null);
      });
    });
    container.querySelectorAll('[data-action="open-camera-swap"]').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        callbacks.onOpenCameraSwap();
      });
    });
    return;
  }

  const tabsHtml = DEPTH_TABS.map((tab) => {
    const active = state.depth === tab.id;
    return `
      <button
        type="button"
        class="depth-tab${tab.isCompare ? ' is-compare-tab' : ''}"
        data-depth="${tab.id}"
        aria-pressed="${active ? 'true' : 'false'}"
      >
        <span class="depth-q">${escapeHtml(tab.question)}</span>
        ${tab.isCompare ? '' : `<span class="depth-tag">${escapeHtml(tab.id === 'effect' ? (suppliedByEffect(state.cap) ? 'Effect' : 'Ordinary code') : tab.shortLabel)}</span>`}
      </button>
    `;
  }).join('');

  const bodyHtml = renderSingleDepth(cap, state.world, state.depth);

  container.innerHTML = `
    <div class="inspector-head">
      <div>
        <h3 id="inspector-heading">${escapeHtml(cap.name)} <span class="inspector-slash">/</span> ${escapeHtml(mapLabel(cap.id, state.world).name)}</h3>
      </div>
      <div class="inspector-context">
        <span>${escapeHtml(worldName)}</span>
        <span aria-hidden="true">·</span>
        <span class="presence ${presence.cls}">${presence.symbol} ${escapeHtml(presence.label)}</span>
      </div>
    </div>
    <div class="depth-tabs" role="group" aria-label="Inspection depth">
      ${tabsHtml}
    </div>
    <div class="inspector-body" aria-live="polite">
      ${bodyHtml}
    </div>
  `;

  container.querySelectorAll('.depth-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onDepthChange(btn.dataset.depth, btn);
    });
  });

  container.querySelectorAll('[data-action="open-compare"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onDepthChange('compare');
    });
  });
}
