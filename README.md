# FRAME

Infrastructure for experiences.

One application. Three worlds. **The Birthday** is a private photo booth with a persistent album. **Lakeside Festival** adds five camera stations, a shared catalog, moderation, a public stage and optional digital printing. **Cola Coca Global Campaign** runs three fictional activations on one device. Each world has a **How it works** view with its workflow, resources and evidence.

In a booth, use **Enable webcam** inside the display or keep the staged input. **Full screen** expands that display. Save a photograph, then choose **Print photo…** for the system print dialog, or use **Queue digital print** when the event has a digital queue. **Inside this booth** shows camera, workflow, storage, printer and recent receipts.

Open `?mode=festival&view=operator` for the festival control room. Browser rehearsals show other active tabs in that event on this profile. A connected operator sees authenticated station clients and stage displays. Each station tile shows its latest saved image. The companion never streams cameras to the operator.

## Quick Start (Offline Static Browser Build)

Use Node **25.8.2** (native `node:sqlite` and TypeScript stripping required) and npm. From a clean checkout:

```sh
npm run setup
npm run typecheck
npm test
npm run build
npm run preview
```

Open `http://127.0.0.1:41820/` (configurable via `FRAME_BROWSER_PORT`). The static build (`browser/dist/`) has zero network capability (`CSP connect-src 'none'`) and makes zero failed network calls when embedded offline (for example at `/playgrounds/frame/`).

## Local Full-Stack Mode (Browser UI + Loopback Companion)

To run the unified Foldkit Operator UI together with the local Effect HTTP + SQLite + native Alchemy companion (with `/api/frame/*` proxied over loopback):

```sh
npm run start:local
```

Optional environment variables:
- `FRAME_BROWSER_PORT` (default `41820`) — Vite UI port on `127.0.0.1`
- `FRAME_PORT` (default `41819`) — local companion port on `127.0.0.1`
- `FRAME_ROOT` (default temporary directory) — persistent local directory for SQLite, originals, spool, and native Alchemy `.alchemy/state`

Stop both processes cleanly with `Ctrl-C`.

Or start only the standalone companion in a separate terminal:

```sh
FRAME_ROOT="$(mktemp -d)" npm run companion
```

## Run the festival with independent clients

Build the browser bundle first. The companion prints the path to a private client file. Open its Foldkit links in separate browser profiles for station A, station B, the operator and the stage. These links use the companion port and supply a rotating grant. Each tab adopts its server-issued identity. The station saves originals, the operator moderates, and the stage refreshes its approved feed. A visitor can use a scoped claim until expiry or revocation. Browser-only routes open separate synthetic workspaces.

## Reproduce the browser checks

With Chrome installed, run `npm ci` in the repository root for the pinned Playwright driver. After `npm run build`, run `node scripts/runtime-browser-check.mjs` for the independent clients, generated video, quota failure and grant rotation. With the local UI running, `npm run test:originals` checks a full browser restart and download. `node scripts/check-worlds.mjs` exercises all worlds and writes desktop and mobile screenshots. Set `FRAME_ACCEPTANCE_URL` to select another loopback UI.

## Surfaces & Capabilities (V2)

| Surface / Edition | Working capabilities | Boundary |
| --- | --- | --- |
| Capture Booth | Synthetic default camera, explicit opt-in local webcam (`getUserMedia`), idempotent retry, conflict (`409`) guard, download original, SVG QR claim | Captures stay local; webcam requires explicit click |
| Infrastructure Composer | Select storage backend (`memory` / `indexeddb` / `local-filesystem`), print capability (`none` / `file-spool` / `virtual-ipp`), QR claim (`on`/`off`), stations `1..5`, wiring (`manual-effect` vs `native-alchemy`), interactive SVG Resource Graph, Plan preview (`Plan.make`) without auto-apply, Apply (`Apply.apply`), Drift/Repair, Release with retention proof, Missing Spool Binding (`503`) negative control | Offline mode shows clearly labelled browser simulation; USB UDisks2 / NAS SMB are preview-only contract fixtures |
| Stage & Moderation | Interactive 5-Station Festival Map SVG (`A–E`), artist lounge registration, stage display gallery, operator approve/withdraw, claim revoke/expire, print spool queue | Synthetic browser roles vs companion bearer grants clearly badged |
| QR Claim & Retrieval | SVG QR code + scoped claim link returning exact byte-for-byte original PNG/BMP, expiry/revocation/cross-event refusal | Loopback / same-profile only; not reachable from external LAN phones |
| Album & Receipts | Plan vs Runtime vs Receipt discrepancy inspector, paired 5-axis Manual Effect vs Native Alchemy comparison (`0` workflow diff lines), sanitized V1 + V2 evidence links | V1 evidence files remain immutable |
| Global · Cola Coca | Music, Sports and Retail albums, activation review, atomic count projections and central overview | One browser profile. Regional IAM and distributed services are design studies |

## Evidence & Documentation

- [Stack audit (Effect / Foldkit / Alchemy)](docs/STACK-AUDIT.md)
- [Architecture and research](docs/ARCHITECTURE.md)
- [Static and local integration](docs/INTEGRATION.md)
- [Verification and handoff](docs/HANDOFF.md)
- [Publication review](docs/PUBLICATION.md)
- [Specimen contract](specimen.json)
- Fresh V2 receipts: [evidence/v2/frame-v2-comparison.json](evidence/v2/frame-v2-comparison.json) and [evidence/v2/lifecycle-receipt.json](evidence/v2/lifecycle-receipt.json) (regenerate via `npm run evidence:v2`).

## Birthday to Lakeside

Open `?mode=birthday` for the booth and persistent album. Open `?mode=festival` for the organiser, then select a station to operate the same booth. Process and approve an artist photo to put it on the stage. Under each application you can inspect how the saved original reaches its audience.

[Private companion and static integration](docs/INTEGRATION.md) · [Camera sources and reproduction](docs/CAMERA-SOURCES.md) · [Desktop and mobile screenshots](docs/evidence/birthday-to-festival)
