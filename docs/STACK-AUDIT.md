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
| Pure typed `Model` with `defineTaggedUnion` & `Option` | `browser/src/frame/model.ts` | Replaces all `Schema.Unknown` fields with discriminated unions (`Chapter`, `Surface`, `RuntimeBackend`, `StorageBackend`, `PrintCapability`, `WiringEngine`, `CameraState`, `CompanionConnection`, `ActivityStatus`, `VolumeContractPreview`) and `Option` (`maybe*`) fields. |
| Past-tense verb-first `defineMessageUnion` (no `NoOp`) | `browser/src/frame/message.ts` | Every interaction and async completion is an explicit fact (`SelectedChapter`, `UpdatedComposerConfig`, `SucceededPreviewPlan`, `FailedEnableCamera`, etc.). |
| Pure `update` with `Message.match` & `modifyFields` | `browser/src/frame/update.ts` | Immutable state transitions via `modifyFields` from `foldkit/struct`; never emits empty `commands: []` literals; cleanly separates browser-offline simulation from live companion commands. |
| Isolated `Command.define` side effects | `browser/src/frame/command.ts` | All IndexedDB/memory storage access, explicit opt-in webcam access, and explicit opt-in companion HTTP calls live in named Commands that catch failures into typed `Failed*` messages. |
| Pure definitions separated from runtime boot | `browser/src/frame/main.ts`, `browser/src/frame/entry.ts` | `main.ts` exports pure `Model`, `Message`, `initFor`, `update`, `view`, and `makeSubscriptions` with no `Runtime.run` call; `entry.ts` handles browser boot and `pagehide` cleanup only. |
| Evidence-driven pure state projections & native SVG diagrams | `browser/src/frame/projection.ts`, `browser/src/frame/diagrams.ts`, `browser/src/frame/view.ts` | `graphStateOf(model)` and `festivalMapOf(model)` derive every SVG node state, dependency edge, station status badge, and capability row directly from actual `Model` state using Foldkit's native `HtmlBuilder<Message>` SVG primitives, `h.empty`, `Array.match`, `Option.match`, and stable `h.keyed` rows. |
| Pure `foldkit/story` and `foldkit/scene` tests | `browser/tests/story.test.ts`, `browser/tests/scene.test.ts` | Verifies update transitions, command emission, accessible rendered UI, interactive SVG state transitions, webcam refusal fallback, and companion isolation without booting a browser runtime. |

## 3. Adopted Native Alchemy Patterns

| Pattern | Files | What it provides |
| --- | --- | --- |
| `Stack`, `Resource`, `Provider.succeed`, `localState()` | `companion/workspace.mjs` | Declares `FRAME.Workspace`, `FRAME.Catalog`, `FRAME.FileSpool`, and optional `FRAME.VirtualIppSpool` with owner-checked workspace markers (`.owner`) and anchored local state (`<root>/.alchemy/state`). |
| Separate `Plan.make` / `Plan.describePlan` vs `Apply.apply` | `companion/alchemy-ops.mjs`, `companion/handler.mjs` | `planStack` previews resource actions and drift without mutating disk; `applyStack` reconciles create/noop/change/repair/release; deploy/apply never executes capture, print, or delivery operations. |
| Drift detection, repair, release retention & wrong-binding negative control | `companion/alchemy-ops.mjs`, `companion/alchemy-ops.test.mjs`, `companion/comparison.mjs` | Proves `create` -> `noop` -> `change` -> `drift` -> `repair` -> `release` (with retained original sentinel and `.owner` marker) plus explicit `wrong-binding` (`503`) refusal when runtime spool binding is omitted. |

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
- `npm test --prefix browser`: 6 tests passing (`tests/frame.test.ts`, `tests/story.test.ts`, `tests/scene.test.ts`).
- `npm test --prefix companion`: 12 tests passing (`alchemy-ops.test.mjs`, `api-v2.test.mjs`, `catalog.test.mjs`, `comparison.test.mjs`, `handler.test.mjs`, `ipp.test.mjs` including real `/usr/bin/ipptool` loopback interoperability, `lifecycle.test.mjs`, `mount-contract.test.mjs`, `process.test.mjs`, `volume.test.mjs`).
- `npm run build`: Static offline Vite bundle (`browser/dist/index.html`, `app.js`, `style.css`, `evidence/v1/*`, `evidence/v2/*`).
