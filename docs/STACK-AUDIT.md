# FRAME V2 Stack Audit

This audit records the Effect, Foldkit, and native Alchemy patterns adopted in FRAME V2, every remaining plain adapter boundary and why it stays plain, and the automated tests proving each boundary.

All pinned dependencies were preserved without incidental upgrades:
- Browser (`browser/package.json`): `effect@4.2.0`, `@effect/platform-browser@4.2.0`, `foldkit@0.170.0`, `vite@8.4.1`, `typescript@7.1.0-beta`.
- Companion (`companion/package.json`): `effect@4.1.4`, `@effect/platform-node@4.1.4`, `alchemy@2.0.0-beta.87`, `qrcode-terminal@0.12.0`.

## 1. Adopted Effect Patterns

| Pattern | Files | What it provides |
| --- | --- | --- |
| Typed `Context.Service` contracts & composable `Layer`s | `browser/src/core/services.ts`, `browser/src/core/local.ts`, `companion/catalog.mjs`, `companion/ipp.mjs`, `companion/comparison.mjs` | Capability contracts (`PhotoStore`, `JobQueue`, `Captioner`, `Registry`, `Faults`, `PrintSpooler`, `CatalogService`, `VirtualIppService`, `FrameBindings`) keep the product workflow identical (`0` workflow lines changed) between Manual Effect and Native Alchemy. |
| Typed `Data.TaggedError` hierarchies | `browser/src/core/model.ts`, `companion/errors.mjs` | Typed domain/protocol errors (`AccessDeniedError`, `ResourceMissingError`, `CaptureConflictError`, `WrongBindingError`, `InvalidUploadError`, `DamagedOriginalError`, `VolumeUnavailableError`, `IppProtocolError`) with stable HTTP status mapping. |
| `Schema` validation at HTTP & Model trust boundaries | `companion/handler.mjs`, `browser/src/frame/model.ts`, `browser/src/frame/message.ts`, `browser/src/frame/command.ts` | Every `/api/frame/*` POST/DELETE body is decoded with `Schema.decodeUnknownSync`; the entire Foldkit `Model`, `Message`, and `Command` surface is typed via Effect `Schema` with zero `Schema.Unknown` fields. |
| Scoped resource lifetimes (`Effect.acquireRelease` / `Effect.scoped` / `Scope`) | `companion/ipp.mjs`, `companion/server.mjs`, `companion/ipp.test.mjs`, `companion/comparison.mjs` | The loopback virtual IPP server (`startVirtualIppServer` / `VirtualIppLayer`) acquires an ephemeral `127.0.0.1` HTTP listener and deterministically closes it on scope exit or profile switch. |
| Explicit request timeouts & Effect HTTP server | `companion/ipp.mjs`, `companion/handler.mjs`, `companion/server.mjs` | `sendIppRequest` enforces a 5s `AbortController` timeout; companion serves over `@effect/platform-node/NodeHttpServer` + `effect/http/HttpServer`. |

## 2. Adopted Foldkit Patterns

| Pattern | Files | What it provides |
| --- | --- | --- |
| Pure typed `Model` with `defineTaggedUnion` & `Option` | `browser/src/frame/model.ts` | Replaces all `Schema.Unknown` fields with discriminated unions (`Chapter`, `WorkspaceMode`, `BoothStage`, `CountdownMode`, `RuntimeBackend`, `StorageBackend`, `PrintCapability`, `WiringEngine`, `CameraState`, `CompanionConnection`, `ActivityStatus`, `VolumeContractPreview`) and `Option` (`maybe*`) fields. |
| Past-tense verb-first `defineMessageUnion` (no `NoOp`) | `browser/src/frame/message.ts` | Every interaction, countdown tick, and async completion is an explicit fact (`ClickedShutter`, `TickedCountdown`, `CompletedCaptureDraft`, `ClickedSaveDraft`, `UpdatedComposerConfig`, `SucceededPreviewPlan`, `FailedEnableCamera`, etc.). |
| Pure `update` with `Message.match` & `modifyFields` | `browser/src/frame/update.ts` | Immutable state transitions via `modifyFields` from `foldkit/struct`; never emits empty `commands: []` literals; cleanly separates browser-offline simulation from live companion commands. |
| Isolated `Command.define`, `Mount.define` & `Subscription.make` side effects | `browser/src/frame/command.ts`, `browser/src/frame/main.ts` | All IndexedDB/memory storage access, draft capture, explicit opt-in webcam access, and companion HTTP calls live in named Commands; live `<video>` stream attachment uses `Mount.define` (`Effect.acquireRelease`); the 3-2-1 booth countdown uses a pure Foldkit `Subscription` (`Stream.tick('1 second')`). |
| Pure definitions separated from runtime boot | `browser/src/frame/main.ts`, `browser/src/frame/entry.ts` | `main.ts` exports pure `Model`, `Message`, `initFor`, `update`, `view`, and `makeSubscriptions` with no `Runtime.run` call; `entry.ts` handles browser boot and `pagehide` cleanup only. |
| 3-mode Photo Booth UX, pure state projections & native SVG diagrams | `browser/src/frame/projection.ts`, `browser/src/frame/diagrams.ts`, `browser/src/frame/view.ts`, `browser/src/style.css` | Photo Booth first (`GuestBooth` default landing with synthetic/webcam viewfinder, 3s countdown, Retake/Save/Print/QR review), `OperatorEvents` (5-Station Festival Map, Stage Moderation Desk, QR Claim), and `OperatorInfra` (Infrastructure Composer, interactive SVG Resource Graph, Five-Axis Comparison, Global concept chapter). Strict sans-serif + tabular monospace hardware palette. |
| Pure `foldkit/story` and `foldkit/scene` tests | `browser/tests/story.test.ts`, `browser/tests/scene.test.ts` | Verifies Guest Photo Booth countdown/review/retake/save/print/QR flow, Operator navigation, interactive SVG Resource Graph & Festival Map transitions, webcam refusal fallback, and companion isolation without booting a browser runtime. |

## 3. Adopted Native Alchemy Patterns

| Pattern | Files | What it provides |
| --- | --- | --- |
| `Stack`, `Resource`, `Provider.succeed`, `localState()` | `companion/workspace.mjs` | Declares `FRAME.Workspace`, `FRAME.Catalog`, `FRAME.FileSpool`, and optional `FRAME.VirtualIppSpool` with owner-checked workspace markers (`.owner`) and anchored local state (`<root>/.alchemy/state`). |
| Separate `Plan.make` / `Plan.describePlan` vs `Apply.apply` | `companion/alchemy-ops.mjs`, `companion/handler.mjs` | `planStack` previews resource actions and drift without mutating disk; `applyStack` reconciles create/noop/change/repair/release; deploy/apply never executes capture, print, or delivery operations. |
| Drift detection, repair, release retention, post-release re-adoption & wrong-binding negative control | `companion/workspace.mjs`, `companion/alchemy-ops.mjs`, `companion/alchemy-ops.test.mjs`, `companion/api-v2.test.mjs`, `companion/comparison.mjs` | Proves `create` -> `noop` -> `change` -> `drift` -> `repair` -> `release` (retaining originals + `.owner`) -> clean re-adoption (`adopt`, `register`) while refusing foreign active directories (`unowned workspace`, HTTP 409) plus explicit `wrong-binding` (`503`) refusal when runtime spool binding is omitted. |

## 4. Remaining Plain Adapters & Boundaries (and Why They Stay Plain)

| Adapter | File | Why it stays plain |
| --- | --- | --- |
| SQLite & atomic filesystem persistence | `companion/catalog.mjs` | Thin OS/SQLite boundary using Node's native `node:sqlite` (`DatabaseSync`, `BEGIN IMMEDIATE`) and atomic `writeFileSync` + `linkSync` + `unlinkSync`. Wrapped by `CatalogService` for Effect callers. |
| Volume marker & UDisks2/SMB JSON contract fixtures | `companion/volume.mjs`, `companion/mount-contract.mjs` | Pure synchronous fixture inspection against an explicitly selected directory's `.frame-volume` file; intentionally never opens D-Bus or SMB sockets or manages host OS mounts. |
| Binary RFC 8010/8011 IPP wire codec & loopback HTTP listener | `companion/ipp.mjs` | Pure Node `Buffer` binary packet framing + `node:http` loopback listener on `127.0.0.1:0` with zero external dependencies, wrapped in `Effect.acquireRelease` and `VirtualIppService`. |
| Deterministic synthetic RGB/BMP/PNG encoders & SVG QR encoder | `browser/src/core/image.ts`, `companion/png.mjs`, `browser/src/frame/qr.ts` | Pure byte/vector transforms with zero side effects or external dependencies; deterministic across Node and browser. |
| Browser IndexedDB & opt-in `getUserMedia` webcam adapters | `browser/src/frame/storage.ts`, `browser/src/frame/webcam.ts`, `browser/src/frame/companionClient.ts` | Thin browser DOM/Web API boundaries invoked exclusively from Foldkit `Command.define` executors (`AccessBrowserAlbum`, `EnableWebcam`, `ConnectLocalCompanion`), keeping `update` and `view` 100% pure. |
| Static build & CSP packaging script | `browser/scripts/build.mjs` | Vite production build script that emits the strictly offline static bundle (`CSP connect-src 'none'`) and copies the reviewed V1 + V2 evidence allowlist into `browser/dist/evidence/`. |

## 5. Automated Verification Proof

- `npm run typecheck`: TypeScript 7 (`tsc --noEmit`) with `strict: true` across all browser sources (`0` errors).
- `npm test --prefix browser`: 8 tests passing (`tests/frame.test.ts`, `tests/story.test.ts`, `tests/scene.test.ts`).
- `npm test --prefix companion`: 12 tests passing (`alchemy-ops.test.mjs`, `api-v2.test.mjs`, `catalog.test.mjs`, `comparison.test.mjs`, `handler.test.mjs`, `ipp.test.mjs` including real `/usr/bin/ipptool` loopback interoperability, `lifecycle.test.mjs`, `mount-contract.test.mjs`, `process.test.mjs`, `volume.test.mjs`).
- `npm run build`: Static offline Vite bundle (`browser/dist/index.html`, `app.js`, `style.css`, `evidence/v1/*`, `evidence/v2/*`).

### Three worlds

The landing and world views use Foldkit. Named Commands perform camera capture, verified persistence and selected-folder export. A scoped Mount renders the station-specific fixture loop and owns its timer. A Subscription refreshes the connected stage. Browser IndexedDB and the companion HTTP client remain native adapters. The campaign adds activation-scoped domain rules and an atomic IndexedDB summary projection. Native Alchemy owns the local resource lifecycle in the companion. The campaign's regional services remain hypothetical.
