import { CAPABILITIES } from './state.js';
import {
  MAP_EDGES,
  MAP_POSITIONS,
  PRESENCE_META,
  escapeHtml,
  getCapability,
  mapLabel,
} from './content.js';
import { capabilityIconSvg, concreteIconSvg } from './illustrations.js';

function edgeAppliesToWorld(edge, worldId) {
  return !edge.worlds || edge.worlds.includes(worldId);
}

function edgePathAndMidpoint(a, b) {
  const p1 = MAP_POSITIONS[a];
  const p2 = MAP_POSITIONS[b];
  if (Math.abs(p1.x - p2.x) < 0.1) {
    return {
      d: `M ${p1.x} ${p1.y} V ${p2.y}`,
      mx: p1.x,
      my: (p1.y + p2.y) / 2 + 2,
    };
  }
  const midX = (p1.x + p2.x) / 2;
  if (Math.abs(p1.y - p2.y) < 0.1) {
    return {
      d: `M ${p1.x} ${p1.y} H ${p2.x}`,
      mx: midX,
      my: p1.y - 6.5,
    };
  }
  // Stepped orthogonal connection: place label cleanly on the vertical transition segment
  return {
    d: `M ${p1.x} ${p1.y} H ${midX} V ${p2.y} H ${p2.x}`,
    mx: midX,
    my: (p1.y + p2.y) / 2,
  };
}

export function renderMap(container, state, options, callbacks) {
  const worldId = state.world;
  const selectedCap = state.cap;
  const showFull = state.map === 'full';
  const revealDirect = options.revealDirect;

  const worldEdges = MAP_EDGES.filter((e) => edgeAppliesToWorld(e, worldId));
  const visibleEdges = worldEdges.filter((e) => {
    if (showFull) return true;
    if (e.main) return true;
    if (revealDirect && (e.from === selectedCap || e.to === selectedCap)) return true;
    return false;
  });

  const svgPaths = visibleEdges
    .map((e) => {
      const fromCap = getCapability(e.from);
      const toCap = getCapability(e.to);
      const fromActive = fromCap.worlds[worldId].presence !== 'absent';
      const toActive = toCap.worlds[worldId].presence !== 'absent';
      const bothActive = fromActive && toActive;
      const isHot = revealDirect && (e.from === selectedCap || e.to === selectedCap);
      const isMain = e.main;
      const geom = edgePathAndMidpoint(e.from, e.to);
      const stroke = isHot ? '#bf3426' : bothActive ? '#164bad' : '#9aa4b2';
      const width = isHot ? 2.1 : isMain ? 1.55 : 1.2;
      const dash = bothActive ? '' : 'stroke-dasharray="4 4"';
      return `<path d="${geom.d}" fill="none" stroke="${stroke}" vector-effect="non-scaling-stroke" stroke-width="${width}" ${dash} data-edge="${e.from}-${e.to}"/>`;
    })
    .join('');

  const edgeLabelsHtml = visibleEdges
    .map((e) => {
      const geom = edgePathAndMidpoint(e.from, e.to);
      const isHot = revealDirect && (e.from === selectedCap || e.to === selectedCap);
      return `<span class="edge-label${isHot ? ' is-hot' : ''}${e.main ? ' is-main' : ''}" style="left:${geom.mx}%;top:${geom.my}%">${escapeHtml(e.label)}</span>`;
    })
    .join('');

  const nodesHtml = CAPABILITIES.map((capId) => {
    const cap = getCapability(capId);
    const wData = cap.worlds[worldId];
    const pos = MAP_POSITIONS[capId];
    const presence = PRESENCE_META[wData.presence] || PRESENCE_META.proposed;
    const isSelected = capId === selectedCap;
    const label = mapLabel(capId, worldId);
    const ariaLabel = `${cap.name}: ${label.name}, ${presence.label}`;

    return `
      <button
        type="button"
        class="map-node ${presence.cls}${isSelected ? ' is-selected' : ''}"
        data-cap="${capId}"
        aria-pressed="${isSelected ? 'true' : 'false'}"
        aria-label="${escapeHtml(ariaLabel)}"
        style="left:${pos.x}%;top:${pos.y}%"
      >
        <span class="node-cap">
          ${capabilityIconSvg(capId)}
          <strong>${escapeHtml(cap.name)}</strong>
        </span>
        <span class="node-concrete">
          ${concreteIconSvg(capId, worldId)}
          ${Number(label.count) > 1 ? `<span class="node-count">×${label.count}</span>` : ''}
          <span class="node-concrete-name">${escapeHtml(label.name)}</span>
        </span>
        <span class="node-status" aria-hidden="true">${presence.symbol} ${escapeHtml(presence.label)}</span>
      </button>
    `;
  }).join('');

  const modeLabel = showFull
    ? 'Showing full system'
    : revealDirect
      ? 'Main path + direct links'
      : 'Main path: Capture → Save → Process → Deliver';

  container.innerHTML = `
    <div class="section-bar">
      <div class="bar-left">
        <small>System map</small>
        <span class="map-mode-hint">${escapeHtml(modeLabel)}</span>
      </div>
      <div class="bar-actions">
        <button type="button" class="map-toggle-btn" data-action="toggle-map-mode" aria-pressed="${showFull ? 'true' : 'false'}">
          ${showFull ? 'Return to main path' : 'Show full system'}
        </button>
      </div>
    </div>
    <div class="map-canvas" data-map-mode="${showFull ? 'full' : 'focused'}">
      <svg class="map-edges" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        ${svgPaths}
      </svg>
      <div class="map-edge-labels" aria-hidden="true">
        ${edgeLabelsHtml}
      </div>
      ${nodesHtml}
    </div>
    <div class="map-legend" aria-label="Map status legend">
      <span class="legend-item status-operational">■ Operational</span>
      <span class="legend-item status-simulated">◧ Simulated</span>
      <span class="legend-item status-proposed">◇ Proposed</span>
      <span class="legend-item status-manual">○ Manual</span>
      <span class="legend-item status-absent">× Not in this world</span>
      <span class="legend-item legend-selected">■ Selected</span>
    </div>
  `;

  container.querySelector('[data-action="toggle-map-mode"]')?.addEventListener('click', () => {
    callbacks.onToggleMapMode();
  });

  const nodeButtons = [...container.querySelectorAll('.map-node')];
  nodeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onSelectCap(btn.dataset.cap, { focusMapNode: true });
    });
    btn.addEventListener('keydown', (e) => {
      if (!['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const idx = CAPABILITIES.indexOf(btn.dataset.cap);
      const nextIdx =
        e.key === 'ArrowRight' || e.key === 'ArrowDown'
          ? (idx + 1) % CAPABILITIES.length
          : (idx - 1 + CAPABILITIES.length) % CAPABILITIES.length;
      callbacks.onSelectCap(CAPABILITIES[nextIdx], { focusMapNode: true });
    });
  });
}
