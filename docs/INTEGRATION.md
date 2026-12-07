# Static and local integration

## Embedding the offline edition

Build with `npm run build` and copy the contents of `browser/dist/` to a static prefix (for example `/playgrounds/frame/`). Keep `scenery/`, `docs/`, `source/`, `provenance/`, `app.js`, `style.css`, `garden.svg`, `grounds.svg`, `evidence/`, `THIRD-PARTY-NOTICES.md`, `worlds/`, and `dependency-licenses.md` together. Relative asset paths support any nested prefix.

The static `browser/dist/index.html` ships with `CSP connect-src 'none'`, loads its scripts, clips and posters from the same static origin, and never silently connects to a companion process.

Entry query parameters:
- `./?mode=birthday` (persistent IndexedDB album) and `./?mode=birthday&store=device` (IndexedDB album)
- `./?mode=festival` opens the organiser. `./?mode=festival&view=kiosk&station=A` opens a dedicated booth display.
- `./?mode=festival&view=booth|composer|stage|operations|claim|receipts&station=A..E`
- `./?mode=campaign&tenant=music|sports|retail` and `./?mode=campaign&view=central` (device-local simulation)

## Local Companion & Configurable Ports

When running locally with the companion:

```sh
FRAME_PORT=41819 FRAME_BROWSER_PORT=41820 npm run start:local
```

- Default ports: `41820` (browser UI, `FRAME_BROWSER_PORT`) and `41819` (companion, `FRAME_PORT`).
- `browser/vite.config.ts` proxies `/api/frame/*`, `/festival/original/*`, and `/birthday/original/*` to `http://127.0.0.1:${FRAME_PORT || 41819}`.
- The companion binds `127.0.0.1` only, enforces loopback `Host` and `Origin` checks, serves the unified Foldkit UI on same-origin `GET /` when `browser/dist/app.js` is built, and writes private scoped launcher links into the owned runtime directory.
- Do not include rotating bearer links, visitor claim tokens, or host directory paths in public manifests or screenshots.

## Nested-Prefix Static Acceptance

```sh
frame_site="$(mktemp -d)"
mkdir -p "$frame_site/playgrounds/frame"
cp -R browser/dist/. "$frame_site/playgrounds/frame/"
python3 -m http.server 41821 --bind 127.0.0.1 --directory "$frame_site"
```

Verify `./?mode=birthday`, `./?mode=festival&view=composer`, `./?mode=festival&view=stage`, `./?mode=festival&view=receipts`, `./?mode=vision`, `evidence/v2/frame-v2-comparison.json`, and `evidence/v2/lifecycle-receipt.json`.

## Pinned Dependency Isolation

Browser pins remain `effect@4.2.0`, `@effect/platform-browser@4.2.0`, and `foldkit@0.170.0` (with the explicit Foldkit peer accommodation override). Companion pins remain `effect@4.1.4`, `@effect/platform-node@4.1.4`, and `alchemy@2.0.0-beta.87`. Keep these two installations isolated.
