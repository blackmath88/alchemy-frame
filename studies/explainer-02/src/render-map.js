import { CAPABILITIES } from './state.js';
import {
  MAP_EDGES,
  MAP_POSITIONS,
  PRESENCE_META,
  RESOURCES,
  escapeHtml,
  getCapability,
  mapLabel,
} from './content.js';
import { capabilityIconSvg, concreteIconSvg } from './illustrations.js';

// Fixed 2-column vertical spine for phones (< 768px), identical in every world.
// Left column (col 0) reads top-to-bottom as the main path; right column (col 1) holds branches beside their anchor.
export const PHONE_MAP_POSITIONS = {
  camera: { col: 0, row: 0 },
  identity: { col: 1, row: 0 },
  storage: { col: 0, row: 1 },
  processing: { col: 0, row: 2 },
  moderation: { col: 1, row: 2 },
  coordination: { col: 0, row: 3 },
  display: { col: 1, row: 3 },
  pickup: { col: 0, row: 4 },
  printing: { col: 1, row: 4 },
};

// Same architectural resource symbols used in #view=lab (Workspace folder, Catalogue cylinder, Print spool tray)
const RESOURCE_SYMBOLS = {
  workspace: '<path fill="var(--blue-tint)" d="M12 20l15-9h12l5 4h30v33l-14 8H12z"/><path fill="white" d="M12 27h15l5-4h39l-11 33H12z"/><path d="M25 35h26m-26 7h20"/>',
  catalog: '<path fill="var(--blue-tint)" d="M18 18v31c0 12 48 12 48 0V18"/><ellipse fill="white" cx="42" cy="18" rx="24" ry="9"/><path d="M18 29c0 12 48 12 48 0M18 39c0 12 48 12 48 0"/>',
  spool: '<path fill="var(--blue-tint)" d="M10 28l13-10h48l4 10-9 25H18z"/><path fill="white" d="M10 28h17l4 7h25l4-7h15l-9 25H18zM30 10h26v12H30z"/><path d="M37 15h12"/>',
};

const RESOURCE_STATE_LABEL = {
  recorded: 'Recorded',
  shared: 'Shared',
  'not-in-this-run': 'Not in this run',
  missing: 'Missing',
};

const RESOURCE_ORDER = ['workspace', 'catalog', 'spool'];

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

function getNodeBoxes(el, canvasRect) {
  const box = getBox(el, canvasRect);
  const figEl = el.querySelector('.node-figure');
  const fig = figEl ? getBox(figEl, canvasRect) : box;
  const copyEl = el.querySelector('.node-copy');
  const copy = copyEl ? getBox(copyEl, canvasRect) : box;
  return { ...box, fig, copy };
}

function desktopEdgeGeometry(edge, boxes) {
  const a = boxes[edge.from];
  const b = boxes[edge.to];
  if (!a || !b) return null;

  const key = `${edge.from}-${edge.to}`;
  const pad = 5;

  // Top-row horizontal main path: meet the exact edge of each figure drawing
  if (
    key === 'camera-storage' ||
    key === 'storage-processing' ||
    key === 'processing-coordination' ||
    key === 'coordination-printing'
  ) {
    const y = Math.round(a.fig.cy);
    const x1 = a.fig.right + pad;
    const x2 = b.fig.left - pad;
    return {
      pts: [[x1, y], [x2, y]],
      lx: (x1 + x2) / 2,
      ly: y - 13,
      align: 'center',
    };
  }

  // Straight vertical up: Identity figure top -> Camera text bottom
  if (key === 'identity-camera') {
    const x = Math.round(a.cx);
    const y1 = a.fig.top - pad;
    const y2 = b.bottom + pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 9,
      ly: (y1 + y2) / 2,
      align: 'left',
    };
  }

  // Straight vertical down: Processing text bottom -> Moderation figure top
  if (key === 'processing-moderation') {
    const x = Math.round(a.cx);
    const y1 = a.bottom + pad;
    const y2 = b.fig.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x - 9,
      ly: (y1 + y2) / 2,
      align: 'right',
    };
  }

  // Bottom-row straight horizontal: Moderation figure -> Display figure
  if (key === 'moderation-display') {
    const y = Math.round(a.fig.cy);
    const x1 = a.fig.right + pad;
    const x2 = b.fig.left - pad;
    return {
      pts: [[x1, y], [x2, y]],
      lx: (x1 + x2) / 2,
      ly: y - 13,
      align: 'center',
    };
  }

  // Clean elbow in col 3–4 gutter: Coordination figure -> Pickup figure
  if (key === 'coordination-pickup') {
    const x1 = a.fig.right + pad;
    const y1 = Math.round(a.fig.bottom - 10);
    const x2 = b.fig.left - pad;
    const y2 = Math.round(b.fig.cy);
    const gx = Math.round((a.right + b.left) / 2);
    return {
      pts: [[x1, y1], [gx, y1], [gx, y2], [x2, y2]],
      lx: gx - 8,
      ly: Math.round((a.bottom + b.fig.top) / 2) + 8,
      align: 'right',
    };
  }

  return null;
}

function phoneEdgeGeometry(edge, boxes) {
  const a = boxes[edge.from];
  const b = boxes[edge.to];
  if (!a || !b) return null;

  const key = `${edge.from}-${edge.to}`;
  const pad = 5;

  // Vertical spine along col 0: meet the exact top/bottom edges of each figure box
  if (key === 'camera-storage' || key === 'storage-processing' || key === 'processing-coordination') {
    const x = Math.round(a.fig.cx);
    const y1 = a.fig.bottom + pad;
    const y2 = b.fig.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 9,
      ly: (y1 + y2) / 2,
      align: 'left',
    };
  }

  if (key === 'coordination-pickup') {
    const x = Math.round(a.fig.cx);
    const y1 = a.fig.bottom + pad;
    const y2 = b.fig.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 9,
      ly: (y1 + y2) / 2 + 4,
      align: 'left',
    };
  }

  // Identity -> Camera: meet Identity figure bottom and Camera visible text bottom
  if (key === 'identity-camera') {
    const x1 = Math.round(a.fig.cx);
    const y1 = a.fig.bottom + pad;
    const x2 = Math.round(Math.min(b.copy.right - 8, b.copy.left + 64));
    const y2 = Math.max(b.fig.bottom, b.copy.bottom) + pad;
    const gy = Math.max(y1, y2) + 12;
    return {
      pts: [[x1, y1], [x1, gy], [x2, gy], [x2, y2]],
      lx: Math.round((x1 + x2) / 2),
      ly: gy + 12,
      align: 'center',
    };
  }

  // Processing -> Moderation: meet Processing visible text top and Moderation figure top
  if (key === 'processing-moderation') {
    const x1 = Math.round(Math.min(a.copy.right - 8, a.copy.left + 64));
    const y1 = Math.min(a.fig.top, a.copy.top) - pad;
    const x2 = Math.round(b.fig.cx);
    const y2 = b.fig.top - pad;
    const gy = Math.min(y1, y2) - 12;
    return {
      pts: [[x1, y1], [x1, gy], [x2, gy], [x2, y2]],
      lx: Math.round((x1 + x2) / 2),
      ly: gy - 12,
      align: 'center',
    };
  }

  // Straight vertical down on col 1: Moderation figure bottom -> Display figure top
  if (key === 'moderation-display') {
    const x = Math.round(a.fig.cx);
    const y1 = a.fig.bottom + pad;
    const y2 = b.fig.top - pad;
    return {
      pts: [[x, y1], [x, y2]],
      lx: x + 9,
      ly: (y1 + y2) / 2,
      align: 'left',
    };
  }

  // Clean L-bend through Row 3–4 gap: Coordination text bottom -> Printing figure top
  if (key === 'coordination-printing') {
    const y1 = Math.max(a.fig.bottom, a.copy.bottom) + pad;
    const y2 = b.fig.top - pad;
    const gy = Math.round((y1 + y2) / 2) + 3;
    const x1 = Math.round(Math.min(a.copy.right - 6, a.copy.left + 68));
    const x2 = Math.round(b.fig.cx);
    return {
      pts: [[x1, y1], [x1, gy], [x2, gy], [x2, y2]],
      lx: Math.round((x1 + x2) / 2) + 6,
      ly: gy - 11,
      align: 'center',
    };
  }

  return null;
}

function desktopResourcePaths(partBoxes, resBoxes, groundY) {
  const paths = [];
  const pad = 4;
  const cat = resBoxes.catalog;
  const ws = resBoxes.workspace;
  const sp = resBoxes.spool;
  if (!cat || !ws || !sp) return paths;

  const busCatY = Math.round(groundY - 12);
  const busSideY = Math.round(groundY + 14);

  // Storage -> Catalogue (straight down through empty col 1 row 1)
  if (partBoxes.storage) {
    const a = partBoxes.storage;
    const tx = Math.round(cat.cx - 14);
    paths.push({
      cap: 'storage',
      res: 'catalog',
      pts: [[Math.round(a.cx), a.bottom + pad], [Math.round(a.cx), busCatY], [tx, busCatY], [tx, cat.top - pad]],
    });
  }

  // Moderation -> Catalogue (straight vertical at x=50%)
  if (partBoxes.moderation) {
    const a = partBoxes.moderation;
    const tx = Math.round(cat.cx);
    paths.push({
      cap: 'moderation',
      res: 'catalog',
      pts: [[Math.round(a.cx), a.bottom + pad], [tx, cat.top - pad]],
    });
  }

  // Display -> Catalogue
  if (partBoxes.display) {
    const a = partBoxes.display;
    const tx = Math.round(cat.cx + 10);
    paths.push({
      cap: 'display',
      res: 'catalog',
      pts: [[Math.round(a.cx), a.bottom + pad], [Math.round(a.cx), busCatY], [tx, busCatY], [tx, cat.top - pad]],
    });
  }

  // Pickup -> Catalogue
  if (partBoxes.pickup) {
    const a = partBoxes.pickup;
    const tx = Math.round(cat.cx + 20);
    paths.push({
      cap: 'pickup',
      res: 'catalog',
      pts: [[Math.round(a.cx), a.bottom + pad], [Math.round(a.cx), busCatY], [tx, busCatY], [tx, cat.top - pad]],
    });
  }

  // Coordination -> Workspace (drops through clean gutter between Moderation & Display)
  if (partBoxes.coordination && partBoxes.moderation && partBoxes.display) {
    const a = partBoxes.coordination;
    const gx = Math.round((partBoxes.moderation.right + partBoxes.display.left) / 2);
    const sy = Math.round(a.fig.cy);
    paths.push({
      cap: 'coordination',
      res: 'workspace',
      pts: [[a.fig.left - pad, sy], [gx, sy], [gx, busSideY], [Math.round(ws.cx), busSideY], [Math.round(ws.cx), ws.top - pad]],
    });
  }

  // Printing -> Print spool (drops through clean gutter between Display & Pickup)
  if (partBoxes.printing && partBoxes.display && partBoxes.pickup) {
    const a = partBoxes.printing;
    const gx = Math.round((partBoxes.display.right + partBoxes.pickup.left) / 2);
    const sy = Math.round(a.fig.cy);
    paths.push({
      cap: 'printing',
      res: 'spool',
      pts: [[a.fig.left - pad, sy], [gx, sy], [gx, busSideY], [Math.round(sp.cx), busSideY], [Math.round(sp.cx), sp.top - pad]],
    });
  }

  return paths;
}

function phoneResourcePaths(partBoxes, resBoxes, canvasW, groundY) {
  const paths = [];
  const pad = 4;
  const cat = resBoxes.catalog;
  const ws = resBoxes.workspace;
  const sp = resBoxes.spool;
  if (!cat || !ws || !sp) return paths;

  const midX = Math.round(canvasW / 2);
  const leftMarginX = 4;
  const busY = Math.round(groundY + 12);

  // Storage, Moderation, Display, Pickup -> single clean center Catalogue trunk
  if (partBoxes.storage) {
    const a = partBoxes.storage;
    const sy = Math.round(a.cy);
    paths.push({
      cap: 'storage',
      res: 'catalog',
      pts: [[a.right + pad, sy], [midX, sy], [midX, cat.top - pad]],
    });
  }
  if (partBoxes.moderation) {
    const a = partBoxes.moderation;
    const sy = Math.round(a.cy);
    paths.push({
      cap: 'moderation',
      res: 'catalog',
      pts: [[a.left - pad, sy], [midX, sy], [midX, cat.top - pad]],
    });
  }
  if (partBoxes.display) {
    const a = partBoxes.display;
    const sy = Math.round(a.cy);
    paths.push({
      cap: 'display',
      res: 'catalog',
      pts: [[a.left - pad, sy], [midX, sy], [midX, cat.top - pad]],
    });
  }
  if (partBoxes.pickup) {
    const a = partBoxes.pickup;
    const sy = Math.round(a.cy);
    paths.push({
      cap: 'pickup',
      res: 'catalog',
      pts: [[a.right + pad, sy], [midX, sy], [midX, cat.top - pad]],
    });
  }

  // Coordination -> Workspace via clean left margin channel
  if (partBoxes.coordination) {
    const a = partBoxes.coordination;
    const sy = Math.round(a.cy);
    paths.push({
      cap: 'coordination',
      res: 'workspace',
      pts: [[a.left - pad, sy], [leftMarginX, sy], [leftMarginX, busY], [Math.round(ws.cx), busY], [Math.round(ws.cx), ws.top - pad]],
    });
  }

  // Printing -> Print spool straight down from row 4 col 1
  if (partBoxes.printing) {
    const a = partBoxes.printing;
    const sx = Math.round(a.cx);
    const tx = Math.round(sp.cx);
    paths.push({
      cap: 'printing',
      res: 'spool',
      pts: Math.abs(sx - tx) < 8
        ? [[tx, a.bottom + pad], [tx, sp.top - pad]]
        : [[sx, a.bottom + pad], [sx, busY], [tx, busY], [tx, sp.top - pad]],
    });
  }

  return paths;
}

function ptsToPath(pts) {
  return pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
}

function filledArrowPath(pts) {
  if (pts.length < 2) return '';
  const [x1, y1] = pts[pts.length - 2];
  const [x2, y2] = pts[pts.length - 1];
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = 7;
  const spread = 0.42;
  const ax = x2 - len * Math.cos(angle - spread);
  const ay = y2 - len * Math.sin(angle - spread);
  const bx = x2 - len * Math.cos(angle + spread);
  const by = y2 - len * Math.sin(angle + spread);
  return `M ${ax.toFixed(1)} ${ay.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)} L ${bx.toFixed(1)} ${by.toFixed(1)} Z`;
}

let activeResizeObserver = null;

export function renderMap(container, state, options, callbacks) {
  const worldId = state.world;
  const selectedCap = state.cap;
  const isResources = state.map === 'resources';
  const showFull = state.map === 'full';
  const revealDirect = options.revealDirect;
  const savedSummary = options.savedSummary || { count: 0, lastCode: '' };

  const depth = isResources ? 'resources' : showFull ? 'full' : revealDirect ? 'selected' : 'rest';
  const worldEdges = MAP_EDGES.filter((e) => edgeAppliesToWorld(e, worldId));

  // Compute main-path set and direct neighbours of selectedCap
  const mainPathCaps = new Set();
  const neighbourCaps = new Set();
  for (const e of worldEdges) {
    if (e.main) {
      mainPathCaps.add(e.from);
      mainPathCaps.add(e.to);
    }
    if (e.from === selectedCap) neighbourCaps.add(e.to);
    if (e.to === selectedCap) neighbourCaps.add(e.from);
  }

  const visibleEdges = isResources
    ? []
    : worldEdges.filter((e) => {
        if (depth === 'full') return true;
        if (depth === 'rest') return e.main;
        // Selected depth: direct edges + quiet main path context
        return e.main || e.from === selectedCap || e.to === selectedCap;
      });

  const selectedResourceId = isResources && RESOURCES ? RESOURCES.parts[selectedCap]?.uses : null;

  const nodesHtml = CAPABILITIES.map((capId) => {
    const cap = getCapability(capId);
    const wData = cap.worlds[worldId];
    const pos = MAP_POSITIONS[capId];
    const phonePos = PHONE_MAP_POSITIONS[capId];
    const presence = PRESENCE_META[wData.presence] || PRESENCE_META.proposed;
    const isSelected = (depth !== 'rest') && capId === selectedCap;
    const isNeighbour = (depth === 'selected' || (depth === 'full' && revealDirect)) && neighbourCaps.has(capId);
    const isMainPath = mainPathCaps.has(capId);
    const label = mapLabel(capId, worldId);
    const showSaved = capId === 'storage' && savedSummary.count > 0;
    const usesResource = RESOURCES ? RESOURCES.parts[capId]?.uses : null;

    // Status word appears ONLY on the selected part and on anything not built
    const showStatusWord = isSelected || !presence.built;

    const classes = ['map-node', presence.cls];
    if (isSelected) classes.push('is-selected');
    else if (isNeighbour) classes.push('is-neighbour');

    if (depth === 'rest' && !isMainPath) classes.push('is-quiet');
    if (depth === 'selected' && !isSelected && !isNeighbour) classes.push('is-dimmed');
    if (isResources && !usesResource) classes.push('is-no-resource');
    if (showSaved) classes.push('has-sim-saved');

    const resSuffix = isResources
      ? usesResource
        ? `, uses ${RESOURCES.resources[usesResource].name}`
        : ', needs no managed resource'
      : '';
    const ariaLabel = `${cap.name}: ${label.name}, ${presence.label}${resSuffix}${showSaved ? `, ${savedSummary.count} saved in simulation` : ''}`;

    return `
      <button
        type="button"
        class="${classes.join(' ')}"
        data-cap="${capId}"
        data-phone-col="${phonePos.col}"
        data-phone-row="${phonePos.row}"
        aria-pressed="${isSelected ? 'true' : 'false'}"
        aria-label="${escapeHtml(ariaLabel)}"
        style="left:${pos.x}%;top:${pos.y}%"
      >
        <span class="node-figure" aria-hidden="true">
          ${concreteIconSvg(capId, worldId)}
        </span>
        <span class="node-copy">
          <span class="node-cap">
            ${capabilityIconSvg(capId)}
            <strong>${escapeHtml(cap.name)}</strong>
          </span>
          <span class="node-concrete">${escapeHtml(label.name)}</span>
          ${showStatusWord ? `<span class="node-status" aria-hidden="true">${escapeHtml(presence.label)}</span>` : ''}
          ${showSaved ? `<span class="node-sim-saved">${savedSummary.count} saved</span>` : ''}
        </span>
      </button>
    `;
  }).join('');

  const resourcesBandHtml = isResources && RESOURCES ? (() => {
    const worldRes = RESOURCES.worlds[worldId];
    const partInfo = RESOURCES.parts[selectedCap];
    const selectedCapObj = getCapability(selectedCap);
    const itemsHtml = RESOURCE_ORDER.map((resId) => {
      const res = RESOURCES.resources[resId];
      const status = worldRes[resId];
      const statusText = RESOURCE_STATE_LABEL[status] || status;
      const isHot = selectedResourceId === resId;
      return `
        <div class="map-resource-node res-${escapeHtml(status)}${isHot ? ' is-selected-resource' : ''}" data-resource="${resId}">
          <div class="res-art" aria-hidden="true">
            <svg viewBox="0 0 84 65"><g fill="none" stroke="currentColor" stroke-width="1.35" stroke-linejoin="round">${RESOURCE_SYMBOLS[resId]}</g></svg>
          </div>
          <strong>${escapeHtml(res.name)}</strong>
          <span class="res-holds">${escapeHtml(res.holds)}</span>
          <span class="res-state">${escapeHtml(statusText)}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="map-ground-line" aria-hidden="true">
        <svg width="100%" height="9"><defs><pattern id="map-ground-hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M-4 9 5 0M5 9 14 0" fill="none" stroke="currentColor" stroke-width="0.65"/></pattern></defs><rect width="100%" height="9" fill="url(#map-ground-hatch)"/></svg>
      </div>
      <div class="map-resources-stage" aria-label="Managed resources behind these parts">
        <div class="map-resources-row">
          ${itemsHtml}
        </div>
        <div class="map-res-deps-wrap">
          <svg class="map-res-deps" aria-hidden="true"></svg>
          <span class="map-resources-dep">Catalogue and Print spool depend on Workspace.</span>
        </div>
      </div>
      <div class="map-resource-notes">
        <p class="map-resource-why"><strong>${escapeHtml(selectedCapObj.name)}:</strong> ${escapeHtml(partInfo.why)}</p>
        <p>${escapeHtml(worldRes.note)}</p>
        <p class="map-resource-disclaimer">${escapeHtml(RESOURCES.note)}</p>
        <a class="map-lab-link lab-entry" href="#view=lab&change=capacity&step=one">Inspect recorded runs in FRAME Lab →</a>
      </div>
    `;
  })() : '';

  const footerHtml = isResources
    ? ''
    : `
      <div class="map-footer" aria-label="Map key">
        <div class="map-legend">
          <span class="legend-swatch"><i class="swatch-box swatch-working" aria-hidden="true"></i>Working</span>
          <span class="legend-swatch"><i class="swatch-box swatch-simulated" aria-hidden="true"></i>Simulated</span>
          <span class="legend-swatch"><i class="swatch-box swatch-proposed" aria-hidden="true"></i>Proposed</span>
          <span class="legend-swatch legend-selected-text"><i class="swatch-box swatch-selected" aria-hidden="true"></i>Selected</span>
        </div>
        <span>${depth === 'selected' ? 'Click selected part or background to return' : 'Select any part to inspect its links'}</span>
      </div>
    `;

  container.innerHTML = `
    <div class="map-bar">
      <div class="map-view-switch" role="group" aria-label="Map view">
        <button type="button" class="map-view-btn" data-map-view="needs" aria-pressed="${!isResources ? 'true' : 'false'}">What the app needs</button>
        <button type="button" class="map-view-btn" data-map-view="resources" aria-pressed="${isResources ? 'true' : 'false'}">What must exist</button>
      </div>
      ${!isResources ? `
        <div class="map-bar-actions">
          <button type="button" class="map-toggle-btn" data-action="toggle-map-mode" aria-pressed="${showFull ? 'true' : 'false'}">
            ${showFull ? 'Return to main path' : 'Show full system'}
          </button>
        </div>
      ` : ''}
    </div>
    <div class="map-canvas" data-map-mode="${depth}">
      <svg class="map-edges" aria-hidden="true"></svg>
      <div class="map-edge-labels" aria-hidden="true"></div>
      <div class="map-parts-stage">
        ${nodesHtml}
      </div>
      ${resourcesBandHtml}
    </div>
    ${footerHtml}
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
      boxes[node.dataset.cap] = getNodeBoxes(node, canvasRect);
    });

    const paths = [];
    const labels = [];

    if (isResources && RESOURCES) {
      const resBoxes = {};
      canvasEl.querySelectorAll('.map-resource-node').forEach((el) => {
        const art = el.querySelector('.res-art') || el;
        resBoxes[el.dataset.resource] = getBox(art, canvasRect);
      });
      const groundEl = canvasEl.querySelector('.map-ground-line');
      const groundY = groundEl ? groundEl.getBoundingClientRect().top - canvasRect.top : canvasRect.height;
      const worldRes = RESOURCES.worlds[worldId];

      const resPaths = isPhone
        ? phoneResourcePaths(boxes, resBoxes, w, groundY)
        : desktopResourcePaths(boxes, resBoxes, groundY);

      // Draw non-selected paths first, selected path last so red sits crisply on top
      const ordered = [...resPaths].sort((a, b) => (a.cap === selectedCap ? 1 : b.cap === selectedCap ? -1 : 0));

      for (const item of ordered) {
        const isHot = item.cap === selectedCap;
        const resStatus = worldRes[item.res];
        const partPresence = getCapability(item.cap).worlds[worldId].presence;
        const isInactive =
          resStatus === 'missing' ||
          resStatus === 'not-in-this-run' ||
          partPresence === 'proposed' ||
          partPresence === 'absent';
        const stroke = isHot ? '#bf3426' : isInactive ? '#8a95a6' : '#164bad';
        const sw = isHot ? 1.9 : 1.3;
        const dash = isInactive ? 'stroke-dasharray="4 3.5"' : '';
        const d = ptsToPath(item.pts);
        const arrow = filledArrowPath(item.pts);

        paths.push(`<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${dash} data-res-edge="${item.cap}-${item.res}"/>`);
        if (arrow) {
          paths.push(`<path d="${arrow}" fill="${stroke}" data-res-arrow="${item.cap}-${item.res}"/>`);
        }
      }

      // Clean dependency bracket beneath the resources row: Catalogue and Print spool depend on Workspace
      const depsSvg = canvasEl.querySelector('.map-res-deps');
      const rowEl = canvasEl.querySelector('.map-resources-row');
      if (depsSvg && rowEl) {
        const rr = rowEl.getBoundingClientRect();
        const rw = Math.round(rr.width);
        const rh = 18;
        depsSvg.setAttribute('viewBox', `0 0 ${rw} ${rh}`);
        const wsEl = rowEl.querySelector('[data-resource="workspace"] .res-art');
        const catEl = rowEl.querySelector('[data-resource="catalog"] .res-art');
        const spEl = rowEl.querySelector('[data-resource="spool"] .res-art');
        if (wsEl && catEl && spEl) {
          const xWs = Math.round((wsEl.getBoundingClientRect().left + wsEl.getBoundingClientRect().right) / 2 - rr.left);
          const xCat = Math.round((catEl.getBoundingClientRect().left + catEl.getBoundingClientRect().right) / 2 - rr.left);
          const xSp = Math.round((spEl.getBoundingClientRect().left + spEl.getBoundingClientRect().right) / 2 - rr.left);
          const spMissing = worldRes.spool === 'missing' || worldRes.spool === 'not-in-this-run';
          depsSvg.innerHTML = `
            <path d="M ${xWs} 0 V 12 H ${xCat} V 0" fill="none" stroke="#164bad" stroke-width="1" opacity="0.6"/>
            <path d="M ${xCat} 12 H ${xSp} V 0" fill="none" stroke="${spMissing ? '#8a95a6' : '#164bad'}" stroke-width="1" ${spMissing ? 'stroke-dasharray="3 3"' : ''} opacity="0.6"/>
          `;
        }
      }
    } else {
      // Draw quiet edges first, hot edges last
      const ordered = [...visibleEdges].sort((a, b) => {
        const aHot = depth !== 'rest' && (a.from === selectedCap || a.to === selectedCap);
        const bHot = depth !== 'rest' && (b.from === selectedCap || b.to === selectedCap);
        return (aHot ? 1 : 0) - (bHot ? 1 : 0);
      });

      for (const e of ordered) {
        const fromCap = getCapability(e.from);
        const toCap = getCapability(e.to);
        const fromActive = ['operational', 'simulated'].includes(fromCap.worlds[worldId].presence);
        const toActive = ['operational', 'simulated'].includes(toCap.worlds[worldId].presence);
        const bothActive = fromActive && toActive;
        const isHot = (depth === 'selected' || (depth === 'full' && revealDirect)) && (e.from === selectedCap || e.to === selectedCap);
        const isQuietBg = depth === 'selected' && !isHot;
        const geom = isPhone ? phoneEdgeGeometry(e, boxes) : desktopEdgeGeometry(e, boxes);
        if (!geom) continue;

        const stroke = isHot
          ? '#bf3426'
          : isQuietBg
            ? '#cbd3df'
            : bothActive
              ? '#164bad'
              : '#8a95a6';
        const sw = isHot ? 1.9 : isQuietBg ? 1.15 : e.main ? 1.65 : 1.25;
        const dash = bothActive ? '' : 'stroke-dasharray="4 3.5"';
        const d = ptsToPath(geom.pts);
        const arrow = filledArrowPath(geom.pts);

        paths.push(
          `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" ${dash} data-edge="${e.from}-${e.to}"/>`
        );
        if (arrow) {
          paths.push(
            `<path d="${arrow}" fill="${stroke}" data-arrow="${e.from}-${e.to}"/>`
          );
        }

        // In Selected depth, label only the direct links to the selected part so they come forward cleanly
        if (isQuietBg) continue;

        const alignTransform =
          geom.align === 'left'
            ? 'translate(0, -50%)'
            : geom.align === 'right'
              ? 'translate(-100%, -50%)'
              : 'translate(-50%, -50%)';
        const clampedX = Math.max(4, Math.min(w - 4, geom.lx));
        const clampedY = Math.max(10, Math.min(h - 10, geom.ly));
        const lblClasses = ['edge-label'];
        if (isHot) lblClasses.push('is-hot');
        else if (e.main && bothActive) lblClasses.push('is-main');
        else if (!bothActive) lblClasses.push('is-muted');
        if (geom.wrap) lblClasses.push('is-wrap');

        labels.push(
          `<span class="${lblClasses.join(' ')}" data-edge-label="${e.from}-${e.to}" style="left:${clampedX.toFixed(1)}px;top:${clampedY.toFixed(1)}px;transform:${alignTransform}">${escapeHtml(e.label)}</span>`
        );
      }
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
  layoutConnectors();
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(layoutConnectors);
  }

  // View switch: "What the app needs" <-> "What must exist"
  container.querySelectorAll('[data-map-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onSetMapView(btn.dataset.mapView);
    });
  });

  // Depth switch: "Show full system" <-> "Return to main path"
  container.querySelector('[data-action="toggle-map-mode"]')?.addEventListener('click', () => {
    callbacks.onToggleMapMode();
  });

  // Clicking empty background in Selected depth returns to rest
  canvasEl.addEventListener('click', (e) => {
    if (e.target.closest('.map-node') || e.target.closest('a, button')) return;
    if (depth === 'selected') {
      callbacks.onReturnToRest();
    }
  });

  // Node selection + keyboard arrow navigation
  const nodeButtons = [...container.querySelectorAll('.map-node')];
  nodeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      callbacks.onSelectCap(btn.dataset.cap, { focusMapNode: true, toggleRest: true });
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
