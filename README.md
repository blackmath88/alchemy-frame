# FRAME

Infrastructure for experiences.

A standalone, local-first photo experience built with **Effect + Foldkit + native Alchemy** that scales from a fictional birthday to a five-station festival without rewriting the core capture workflow. Global · Cola Coca is a fictional campaign concept, not an operating global service.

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

When using the Foldkit UI on `http://127.0.0.1:41820/`, click **Connect local companion** in the runtime boundary banner to switch explicitly from browser-only storage (Memory / IndexedDB) to the live companion (SQLite + filesystem + native Alchemy). Browser and companion state are strictly separate — there is no implicit migration.

## Launching Two Independent Clients (Birthday → Festival)

With `npm run start:local` running, open two independent browser windows or tabs side-by-side:
- Station A capture booth: `http://127.0.0.1:41820/?mode=festival&view=booth&station=A`
- Station B capture booth: `http://127.0.0.1:41820/?mode=festival&view=booth&station=B`
- Festival Stage & Moderation: `http://127.0.0.1:41820/?mode=festival&view=stage`
- Infrastructure Composer: `http://127.0.0.1:41820/?mode=festival&view=composer`

The companion also prints private rotating bearer links at `http://127.0.0.1:41819/<event>/<role>#<grant>` for standalone scoped clients. Visitor QR claims survive SQLite restarts until expiry (5 minutes) or operator revocation; station/operator/display grants rotate on restart.

## Surfaces & Capabilities (V2)

| Surface / Edition | Working capabilities | Boundary |
| --- | --- | --- |
| Capture Booth | Synthetic default camera, explicit opt-in local webcam (`getUserMedia`), idempotent retry, conflict (`409`) guard, download original, SVG QR claim | Captures stay local; webcam requires explicit click |
| Infrastructure Composer | Select storage backend (`memory` / `indexeddb` / `local-filesystem`), print capability (`none` / `file-spool` / `virtual-ipp`), QR claim (`on`/`off`), stations `1..5`, wiring (`manual-effect` vs `native-alchemy`), interactive SVG Resource Graph, Plan preview (`Plan.make`) without auto-apply, Apply (`Apply.apply`), Drift/Repair, Release with retention proof, Missing Spool Binding (`503`) negative control | Offline mode shows clearly labelled browser simulation; USB UDisks2 / NAS SMB are preview-only contract fixtures |
| Stage & Moderation | Interactive 5-Station Festival Map SVG (`A–E`), artist lounge registration, stage display gallery, operator approve/withdraw, claim revoke/expire, print spool queue | Synthetic browser roles vs companion bearer grants clearly badged |
| QR Claim & Retrieval | SVG QR code + scoped claim link returning exact byte-for-byte original PNG/BMP, expiry/revocation/cross-event refusal | Loopback / same-profile only; not reachable from external LAN phones |
| Album & Receipts | Plan vs Runtime vs Receipt discrepancy inspector, paired 5-axis Manual Effect vs Native Alchemy comparison (`0` workflow diff lines), sanitized V1 + V2 evidence links | V1 evidence files remain immutable |
| Global · Cola Coca | Music, sports, and retail campaign recipes | Concept only — not an operating service |

## Evidence & Documentation

- [Stack audit (Effect / Foldkit / Alchemy)](docs/STACK-AUDIT.md)
- [Architecture and research](docs/ARCHITECTURE.md)
- [Static and local integration](docs/INTEGRATION.md)
- [Verification and handoff](docs/HANDOFF.md)
- [Publication review](docs/PUBLICATION.md)
- [Specimen contract](specimen.json)
- Fresh V2 receipts: [evidence/v2/frame-v2-comparison.json](evidence/v2/frame-v2-comparison.json) and [evidence/v2/lifecycle-receipt.json](evidence/v2/lifecycle-receipt.json) (regenerate via `npm run evidence:v2`).
