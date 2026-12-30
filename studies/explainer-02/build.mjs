#!/usr/bin/env node
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as buildExcerpts } from './build-excerpts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const frame04Dir = path.join(repoRoot, 'studies', 'frame-04');
const sharedDir = path.join(frame04Dir, 'shared');
const distDir = path.join(__dirname, 'dist');

function toDataUrl(filePath) {
  const ext = path.extname(filePath);
  const mime = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' }[ext];
  const b64 = fs.readFileSync(filePath).toString('base64');
  return `data:${mime};base64,${b64}`;
}

function buildEmbeddedFrame04() {
  let css = fs.readFileSync(path.join(sharedDir, 'frame.css'), 'utf8');
  css = css
    .replaceAll('url(dm.woff2)', `url(${toDataUrl(path.join(sharedDir, 'dm.woff2'))})`)
    .replaceAll('url(map.webp)', `url(${toDataUrl(path.join(sharedDir, 'map.webp'))})`);
  css += `
header nav,footer{display:none!important}
header{grid-template-columns:1fr auto!important;padding:8px 4%!important}
header strong{font-size:19px!important}
main{padding:6px 0 18px}
.case .photo,.instrument .finder .photo,.tent .photo{aspect-ratio:1.48}
.detail figure{max-width:340px!important;margin:6px auto!important}
#status{top:10px!important;bottom:auto!important}
.world:has(.v-map) header{margin:8px 3%}
.park{min-height:335px}
.legend{margin:8px 3%}
@media(max-width:500px){.hardware{margin-top:18px}.case{padding-bottom:10px}.shutter span{width:52px}.tools:not(:empty){padding:6px}.optics{min-width:0}}
`;

  const scenesJs = fs
    .readFileSync(path.join(frame04Dir, 'fixtures', 'scenes.js'), 'utf8')
    .replace('export const', 'const');
  const frameJsRaw = fs.readFileSync(path.join(sharedDir, 'frame.js'), 'utf8');
  const frameJsBody = frameJsRaw.slice(frameJsRaw.indexOf('\n') + 1);
  let js = `${scenesJs}\n${frameJsBody}`;
  js = js
    .replaceAll('location.search', "'mode=MODEHERE'")
    .replaceAll('../shared/${p.src}', '${images[p.src]}')
    .replaceAll("history.replaceState(null, '', '?' + query)", 'void 0')
    .replaceAll('localStorage.', 'albumMemory.')
    .replaceAll('Bühne ↗', 'Bühne');
  js += `
const __worldId = 'WORLDIDHERE';
let __lastAction = '';
function __postToParent(payload) {
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(payload, '*');
    }
  } catch {}
}
function __summarizeRaw(raw) {
  try {
    const parsed = JSON.parse(raw);
    const photos = Array.isArray(parsed.photos) ? parsed.photos : [];
    const first = photos[0];
    const lastCode = first && first.station && typeof first.seq === 'number'
      ? first.station + '·' + String(first.seq).padStart(4, '0')
      : '';
    return { count: photos.length, lastCode };
  } catch {
    return { count: 0, lastCode: '' };
  }
}
albumMemory.onSet = function(k, v) {
  const sum = __summarizeRaw(v);
  __postToParent({
    type: 'frame04:saved',
    world: __worldId,
    key: String(k),
    raw: String(v),
    count: sum.count,
    lastCode: sum.lastCode,
    action: __lastAction || 'save',
  });
};
window.addEventListener('message', (e) => {
  if (e.source !== window.parent) return;
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'frame04:hydrate' && d.world === __worldId && typeof d.raw === 'string') {
    const targetKey = typeof d.key === 'string' && d.key ? d.key : key;
    albumMemory.store['WORLDKEYHERE:' + targetKey] = d.raw;
    db = read();
    render();
  }
});
document.addEventListener('click', (e) => {
  const doEl = e.target.closest('[data-do]');
  if (doEl) {
    __lastAction = doEl.dataset.do || '';
    __postToParent({
      type: 'frame04:action',
      world: __worldId,
      action: __lastAction,
      station: Array.isArray(station) ? String(station[0] || '') : '',
    });
  }
  if (e.target.closest('a[href*="view=stage"]')) {
    e.preventDefault();
    go('stage');
    const close = document.createElement('button');
    close.textContent = '← Zurück';
    close.style = 'position:fixed;z-index:100;top:10px;left:10px;background:white;color:black;padding:6px 10px;border:1px solid #111';
    close.onclick = () => { close.remove(); go('map'); };
    root.append(close);
  }
}, true);
__postToParent({ type: 'frame04:ready', world: __worldId, key });
`;

  const mediaNames = ['party.webp', 'artist.webp', 'gate.jpg', 'lakeshore.jpg', 'meadow.jpg', 'market.jpg', 'lounge.jpg'];
  const media = {};
  for (const name of mediaNames) {
    media[name] = toDataUrl(path.join(sharedDir, name));
  }

  const childHtml =
    `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<style>${css}</style><body class="STYLEHERE"><div id="app"></div><div role="status" id="status"></div>` +
    `<script type="module">` +
    `const albumMemory={store:{},onSet:null,getItem(k){return this.store['WORLDKEYHERE:'+k]||null},setItem(k,v){this.store['WORLDKEYHERE:'+k]=String(v);if(typeof this.onSet==='function')this.onSet(k,String(v));}},` +
    `images=${JSON.stringify(media)};\n${js}` +
    `</script></body></html>`;

  const outJs =
    `// Generated by build.mjs from studies/frame-04/ (German synthetic apps).\n` +
    `export const EMBEDDED_FRAME04_HTML = ${JSON.stringify(childHtml)};\n`;
  fs.writeFileSync(path.join(__dirname, 'src', 'embedded-apps.generated.js'), outJs, 'utf8');
}

function stripModuleSyntax(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');
}

function bundleAppJs() {
  const orderedFiles = [
    path.join(__dirname, 'content.generated.js'),
    path.join(__dirname, 'src', 'state.js'),
    path.join(__dirname, 'src', 'content.js'),
    path.join(__dirname, 'src', 'story.js'),
    path.join(__dirname, 'src', 'illustrations.js'),
    path.join(__dirname, 'src', 'render-code.js'),
    path.join(__dirname, 'src', 'render-compare.js'),
    path.join(__dirname, 'src', 'render-camera.js'),
    path.join(__dirname, 'src', 'render-inspector.js'),
    path.join(__dirname, 'src', 'render-entrance.js'),
    path.join(__dirname, 'src', 'story-art.js'),
    path.join(__dirname, 'src', 'render-story.js'),
    path.join(__dirname, 'src', 'render-map.js'),
    path.join(__dirname, 'src', 'render-app.js'),
    path.join(__dirname, 'src', 'render-lab.js'),
    path.join(__dirname, 'src', 'lab.js'),
    path.join(__dirname, 'src', 'main.js'),
  ];

  const chunks = orderedFiles.map((filePath) => {
    const rel = path.relative(__dirname, filePath);
    const raw = fs.readFileSync(filePath, 'utf8');
    return `// --- ${rel} ---\n${stripModuleSyntax(raw)}`;
  });

  const bundled = `(function(){\n'use strict';\n${chunks.join('\n\n')}\n})();\n`;
  fs.writeFileSync(path.join(distDir, 'app.js'), bundled, 'utf8');
}

// The embedded apps are inline documents and inherit the page's policy, so each of their three scripts is allowed by its digest.
async function writeHeaders() {
  const { WORLD_META, fillEmbeddedApp } = await import('./src/content.js');
  const { EMBEDDED_FRAME04_HTML } = await import('./src/embedded-apps.generated.js');
  const digests = Object.keys(WORLD_META).map((world) => {
    const script = fillEmbeddedApp(EMBEDDED_FRAME04_HTML, world).match(/<script type="module">([\s\S]*)<\/script>/)[1];
    return `'sha256-${createHash('sha256').update(script).digest('base64')}'`;
  });
  const policy = [
    "default-src 'none'", `script-src 'self' ${digests.join(' ')}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "font-src 'self' data:",
    "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'self'",
  ];
  fs.writeFileSync(path.join(distDir, '_headers'), `/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
  Permissions-Policy: camera=(), microphone=(), geolocation=(), display-capture=(), usb=()
  Content-Security-Policy: ${policy.join('; ')}
`);
  fs.writeFileSync(path.join(distDir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
}

async function main() {
  const excerpts = buildExcerpts({ root: repoRoot });
  buildEmbeddedFrame04();
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  bundleAppJs();
  for (const name of ['styles.css', 'map.css', 'compare.css', 'story.css', 'lab.css', 'camera.css']) fs.copyFileSync(path.join(__dirname, 'src', name), path.join(distDir, name));
  fs.cpSync(path.join(__dirname, 'fonts'), path.join(distDir, 'fonts'), { recursive: true });
  fs.copyFileSync(path.join(__dirname, 'src', 'index.html'), path.join(distDir, 'index.html'));
  await writeHeaders();
  // Several megabytes of synthetic photos. The page fetches them when it first shows an app.
  const { EMBEDDED_FRAME04_HTML } = await import('./src/embedded-apps.generated.js');
  fs.writeFileSync(path.join(distDir, 'apps.js'), `window.frame04Html = ${JSON.stringify(EMBEDDED_FRAME04_HTML)};\n`);
  console.log(
    `Wrote ${path.relative(process.cwd(), distDir)}/index.html with ${Object.keys(excerpts).length} checked excerpts.`
  );
}

await main();
