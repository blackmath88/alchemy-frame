# Reproduce FRAME locally

Use Node 25.8.2, npm 11.11.1 and Google Chrome for browser acceptance. Start from a clean checkout.

```sh
npm ci
npm run setup
npm run typecheck
npm test
npm run build
```

## Browser exhibit

```sh
npm run preview
```

The loopback preview listens on `http://127.0.0.1:41820/` by default. For an integration, copy the complete `browser/dist/` tree to the chosen static prefix. All product asset paths are relative. Keep `dependency-licenses.md` and `THIRD-PARTY-NOTICES.md` with the build. The static entry uses `connect-src 'none'` and does not accept companion grant or invitation credentials. The parent site need only provide an iframe or link. It should set the iframe’s permissions deliberately if offering browser camera or fullscreen.

| Surface | Route relative to the built app |
| --- | --- |
| Birthday booth and album | `?mode=birthday`, `?mode=birthday&view=album` |
| Birthday party settings | `?party=setup&event=birthday` |
| Lakeside grounds and monitor wall | `?mode=festival`, `?mode=festival&perspective=wall` |
| Dedicated festival station | `?mode=festival&view=kiosk&station=A`, through station `E` |
| Stage and visitor | `?mode=festival&view=stage`, `?mode=festival&view=claim` |
| Composer | `?mode=festival&view=composer` |
| Cola Coca activations and rollup | `?mode=campaign&tenant=music`, `?mode=campaign&view=central` |

Add `shell=application` to a Birthday or festival route to open the app without the architecture section.

## Local companion

See the [companion guide](../companion/README.md) for the private client launcher. The production bundle is served on the companion’s own origin. For development, `npm run start:local` also runs the Vite UI on `127.0.0.1:41820`. `FRAME_PORT` and `FRAME_BROWSER_PORT` control the respective loopback listeners. The companion checks Host and Origin, and only accepts event, role and station grants it issued. Use separate browser contexts for station and operator work.

## Browser and lifecycle checks

With `npm run preview` running in a different terminal, run the static checks from the root. Set `FRAME_ACCEPTANCE_URL` to another loopback URL, including a nested static prefix, if needed. `FRAME_PROOF_DIR` can select a fresh screenshot and receipt directory. Generated proof goes to temporary directories by default.

```sh
npm run test:originals
node scripts/check-worlds.mjs
node scripts/check-booth-shell.mjs
node scripts/check-scenic-inputs.mjs
FRAME_ACCEPTANCE_URL=http://127.0.0.1:41820/ node docs/evidence/lab-shell/check.mjs
```

The connected checks launch and stop their own listeners with test-owned storage. The Birthday browser check uses Core Image for QR decoding when available on macOS.

```sh
node scripts/runtime-browser-check.mjs
npm run test:party
node scripts/check-festival-publication.mjs
npm run evidence:v2
```

The comparison writes a new pair of JSON receipts to a temporary directory, or use `npm run evidence:v2 -- /path/to/new/evidence-directory`. The optional account study uses its separate install. Its sessions exercise event memberships independently of the companion’s production-shaped bearer grants.

```sh
npm ci --prefix companion/auth-study --ignore-scripts --legacy-peer-deps
npm run test:party-auth
FRAME_BIRTHDAY_AUTH_STUDY=1 npm run test:party
```

For a locally assembled Alchemy Lab at `http://127.0.0.1:43334/`, run `node scripts/check-family-lab.mjs`. It expects the Lab launch links and its `/frame/index.html` artifact. The standalone checks above use no Lab checkout.
