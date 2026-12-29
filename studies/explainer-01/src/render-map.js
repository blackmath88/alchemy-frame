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

// Fixed 2-column vertical positions for narrow phones (< 768px), identical in every world.
export const PHONE_MAP_POSITIONS = {
  camera: { col: 0, row: 0 },
  storage: { col: 1, row: 0 },
  identity: { col: 0, row: 1 },
  processing: { col: 1, row: 1 },
  coordination: { col: 0, row: 2 },
  moderation: { col: 1, row: 2 },
  printing: { col: 0, row: 3 },
  pickup: { col: 1, row: 3 },
  display: { col: 1, row: 4 },
};

function edgeAppliesToWorld(edge, worldId) {
  return !edge.worlds || edge.worlds.includes(worldId);
}

function getBox(el, canvasRect) {
  const r = el.getBoundingClientRect();
  return {
    left: r.left - canvasRect.left,
    right: r.right - canvasRect.left,
    top: r.top - canvasRect.top,
    bottom: r.bottom - canvasRect.top,
    cx: (r.left + r.right) / 2 - canvasRect.left,
    cy: (r.top + r.bottom) / 2 - canvasRect.top,
    w: r.width,
    h: r.height,
  };
}

function desktopEdgeGeometry(edge, boxes) {
  const a = boxes[edge.from];
  const b = boxes[edge.to];
  if (!a || !b) return null;

  const key = `${edge.from}-${edge.to}`;
  const pad = 3;

  if (key === 'camera-storage') {
    const y = Math.round((a.cy + b.cy) / 2) - 6;
    const x1 = a.right + pad;
    const x2 = b.left - pad;
    return {
      pts: [[x1, y], [x2, y]],
      lx: (x1 + x2) / 2,
      ly: Math.min(a.top, b.top) - 13,
      align: 'center',
    };
  }

  if (key === 'storage-processing') {
    const x = Math.round(a.cx);
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    const my = (y1 + y2) / 2;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x - 9,
      ly: my - 10,
      align: 'right',
    };
  }

  if (key === 'identity-camera') {
    const x = Math.round(a.cx);
    const y1 = a.top - pad;
    const y2 = b.bottom + pad;
    const my = (y1 + y2) / 2;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 9,
      ly: my + 12,
      align: 'left',
    };
  }

  if (key === 'processing-coordination') {
    const x1 = a.right + pad;
    const y1 = Math.round(a.cy) - 8;
    const x2 = b.left - pad;
    const y2 = Math.round(b.cy) - 4;
    const gx = Math.round((x1 + x2) / 2);
    return {
      pts: [[x1, y1], [gx, y1], [gx, y2], [x2, y2]],
      lx: gx + 8,
      ly: (y1 + y2) / 2 - 4,
      align: 'left',
    };
  }

  if (key === 'processing-moderation') {
    const y = Math.round((a.cy + b.cy) / 2) + 8;
    const x1 = a.right + pad;
    const x2 = b.left - pad;
    return {
      pts: [[x1, y], [x2, y]],
      lx: (x1 + x2) / 2,
      ly: Math.max(a.bottom, b.bottom) + 13,
      align: 'center',
    };
  }

  if (key === 'coordination-printing') {
    const x1 = a.right + pad;
    const y1 = Math.round(a.cy) - 10;
    const x2 = b.left - pad;
    const y2 = Math.round(b.cy);
    const gx = Math.round((x1 + x2) / 2) - 4;
    return {
      pts: [[x1, y1], [gx, y1], [gx, y2], [x2, y2]],
      lx: gx - 6,
      ly: Math.min(a.top, y2) - 14,
      align: 'right',
    };
  }

  if (key === 'coordination-pickup') {
    const x1 = a.right + pad;
    const y1 = Math.round(a.cy) + 10;
    const x2 = b.left - pad;
    const y2 = Math.round(b.cy);
    const gx = Math.round((x1 + x2) / 2) + 4;
    return {
      pts: [[x1, y1], [gx, y1], [gx, y2], [x2, y2]],
      lx: gx - 8,
      ly: (y1 + y2) / 2 + 8,
      align: 'right',
    };
  }

  if (key === 'moderation-display') {
    const x1 = a.right + pad;
    const y1 = Math.round(a.cy);
    const x2 = b.left - pad;
    const y2 = Math.round(b.cy);
    const gx = Math.round((x1 + x2) / 2);
    return {
      pts: [[x1, y1], [gx, y1], [gx, y2], [x2, y2]],
      lx: gx - 6,
      ly: a.top - 13,
      align: 'right',
    };
  }

  const gx = Math.round((a.right + b.left) / 2);
  return {
    pts: [[a.right + pad, a.cy], [gx, a.cy], [gx, b.cy], [b.left - pad, b.cy]],
    lx: gx,
    ly: (a.cy + b.cy) / 2 - 12,
    align: 'center',
  };
}

function phoneEdgeGeometry(edge, boxes, canvasW) {
  const a = boxes[edge.from];
  const b = boxes[edge.to];
  if (!a || !b) return null;

  const key = `${edge.from}-${edge.to}`;
  const pad = 3;
  const midColX = Math.round(canvasW / 2);

  // Horizontal same-row connections (camera->storage)
  if (key === 'camera-storage') {
    const y = Math.round(a.cy);
    return {
      pts: [[a.right + pad, y], [b.left - pad, y]],
      lx: midColX,
      ly: Math.min(a.top, b.top) - 13,
      align: 'center',
    };
  }

  // Vertical same-column connections
  if (key === 'storage-processing') {
    const x = Math.round(a.cx);
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x - 8,
      ly: (y1 + y2) / 2,
      align: 'right',
    };
  }

  if (key === 'identity-camera') {
    const x = Math.round(a.cx);
    const y1 = a.top - pad;
    const y2 = b.bottom + pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 8,
      ly: (y1 + y2) / 2,
      align: 'left',
    };
  }

  if (key === 'processing-coordination') {
    // Row 1 col 1 -> Row 2 col 0 via the wide horizontal row gap between row 1 and row 2
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    const gy = Math.round((y1 + y2) / 2);
    const x1 = Math.round(a.cx) - 10;
    const x2 = Math.round(b.cx);
    return {
      pts: [[x1, y1], [x1, gy], [x2, gy], [x2, y2]],
      lx: midColX - 4,
      ly: gy - 12,
      align: 'center',
    };
  }

  if (key === 'processing-moderation') {
    // Row 1 col 1 -> Row 2 col 1 straight down on right side
    const x = Math.round(a.cx) + 18;
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x - 8,
      ly: (y1 + y2) / 2 + 12,
      align: 'right',
    };
  }

  if (key === 'coordination-printing') {
    // Row 2 col 0 -> Row 3 col 0 straight down on left side
    const x = Math.round(a.cx) - 16;
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 8,
      ly: (y1 + y2) / 2 + 10,
      align: 'left',
    };
  }

  if (key === 'coordination-pickup') {
    // Row 2 col 0 -> Row 3 col 1 via row 2-3 horizontal gap
    const y1 = a.bottom + pad;
    const y2 = b.top - pad;
    const gy = Math.round((y1 + y2) / 2) - 4;
    const x1 = Math.round(a.cx) + 14;
    const x2 = Math.round(b.cx);
    return {
      pts: [[x1, y1], [x1, gy], [x2, gy], [x2, y2]],
      lx: x2 - 4,
      ly: gy - 13,
      align: 'center',
    };
  }

  if (key === 'moderation-display') {
    // Row 2 col 1 -> Row 4 col 1 cleanly through the inner centre gutter (between col 0 and col 1)
    const y1 = Math.round(a.cy);
    const y2 = Math.round(b.cy);
    const gx = Math.round(Math.min(a.left, b.left) - 12);
    return {
      pts: [[a.left - pad, y1], [gx, y1], [gx, y2], [b.left - pad, y2]],
      lx: gx - 8,
      ly: y2 - 14,
      align: 'right',
    };
  }

  return null;
}

function ptsToPath(pts) {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}

function arrowHeadPoints(pts) {
  if (pts.length < 2) return '';
  const [x1, y1] = pts[pts.length - 2];
  const [x2, y2] = pts[pts.length - 1];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = 6.5;
  const spread = 0.48;
  const ax = x2 - len * Math.cos(angle - spread);
  const ay = y2 - len * Math.sin(angle - spread);
  const bx = x2 - len * Math.cos(angle + spread);
  const by = y2 - len * Math.sin(angle + spread);
  return `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)}`;
}

let activeResizeObserver = null;

export function renderMap(container, state, options, callbacks) {
  const worldId = state.world;
  const selectedCap = state.cap;
  const showFull = state.map === 'full';
  const revealDirect = options.revealDirect;
  const savedSummary = options.savedSummary || { count: 0, lastCode: '' };

  const worldEdges = MAP_EDGES.filter((e) => edgeAppliesToWorld(e, worldId));
  const visibleEdges = worldEdges.filter((e) => {
    if (showFull) return true;
    if (e.main) return true;
    if (revealDirect && (e.from === selectedCap || e.to === selectedCap)) return true;
    return false;
  });

  const nodesHtml = CAPABILITIES.map((capId) => {
    const cap = getCapability(capId);
    const wData = cap.worlds[worldId];
    const pos = MAP_POSITIONS[capId];
    const phonePos = PHONE_MAP_POSITIONS[capId];
    const presence = PRESENCE_META[wData.presence] || PRESENCE_META.proposed;
    const isSelected = capId === selectedCap;
    const label = mapLabel(capId, worldId);
    const showSaved = capId === 'storage' && savedSummary.count > 0;
    const ariaLabel = `${cap.name}: ${label.name}, ${presence.label}${showSaved ? `, ${savedSummary.count} saved in simulation` : ''}`;

    return `
      <button
        type="button"
        class="map-node ${presence.cls}${isSelected ? ' is-selected' : ''}${showSaved ? ' has-sim-saved' : ''}"
        data-cap="${capId}"
        data-phone-col="${phonePos.col}"
        data-phone-row="${phonePos.row}"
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
        ${showSaved ? `<span class="node-sim-saved">◧ ${savedSummary.count} saved · simulation</span>` : ''}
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
      <svg class="map-edges" aria-hidden="true"></svg>
      <div class="map-edge-labels" aria-hidden="true"></div>
      ${nodesHtml}
    </div>
    <div class="map-meaning">
      <strong>Connections:</strong> arrows show hand-offs between parts. Solid blue links active parts in this world; dashed lines touch a manual, proposed or absent part; red highlights links to the selected part.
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

  const canvasEl = container.querySelector('.map-canvas');
  const svgEl = container.querySelector('.map-edges');
  const labelsEl = container.querySelector('.map-edge-labels');

  function layoutConnectors() {
    if (!canvasEl || !svgEl || !labelsEl) return;
    const canvasRect = canvasEl.getBoundingClientRect();
    if (canvasRect.width < 20 || canvasRect.height < 20) return;

    const isPhone = window.innerWidth < 768;
    const w = Math.round(canvasRect.width);
    const h = Math.round(canvasRect.height);

    svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svgEl.setAttribute('width', String(w));
    svgEl.setAttribute('height', String(h));

    const boxes = {};
    canvasEl.querySelectorAll('.map-node').forEach((node) => {
      boxes[node.dataset.cap] = getBox(node, canvasRect);
    });

    const paths = [];
    const labels = [];

    for (const e of visibleEdges) {
      const fromCap = getCapability(e.from);
      const toCap = getCapability(e.to);
      const fromActive = ['operational', 'simulated'].includes(fromCap.worlds[worldId].presence);
      const toActive = ['operational', 'simulated'].includes(toCap.worlds[worldId].presence);
      const bothActive = fromActive && toActive;
      const isHot = revealDirect && (e.from === selectedCap || e.to === selectedCap);
      const isMain = e.main;
      const geom = isPhone ? phoneEdgeGeometry(e, boxes, w) : desktopEdgeGeometry(e, boxes);
      if (!geom) continue;

      const stroke = isHot ? '#bf3426' : bothActive ? '#164bad' : '#9aa4b2';
      const sw = isHot ? 2.1 : isMain ? 1.6 : 1.25;
      const dash = bothActive ? '' : 'stroke-dasharray="4 4"';
      const d = ptsToPath(geom.pts);
      const arrow = arrowHeadPoints(geom.pts);

      paths.push(
        `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${dash} data-edge="${e.from}-${e.to}"/>`
      );
      if (arrow) {
        paths.push(
          `<path d="${arrow}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" data-arrow="${e.from}-${e.to}"/>`
        );
      }

      const alignTransform =
        geom.align === 'left'
          ? 'translate(0, -50%)'
          : geom.align === 'right'
            ? 'translate(-100%, -50%)'
            : 'translate(-50%, -50%)';
      const clampedX = Math.max(4, Math.min(w - 4, geom.lx));
      const clampedY = Math.max(10, Math.min(h - 10, geom.ly));

      labels.push(
        `<span class="edge-label${isHot ? ' is-hot' : ''}${isMain ? ' is-main' : ''}" data-edge-label="${e.from}-${e.to}" style="left:${clampedX.toFixed(1)}px;top:${clampedY.toFixed(1)}px;transform:${alignTransform}">${escapeHtml(e.label)}</span>`
      );
    }

    svgEl.innerHTML = paths.join('');
    labelsEl.innerHTML = labels.join('');

    // Clamp labels cleanly inside canvas bounds so nothing clips horizontally
    labelsEl.querySelectorAll('.edge-label').forEach((lbl) => {
      const lr = lbl.getBoundingClientRect();
      if (lr.left < canvasRect.left + 2) {
        const shift = canvasRect.left + 2 - lr.left;
        lbl.style.left = `${parseFloat(lbl.style.left) + shift}px`;
      } else if (lr.right > canvasRect.right - 2) {
        const shift = lr.right - (canvasRect.right - 2);
        lbl.style.left = `${parseFloat(lbl.style.left) - shift}px`;
      }
    });
  }

  if (activeResizeObserver) {
    activeResizeObserver.disconnect();
    activeResizeObserver = null;
  }
  if (typeof ResizeObserver !== 'undefined') {
    activeResizeObserver = new ResizeObserver(layoutConnectors);
    activeResizeObserver.observe(canvasEl);
  }
  // Run immediately after layout frame
  layoutConnectors();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(layoutConnectors);
  }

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
