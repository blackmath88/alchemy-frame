# FRAME V2 handoff

## HTML explainer 02 · ready for the owner's visual review

[Review copy](https://frame-html-explainer-02.imbodi55.workers.dev/) · [Study, commands and direct links](../studies/explainer-02/README.md) · [Evidence index](../studies/explainer-02/EVIDENCE.md) · branch `study/frame-html-explainer-02`, built on PR 14 at `5ab1531`. Not merged, no Effect UI port. Earlier studies, receipts and previews are unchanged.

**What is new.** Alchemy and Effect each have an experiment a visitor can operate. The map answers a second question, what must exist. Every comparison opens with an answer and an overview. Booth, people and scenes were redrawn by one set of rules. On a 390 px phone the folded Camera comparison is about 1,220 px tall instead of 5,644.

**What was learned about Alchemy.** An update in a plan means “this may change”. From one booth to five it planned two and wrote one file. It repairs what a provider checks and misses what nobody checks. The provider decides what a resource is, what is compared and what removal deletes.

**Design decisions worth keeping.** The floor line: what guests see above, what Alchemy manages below, and the two never counted together. Resources keep their place between steps. A sentence first, numbers second, source folded. Recorded facts are never typed into rendering code. Red marks only the visitor's choice.

**Checked on 30 December 2026**, Node 25.8.2 on macOS, desktop browsers with emulated phone sizes and touch. Repository typecheck and build, 20 browser and 16 companion tests. For the study 18 content tests, and in Chromium, Firefox and WebKit: 71 general checks, the two experiments, 588 layouts at twelve widths including 200 % zoom, and 98 accessibility scans without a violation. The review copy passed 48 visitor checks per browser and equals the local build file by file. A fresh clone reproduced the recording and the build.

**Reviewed by models, not people.** Three read-only reviews (newcomer, TypeScript, infrastructure) and three judges from other labs found factual errors, which were checked against the source, corrected and tested. The judges saw the build before those corrections.

**Limits.** No newcomer, physical phone or screen reader has tried it. The German apps still look like another product. The camera stage is a drawing of the source. In the shutter command a plain parameter would do; Storage is the stronger case for Effect.

**For the Effect UI port.** Keep `experiments/`, `content/` and `lens/` as they are. Port the lab stage first: it has the clearest state (experiment, step, open evidence), all of it in the URL. Then the camera stage, then the map. A small change to FRAME's provider is worth its own review: name the folder as stable, and let the print queue provider check that its folder exists.

## HTML explainer 01 · reviewed, continued in 02

[Study, local command and direct links](../studies/explainer-01/README.md) · [Evidence index](../studies/explainer-01/EVIDENCE.md) · branch `study/frame-html-explainer-01` from `dbe9fc0`. Nothing merged, deployed or ported to Effect UI. Only this file and `studies/explainer-01/` changed.

**What exists.** An entrance with one booth drawn in three worlds, a workspace with a stable nine-part map, seven story scenes, the three FRAME 04 apps, and a three-way source comparison for all nine capabilities. The build reads 101 excerpts from the pinned files and fails with the name of every excerpt whose source changed.

**Checked on 30 December 2026.** Node 25.8.2 on macOS. Typecheck and build passed, 20 of 20 browser tests and 16 of 16 companion tests passed. The known `print.digest` difference did not appear on this machine, and the archived receipt is untouched. The study has 13 content tests and a browser acceptance run of 71 checks, which passed in Playwright's Chromium, Firefox and WebKit: all 135 world, capability and depth routes at 1440 and 390 px, page overflow at eight widths from 320 to 1440 px, map text size and label overlaps, history, focus, app capture and separate albums, reduced motion, console errors and network requests.

**Findings from the source.** The same shutter command runs in the three Foldkit worlds, with a different input each time: garden replay or webcam, a replay per station, or a generated image. No professional cabin adapter exists. FRAME 05 starts from a finished file and says nothing about cameras. The browser print rehearsal and the native spool test are two experiments.

**Limits.** No physical phone, screen reader, camera, printer or display was used. No newcomer has tried the three-second and ninety-second goals. The embedded apps keep their German interface and store scene descriptions for the current tab, not image files. Two excerpts that quote the same line fail together by design. Perplexity models built first versions and judged them at the owner's request; their findings were reproduced before they were fixed.

## Explainer layout study 04 · direction accepted

Read the [project vision](FRAME-VISION.md) and [next HTML mission](FRAME-HTML-MISSION.md). [Build both references](../studies/layout/README.md). Preserve 03’s structure and 04’s richer explanation. Next priorities are the entrance, a cleaner expandable map and a three-way code comparison. App styling remains open. This decision changes documentation only.

Chromium smoke checks covered six widths from 320 to 1440, four inspector views, all three app launches, synthetic capture/save, campaign album separation and return to the Birthday album. Typecheck and build passed. On Linux with Node 24.24.0 and 26.12.0, 20 browser tests and 15 of 16 companion tests passed. The baseline native05 deep comparison differs at print.digest only. The generated syntheticPng(45,1) digest starts with 66238e17, archived e77e9916. Job state 9 and one completed digital job matched. Cause unconfirmed. Preserve the original receipt for separate reproduction work.

The collection opens into The Birthday, Lakeside Festival and the Cola Coca simulation. The standalone artifact and the loopback companion share the Foldkit product. The independent native Alchemy resource lifecycle and the comparable Manual Effect experiment remain available from the product’s architecture view.

## Issue #1 closeout

| Scope | Disposition |
| --- | --- |
| Three worlds and P0 product shell | Implemented. Desktop and mobile browser acceptance covers world entry, keyboard navigation, standalone routes, viewport fullscreen fallback and the workflow inspector. The Lab integration is verified separately against its pinned artifact. |
| P0 festival grounds, monitor wall and stage | Implemented. Five scoped browser clients take and retrieve originals. The replay wall releases decoders on navigation, offscreen and in reduced motion. The stage reads approved photos separately from presence and replay. |
| P1 Birthday party | Implemented for browser-local and loopback use. Recipes, explicit planning, bounded guest intake, approved photo wall, original/derivative choice and recurring albums work. Independent host, guest and display contexts exercise approval, withdrawal and restart. Recurring albums keep distinct scopes. The account study is separate from album authority. |
| P1 phone reachability and family accounts | Partial. The invitation and mobile capture view work with independent Chromium clients on the loopback service. External devices need a reachable private secure origin. Shared accounts require a production trust and recovery model. |
| Alchemy comparison | Implemented. Native workspace, catalog and spool outputs are consumed by the runtime. The same workload compares station volume, substitution, structural capability, lifecycle and authority. Client-only decorations produce a new derivative with an empty resource plan. |
| P2 festival extras | Implemented locally. Website and mobile approved feeds, export, overlay and synthetic shirt receipt. The static guest-ticket exercise and second festival use isolated browser data. |
| P2 AV and physical resources | Bounded research. Bitfocus covers one generated read against a pinned router, OBS covers a recorded WebSocket protocol fixture, and a native provider reconciles an owned display descriptor. Real OBS operation, venue networking, mounts, printers, commerce and regional infrastructure are future work. |
| Superseded directions | The collection replaces the early default booth route. Cola Coca runs as a local simulation. The current owner authorization replaces the earlier merge hold for FRAME PR #2. |

## Closeout changes

- The static build ignores companion credentials, including injected URL fragments and same-origin stored grants. Real companion pages and the local Vite entry explicitly opt in.
- Birthday verifies bounded PNG scanlines, quota and rate, and preserves exact originals. The companion disables retired station scopes on its selected profile and retires persisted retrieval claims when QR capability is disabled. Restoring QR issues fresh claims. The photos remain.
- The connected composer reads observed capabilities and preserves its principal through apply. Native plan reports distinguish configuration changes from registration drift, apply and release run serially in the service, and a no-op keeps an existing IPP listener. The missing-binding probe leaves the photo catalog untouched.
- Replaced stale release-era descriptions, documented the independent install paths and restored browser selectors whose wording had drifted. Reproduction scripts write fresh proof to temporary directories. Provenance, prior receipts and scoped research scripts were retained. The tree has no tracked installations, builds or runtime stores.

See [Reproduction](INTEGRATION.md) for commands, [Stack audit](STACK-AUDIT.md) for source references and [Publication review](PUBLICATION.md) for the owner’s licence decision.

## Fresh verification

Node 25.8.2, npm 11.11.1 and Chrome 158 on macOS. A clean candidate checkout passed root installation, setup, typecheck, 20 browser tests, 14 companion tests and production build. The separate Better Auth tree passed one event-membership test. Existing browser acceptance exercised the nested static prefix, all five independent station clients, reduced motion and keyboard entry, original PNG readback after browser and companion restart, approval and withdrawal, print-sheet bytes and capability boundaries. Offline checks observed zero off-origin requests. This host used the in-window fullscreen fallback. Physical devices, external phone reachability and production infrastructure were outside the run.

The paired run used the same workflow on both compositions and reported zero workflow diff lines. Native evidence covers create, no-op, configuration change, drift and repair, release with retained data, and refusal when the print binding is omitted. The AV suite reproduced the OBS protocol fixture and the pinned Bitfocus SDK read. Bitfocus’s optional study ran on Node 25.8.2 in this run, outside its transitive packages’ declared engine ranges. Use the study’s documented Node 26 version for a supported install.

[Final verification receipt](../evidence/v2/final-verification.json) · [Fresh comparison](../evidence/v2/final-native-comparison.json) · [Fresh lifecycle](../evidence/v2/final-native-lifecycle.json)

## Earlier handoff entries

The entries below document their original revisions and verification runs.

# FRAME extraction handoff — 7 December 2026

Implemented as a deliberately selected standalone tree; not committed or published. The original source checkout was read only and remains clean.

Source integration revision: 6b5d947ba49999027ab990ef7bc0fac444c6be5c. FRAME product revision: 5639c12d2fdf1a6062df540bc2e8233b4f7e9918. Gallery lineage: 34879e9777aa580efa16e2479817196a2d183ba4. Benchmark core: 59b99aef2137c5fc62385821043cc744f5fd4633. Per-file original blob hashes are in provenance/source-files.json; selected-tree hashes are in provenance/export-files.json. These identifiers preserve lineage without copying private history or private repository access requirements.

Changes from source: selected only FRAME; moved browser core imports to committed local modules; replaced companion Git-show image acquisition with a local file read; removed unrelated gallery dependencies, worker/guest tooling and private multi-project importer; pruned the browser lock while keeping dependency versions; added root setup/launch scripts and lock; built a FRAME-only static entry; changed gallery navigation to FRAME and local evidence; added tagline and Global label. Runtime domain/catalog/provider behavior is unchanged. Documentation is a focused synthesis, not a copy of conversations or coordination logs.

Verified twice (selected tree and an independent temporary copy with no .git, parent modules or generated assets): offline clean package installs, browser TypeScript check, all seven exported tests (one browser domain; six companion), and Vite production build. Tests cover original-byte identity, duplicates/conflicts, independent writer processes, catalog reopen, all five station grants, moderation/withdrawal, claim expiry/revocation/event isolation, selected-volume identity/disconnect, synthetic USB/NAS shape matching, native lifecycle and manual/native outcome equality. The production bundle is approximately 328 kB before gzip. See evidence/extraction-checks.json for actual command exits/output.

No fresh interactive browser acceptance, camera, folder picker, physical print, LAN/phone, USB/NAS device, or public endpoint test occurred during extraction. Historical evidence/recorded/restart.json records earlier independent loopback clients, QR decode, 104603 original bytes and SHA-256 7d27f3e6115eda01d596e6f1486fc83e529efe8271d4691655434d17c990ec03. It is an immutable historical receipt, not a new run. evidence/recorded/birthday.png is the reviewed historical synthetic browser screenshot, also unmodified. Supervisor screenshots were omitted to avoid exporting grant-bearing UI. The illustrative frame.fixture.json remains explicitly mode fixture. Native comparison data retains its original mode and provenance.

Reviewed selected source, scripts, JSON, HTML/CSS/SVG and dependency locks for private imports, credentials, host paths, personal content and redistribution boundaries. Automated pattern scan found no credential, personal home path, private-network hostname or non-registry dependency locator. Fictional names remain synthetic examples. No runtime database, token, .env, conversation, git history or node_modules belongs in the export. Publication still needs parent review and a project license choice; see PUBLICATION.md. The inherited Foldkit/Effect peer accommodation is disclosed, and Global is only the runnable short recipe sketch.

## Parent verification

Independent selected-tree installs, typecheck, all exported tests and production build passed on Node 26.14.0. FRAME: seven tests. APERTURE: eighteen tests plus lint. No fresh hardware or OmniSim acquisition is claimed. Publication contains selected files and fresh history only; no project-wide open-source license is granted. Third-party notices retain their original terms.

## Independent candidate verification

The candidate starts from a history-free archive of the published FRAME revision 726448bfe84f7c808f27f4952f34d241b4a3fc2e. The static build now copies an explicit list of reviewed evidence JSON files and ships the original third-party attribution with the Vite dependency notices. Fresh Node 25.8.2 native-local verification produced `evidence/v1/native-comparison.recheck.json`. Its synthetic four-byte catalog write and digital spool job matched between manual Effect and native Alchemy. The historical files are unchanged. The nested-prefix procedure and browser controls are in INTEGRATION.md. Interactive acceptance and publication remain with the parent.

## FRAME V2 Playground Implementation — 7 December 2026

Implemented on branch `feat/frame-v2-playground` from baseline `aec68bd` with pinned dependencies preserved (`effect@4.2.0` + `foldkit@0.170.0` in `browser/`; `effect@4.1.4` + `alchemy@2.0.0-beta.87` in `companion/`).

Key additions:
- **Unified Foldkit Operator UI** (`browser/src/frame/model.ts`, `message.ts`, `command.ts`, `update.ts`, `projection.ts`, `diagrams.ts`, `view.ts`, `qr.ts`, `webcam.ts`, `companionClient.ts`, `main.ts`, `entry.ts`): Typed Schema Model with zero `Schema.Unknown`, `defineTaggedUnion` / `defineMessageUnion`, `modifyFields`, evidence-driven interactive SVG Resource Graph and 5-Station Festival Map, explicit Browser-only vs Local Companion boundary badges, synthetic default camera with explicit opt-in `getUserMedia` webcam fallback, offline SVG QR generator, and `foldkit/story` + `foldkit/scene` tests.
- **Native Alchemy Lifecycle & Virtual IPP** (`companion/workspace.mjs`, `companion/alchemy-ops.mjs`, `companion/ipp.mjs`, `companion/errors.mjs`, `companion/handler.mjs`, `companion/server.mjs`): Separate `Plan.make` preview vs `Apply.apply` reconciliation (`create`, `noop`, `change`, `drift`, `repair`, `release` with retained original sentinel), `FRAME.VirtualIppSpool` resource, real RFC 8010/8011 IPP/2.0 loopback server and Effect client verified with `/usr/bin/ipptool` on loopback only, `/api/frame/*` Schema-validated operator API, and explicit `wrong-binding` (`503`) negative control.
- **Paired Five-Axis Comparison & Sanitized V2 Evidence** (`companion/comparison.mjs`, `companion/generate-v2-evidence.mjs`, `evidence/v2/frame-v2-comparison.json`, `evidence/v2/lifecycle-receipt.json`): Verified `0` workflow diff lines across `volume`, `substitution`, `structural-capability`, `lifecycle`, and `authority`. All V1 evidence files (`evidence/v1/*`, `evidence/recorded/*`, `provenance/*`) remain immutable and untouched.
- **Configurable Ports & Audit** (`browser/vite.config.ts`, `scripts/start-local.mjs`, `specimen.json`, `docs/STACK-AUDIT.md`): Added `FRAME_BROWSER_PORT` (default `41820`), `FRAME_PORT` (default `41819`), `npm run start:local`, backward-compatible `specimen.json` update, and full stack audit.

Verified on Node 25.8.2: `npm run typecheck` (0 errors), `npm test` (6 browser tests + 12 companion tests = 18/18 passing), and `npm run build` (static offline bundle with `CSP connect-src 'none'` and V1+V2 evidence allowlist). Physical printing, system CUPS queues, host OS mounts, and LAN phone delivery remain explicitly out of scope and clearly fenced in both UI and docs.

## FRAME V2 Photo Booth Redesign — 7 December 2026

Redesigned the FRAME V2 browser product on `feat/frame-v2-playground` from an admin-first layout into a 3-mode Photo Booth product while preserving every Effect, Foldkit, SQLite companion, Virtual IPP, and native Alchemy capability:

- **Mode 1: Guest Photo Booth (default landing screen)**: Clean minimal top bar (`FRAME` geometric mark, event badge, `Camera: Synthetic / Webcam` toggle, `Operator` button), prominent dark graphite camera chassis (`#111214`) with live `<video>` webcam stream (Foldkit `Mount.define` + `Effect.acquireRelease`) or interactive synthetic studio viewfinder SVG, tactile international orange (`#FF4D00`) physical shutter button, `Instant` / `3s` countdown driven by a pure Foldkit `Subscription` (`Stream.tick('1 second')`), recent shots filmstrip, and post-capture Guest Review Stage with **Retake**, **Save**, **Print** (honest digital/Virtual IPP spool receipt or `Digital print off`), and **Get Photo (QR)** (vector SVG QR + Download + scoped claim disclosure).
- **Mode 2: Operator Event & Operations**: Behind the deliberate `Operator` button with `← Back to Booth` and clean tabs; provides Birthday/Festival event switch, station picker, independent client window launchers, Browser vs Local Companion storage connection, Swiss-styled 5-Station Festival SVG Map, Approved Stage Feed, Stage Moderation Desk, and QR Claim Verification.
- **Mode 3: Infrastructure & Research Inspector**: Preserves the Infrastructure Composer, native Alchemy `Plan.make` / `Apply.apply` / drift / release / `wrong-binding` (503) controls, interactive Swiss-styled SVG Resource & Capability Graph, Plan/Runtime/Receipt discrepancy strip, Typed Effect Capabilities & Authority tables, Paired Five-Axis Comparison (`0` workflow diff lines), Operation Receipts log, Global · Cola Coca concept chapter, and V1/V2 sanitized evidence links.
- **Visual System**: Strict sans-serif + tabular monospace typography (zero serif fonts anywhere in `browser/src/`), crisp white (`#FFFFFF`) and studio aluminum (`#F4F4F2`) surfaces, hairline rules (`#E2E3DF`), zero beige ground, and zero left-side accent stripes.
- **Companion Post-Release Re-Apply Fix**: Updated `companion/workspace.mjs` and `companion/handler.mjs` so re-applying after a clean Alchemy release (`.owner` retained, `profile.json` absent) safely re-adopts ownership (`['adopt', 'register']`) while preserving originals and still refusing foreign active directories with typed HTTP `409` (`unowned workspace`).

Re-verified: `npm run typecheck` (0 errors), `npm test` (8 browser tests + 12 companion tests = 20/20 passing), `npm run build` (strictly offline static bundle with `CSP connect-src 'none'`), zero serif matches in `browser/src/`, and zero private paths/imports.

## Capture and companion runtime verification, 7 December

Starting revision `763d95b9edd2d0a161ddc95c119584624ff41981`. The browser persists the reviewed PNG, its dimensions and SHA-256, plus a separate low-resolution RGB derivative for the existing thumbnail pipeline. Version 1 IndexedDB rows retain their RGB originals and claim tickets during migration. A correlated save acknowledgement checks the record identity, digest and entire encoded image. The companion stores PNGs in its existing content-addressed filesystem and SQLite catalog. Its V2 endpoints now require a server-issued event/role/station grant. Role selection in the browser cannot grant server access. See companion/README.md for launch and test commands.

Local Chromium acceptance used generated 157×93 camera video, quota failure and retry, reload, claim and browser downloads. Two station contexts used different synthetic inputs. Separate operator, stage and visitor contexts exercised scoped reads, moderation and retrieval, then the companion restarted against the same test root. Tests also cover stale acknowledgements, claim revocation and expiry, live grant rotation and the selected-folder writer contract. The native picker dialog and physical camera were outside this run. The production bundle, browser typecheck, browser tests and companion tests passed with the pinned dependency trees. Existing manual Effect comparison, native Alchemy lifecycle and virtual IPP tests were included.

## Three worlds review

The collection opens at the root. Birthday, Lakeside and Cola Coca share capture and review. The festival uses five generated looping camera scenes and a server-bound display feed. Campaign writes each activation album and its count projection in the same IndexedDB transaction. The central screen reads those projections. Its approved illustration is synthetic. Cross-region infrastructure is a design study.

The reviewed-original flow informed the Foldkit Studio draft-save specimen. FRAME verifies its concrete contract against IndexedDB and the companion with digest, identity, encoded bytes and retry checks. Studio independently exercises the domain-neutral pattern. Product artwork and views were authored for this repository. Desktop and mobile screenshot pairs under docs/evidence/three-worlds are reproducible with scripts/check-worlds.mjs.

## Event display and festival control room

The event poster and navigation sit beside an embedded booth. Camera consent, shutter, original download, OS print dialog and full-screen controls live in the booth. If a browser declines native fullscreen, FRAME expands the display within the window. The inspector under the booth derives state and receipts from its active model.

Print photo prepares the exact saved original as a single print sheet. The operator or guest chooses a destination in the system dialog. The digital spool has separate controls and receipts. Browser albums offer a local claim and download. Only companion-issued claims show a QR for a retrieval URL.

The festival control room lists all five stations, latest saved images, station client counts and stage display counts. Browser rehearsal counts tabs on the same origin in the same event. The private companion derives roles from its grants and expires check-ins after 20 seconds. Thumbnails show saved photographs, not live webcam broadcasts. Reproduce the shell and multi-tab checks with scripts/check-booth-shell.mjs and the authenticated client checks with scripts/runtime-browser-check.mjs.

## Birthday to Lakeside

Open `?mode=birthday` to capture a frame, review it, save it and reopen it in Album. Open `?mode=festival` for the organiser view. The station links open the same booth configured for each input. Process a saved artist photo, approve it, then open Stage display. A visitor can redeem the ticket for their own original. The explainer beneath each application follows its actual operations and saved receipts.

The offline edition runs in a single browser profile. The local companion supplies independent server-issued station and operator grants, a SQLite catalog and filesystem originals. Open its private launcher file for separate clients. See [local integration](INTEGRATION.md) and [camera provenance](CAMERA-SOURCES.md) for setup and supported inputs.

## Birthday parties

The [Birthday integration notes](BIRTHDAY-PARTIES.md) describe the new recipe, mobile invitation, approved wall, family archive and optional local Better Auth service. The existing Birthday event remains the default album. The [built-app receipt](evidence/birthday-party/receipt.json) records exact original and decorated output digests, native plan rows and tested viewport widths. Guest capture used Chromium’s generated device. Printing stopped at the system print boundary. Phone reachability and persistent cross-device accounts remain open.

## Festival grounds, monitor wall and embedded application

The Birthday and Lakeside share a FRAME viewport with its own navigation, standalone link and application fullscreen control. The Lab comparison below it follows the selected original through Capture, Save, Process and Deliver. Select one of six scaling dimensions to compare the two compositions and open the corresponding row of the existing five-axis engineering comparison. An operation receipt appears on a step only when its operation and photograph match. The architectural examples and recorded engineering comparison have separate labels.

Open `?mode=festival&perspective=wall` for local scenic replays. A registered station in the configured station range can own one visible decoder. Leaving the wall, scrolling the tile away, hiding the document or requesting reduced motion releases the source. The artist station requires registration in browser rehearsal. Saved station images and approved stage output are separate from replay input. Use `shell=application` on an event URL to open the product alone.

The [browser receipt](evidence/lab-shell/browser-receipt.json) and [Playwright check](evidence/lab-shell/check.mjs) cover 1440, 390 and 320 CSS pixels. The check published a saved artist original, compared its bytes on stage, switched all six scaling dimensions and reopened the wall in a standalone window. Chromium declined OS fullscreen on this Mac. The verified fallback fills the browser viewport and exits with Escape. These checks used bundled CC0 replays, IndexedDB and synthetic browser roles. Companion lifecycle and virtual IPP are covered by the existing loopback tests. Physical cameras, printers and displays were outside this run.

Reproduce with the pinned dependency trees, `npm ci` in the repository root, and `npm run build`. Serve `browser/dist` on loopback, set `FRAME_ACCEPTANCE_URL` to that URL and run `node docs/evidence/lab-shell/check.mjs`.

## Optional festival publication and AV research

The website and mobile web app read the same approved feed. Local Chromium contexts verified publication and withdrawal, scoped access, original and festival-edition downloads, a shirt preview and a synthetic receipt. A separate static run exercised ticket-bound guest intake, explicit review, a website-only second event and the proposed venue network. [Services and integration seams](AV-FESTIVAL-INTEGRATION.md) · [Browser receipt](evidence/festival-publication/receipt.json)

The Bitfocus 5.1.4 study generated a Distilled reader from the official local router's schema and exercised scoped reads against that router. Its inventory entry is synthetic. OBS evidence covers an authenticated protocol fixture. A separate native Alchemy display resource demonstrated create, no-op, configuration update, drift repair and release of a local descriptor. [AV research and boundaries](AV-RESEARCH.md)

## FRAME 03–04 · 29 December 2026

[Review the independent HTML studies](https://study.frame-04-alchemy-frame.pages.dev/) · [Five-minute guide](studies/frame-04/README.md) · [Verification and limits](studies/frame-04/verification.md). Use [standalone b3479b1](studies/frame-03/standalone.md) as the behaviour reference. [Lab PR 25](studies/frame-03/lab.md) remains the pinned teaching integration. Capture recipes and all new roles are synthetic. No change to the Foldkit app or companion. Await owner visual evaluation before adopting a direction or starting the [proposed Effect UI port](studies/frame-04/port.md).

## FRAME 05 · 29 December 2026

[Exhibit](https://study.frame-05-alchemy-frame.pages.dev/) · [Guide, reproduction and findings](studies/frame-05/README.md) · [Review limits](studies/frame-05/review.md). The second apply now has its own consumption proof. Its outputs equal the earlier values. Registration and handler checks reveal the difference. The new evidence is separate from the historical benchmark. No Effect UI migration yet.
