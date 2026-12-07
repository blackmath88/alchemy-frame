# FRAME

Infrastructure for experiences.

A standalone, local-first photo experience that grows from a fictional birthday to a five-station festival. Global · Cola Coca is a fictional campaign concept, not an operating global service.

## Run

Use Node **25.8.2** (the tested runtime; native SQLite and TypeScript stripping are required) and npm. From a clean checkout:

```sh
npm run setup
npm run typecheck
npm test
npm run build
npm run preview
```

Open http://127.0.0.1:41820/. The birthday defaults to memory; choose Device album for IndexedDB. Festival offers stations A–D, an operator-registered artist station E, claim, stage and operations views. Browser roles are synthetic; the album is scoped to the browser origin/profile and bounded to 40 images. Inspect architecture exposes operation receipts. The Global chapter is explicitly a sketch.

For the independent local companion, in a second terminal:

```sh
FRAME_ROOT="$(mktemp -d)" npm run companion
```

Open one of the private links printed by that process at http://127.0.0.1:41819. Keep the printed directory and use the same absolute FRAME_ROOT to restart. Stop with Ctrl-C. Station/operator/display grants rotate on restart. Visitor claims survive SQLite reopening until expiry (five minutes) or revocation. The QR and text link retrieve the same original on loopback; this does not make a phone on another device reachable.

The companion defaults to synthetic PNGs. Camera and folder access require separate explicit buttons. File-spool submission writes a durable digital file; it does not print paper. Data and native Alchemy state stay in the selected local directory. Release tests retain original files and the ownership marker.

## Editions and boundaries

| Edition | Working capabilities | Boundary |
| --- | --- | --- |
| Browser birthday | Capture, save to memory/IndexedDB, download | Synthetic camera and roles |
| Browser festival | Shared same-origin albums, digital processing, scoped ticket, moderation and stage | Same browser profile; 40-photo bound |
| Local companion | Effect HTTP, SQLite, filesystem originals, QR retrieval, A–E station grants, independent clients, moderation, digital spool | Loopback; server grants; no physical printer |
| Global · Cola Coca | Music, sports and retail campaign recipes | Concept only |

The browser uses the pinned Effect capture/store/process/print contracts. The companion preserves its separate server catalog and native Alchemy workspace/catalog/spool resources. These are two host implementations, not a claim that browser state migrates to the server.

See [architecture and research](docs/ARCHITECTURE.md), [integration](docs/INTEGRATION.md), [verification and provenance](docs/HANDOFF.md), and [publication review](docs/PUBLICATION.md). The specimen contract is [specimen.json](specimen.json). No private source repository or Git history is required to install, test, build or launch.
