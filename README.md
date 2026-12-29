# FRAME

[The photograph that needed a stage](GENESIS.md) · how a photo booth became a question about infrastructure.

**One app. Three levels of scale.**

[Project vision](docs/FRAME-VISION.md) · [HTML build brief](docs/FRAME-HTML-MISSION.md) · [Layout references](studies/layout/README.md)

The activity stays familiar. Which lines survive the move from a birthday laptop to a festival booth and an enterprise campaign?

[Try FRAME 05](https://study.frame-05-alchemy-frame.pages.dev/) · [Walkthrough, comparison and reproducible evidence](docs/studies/frame-05/README.md)

FRAME is an interactive demonstration of Effect and Alchemy. Repeat a familiar action at a birthday, a festival and a campaign. Find the shared lines, inspect what changes around them and see what that means for the photograph.

[Follow the code and evidence](docs/EXPLAINING-SCALE.md) · Why the FRAME 05 local run applied two updates and created zero additional resources, and what the experiment actually ran.

FRAME is a working research artifact built with Effect, Foldkit and Alchemy.

![The Birthday booth with its garden replay and shutter controls](docs/evidence/v2-final/birthday.png)

| World | What you can do |
| --- | --- |
| **The Birthday** | Take a photo, retake it, save the exact original and open it again in the album. The host can decorate a copy, use the system print dialog or run a shared party with local guest invitations and an approved wall. |
| **Lakeside Festival** | Move between five booths, the grounds map, monitor wall, operator desk, approved stage and visitor pickup. Scenic replays, latest saved photos and connected clients have separate indicators. |
| **Cola Coca** | Run three fictional activations on one device. Each has its own album and approvals. The central view reads their counts. Regional infrastructure is a design study. |

![Lakeside monitor wall with local scenic footage and stage output](docs/evidence/v2-final/lakeside.png)

![Cola Coca campaign booth with the Music activation selected](docs/evidence/v2-final/cola-coca.png)

## What Alchemy contributes

**Capture → Save → Process → Deliver.** Foldkit drives the interaction. Effect services give application code a camera input, store, processing queue and delivery capabilities. Layers choose implementations. The local companion uses native Alchemy when a workspace, catalog or spool needs an owned lifecycle. Alchemy previews changes, records resource state, detects drift and reconciles it. The companion consumes the provisioned outputs. Taking a photo and publishing it are separate runtime actions.

Open **How it works** beneath the booth, then follow a saved original through its workflow, resource dependencies, source links and receipts. In the composer you can compare Manual Effect and Native Alchemy on the same workload and topology. Both produce equivalent workflow outcomes across the five tested changes. Alchemy adds reconciliation when resources persist outside the application. Conventional Effect composition is sufficient for an in-process substitution, and a browser-only decoration changes the image without changing the resource plan.

## Try the browser edition

Use Node **25.8.2** with npm **11.11.1**, the verified versions. The companion uses `node:sqlite` and the test runners execute TypeScript directly. The browser and companion keep independent lockfiles. Setup disables package scripts and installs the locked browser and companion trees separately. The [stack audit](docs/STACK-AUDIT.md) explains their peer settings.

```sh
npm ci
npm run setup
npm run build
npm run preview
```

Open `http://127.0.0.1:41820/`. This offline exhibit serves its artwork and replays from the same origin. Albums live in this browser profile. It never connects to a companion. Use **Enable webcam** to choose a consented local camera. The bundled scenic replays require H.264 decoding.

## Run the local companion

After building, run this in a terminal and stop it with Ctrl-C.

```sh
FRAME_ROOT="$(mktemp -d)" npm run companion
```

Open the **private client links** file printed in the terminal and use a different browser profile for each station, operator or display. The HTTP service listens on `127.0.0.1:41819`. The companion verifies server-issued roles and stores originals in an owned directory with a SQLite catalog. For Birthday infrastructure composition, launch with `FRAME_PROFILE=birthday`. Keep the same dedicated `FRAME_ROOT` to reopen originals after restart. Restart issues new client grants. The [companion guide](companion/README.md) covers grant rotation, scopes and configurable ports.

Connected claims and mobile invitations work on the loopback origin. Cross-device reachability, physical printing, USB/NAS provisioning and production identity remain outside the verified product. The virtual IPP queue is a real loopback protocol fixture. System print opens the browser’s print dialog.

## Explore and reproduce

| Start here | What you’ll find |
| --- | --- |
| [Browser](browser/src/frame/main.ts) and [Effect services](browser/src/core/services.ts) | Foldkit program and shared workflow contracts |
| [Companion](companion/server.mjs) and [native workspace](companion/workspace.mjs) | Scoped HTTP, Catalog, providers and runtime output bindings |
| [Architecture](docs/ARCHITECTURE.md) and [stack audit](docs/STACK-AUDIT.md) | Manual Effect versus Alchemy, code references and boundaries |
| [Reproduction](docs/INTEGRATION.md) and [handoff](docs/HANDOFF.md) | Test commands, profiles, evidence and known limits |
| [Birthday recipes](docs/BIRTHDAY-PARTIES.md) and [AV research](docs/AV-RESEARCH.md) | Optional capabilities, local experiments and open hypotheses |

```sh
npm run typecheck
npm test
npm run evidence:v2
```

For browser acceptance use Google Chrome and the Playwright driver from the root `npm ci`. The scripts in [Reproduction](docs/INTEGRATION.md) use generated media and isolated local storage. The comparison command writes a new pair of receipts to a temporary directory.

## Contributing, credits and licence

Issues are open for observations, reproduction reports and architectural critique. The program follows Foldkit’s model, message, update and view conventions. [Foldkit conventions](FOLDKIT.md)

FRAME photographs its bundled replays from locally rendered CC0 Poly Haven panoramas. Photographer credits and source hashes are in [Camera inputs](docs/CAMERA-SOURCES.md). The public repository has no project-wide licence. Third-party material retains its terms. [Publication review](docs/PUBLICATION.md) · [Third-party notices](THIRD-PARTY-NOTICES.md)
