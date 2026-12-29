# One shared operation, two different hosts

[Browser receipt](workflow.json) · [source revision f7897a3](https://github.com/blackmath88/alchemy-frame/tree/f7897a35fc48ce785b48939a1e8e262337fd3400/browser/src/study05) · [independent native recording](../../../studies/frame-05/native.json)

## Follow photo 1

[run](../../../browser/src/study05/engine.ts) checks the SHA-256 of the synthetic WebP against the build input. All three scales call [saveAndRetrieve](../../../browser/src/study05/workflow.ts). Its only branches concern missing or mismatched originals. [upload](../../../browser/src/core/booth.ts) looks up Registry, PhotoStore and JobQueue, checks the booth, computes the ID and writes once. The wrapper reads the same key and compares every byte. A conflicting retry fails even if the ID already exists. The upload fingerprint is the core's short checksum. The separate SHA-256 identifies the input.

| Scenario | What changes at the call | Observed |
| --- | --- | --- |
| Birthday | A, `birthday`, sequence 1. [bindings](../../../browser/src/study05/bindings.ts) supplies MemoryStore or DeviceStore. | After a page reload the Map was empty and IndexedDB still held the device copy. Changing stores does not migrate data. |
| Festival | A–E, `festival`, sequence 1 per station. Each invocation receives a one-station FixtureRegistry. | Five distinct IDs in one event partition, written across two pages. Supplying a different station under the same binding was refused in the Node test. |
| Campaign | A, B, C map to music, sports and retail via [worlds.ts](../../../browser/src/frame/worlds.ts). The event key is `cola-coca/<tenant>`. | Three private records with local sequence 1. Approving music left sports private. A second page saw the approval, and withdrawing it preserved the retrievable original. |

All runs use the same [service contracts](../../../browser/src/core/services.ts). Campaign reuses the existing festival event kind with captions disabled. Scope and station distinguish activations. The browser provides logical partitions in one origin. Its selected registry constrains this invocation only. Anyone can select a different station. No server authentication or regional hosting is implied. Device writes use IndexedDB transactions, while memory belongs to a page. Both stores are local and can be cleared.

The operation deliberately stops before processing. LocalJobQueue accepts thumbnail requests only for the lifetime of the invocation. With no completed thumbnail, replay can enqueue another request even though the original remains unique. No thumbnail worker, persistent queue, printer or Alchemy planner runs in this browser path. The recorded infrastructure arrays are empty because the planner was never called.

**Where sharing stops.** [decide](../../../browser/src/study05/policy.ts) rejects public review at Birthday and requires preparation before approval elsewhere. Preparation records an operator decision, with no image processing. A favourite changes only the favourite flag. Review updates use Web Locks when available. Simultaneous moderation without that API is untested. The browser [decoration](../../../browser/src/core/party/decoration.ts) produces an in-memory framed PNG. Its encoding may differ by engine. The native control uses a star SVG and separately checks an unchanged plan.

## Reproduce the browser evidence

Use Node 26, Chromium and the repository's pinned dependencies. From the repository root run

```sh
npm ci --ignore-scripts
npm run setup
node browser/build05.mjs
node browser/test05.mjs
npm run typecheck
```

Set `CHROMIUM` if the executable is outside `/usr/bin/chromium`. The generated engine includes Effect's MIT notice. The test serves the bundle and fixture through Playwright request interception in an isolated origin. No listener or private data is required. It checks the source digest against the actual workflow file and executes ten browser calls plus replay and negative controls. Save a fresh recording separately when updating the evidence. The original generation command used `node browser/test05.mjs --record` on this branch. The source hash alone cannot establish that the operation ran.

## Independent check of the companion

I imported [runNative05](../../../companion/native05.mjs) into a separate Node process with a fresh temporary directory, telemetry disabled and no HTTP application listener. Virtual IPP used loopback. With runner SHA-256 `002a51d6cd34f5932a827bf75776f78ad7e2803d5517a95d1e286305ad8e1b2a`, the serialized result matched the recorded JSON exactly. Comparing the live object directly also exposes undefined fields omitted during JSON serialization. The legacy summary drops the resource type, which the runner obtains separately from native plan rows.

The native program uses CatalogService with claims and SQLite. It independently verifies the same WebP, with event, station and local ID forming identity. Its three campaign events all use station A. The browser instead uses three stations. The two implementations share a fixture and a question, with distinct execution paths.

The five-station call consumes the new apply result. Its output values equal the first result. Reading the actual registration and checking state access supplies the additional evidence that the count changed. The runner checks the HTTP state route before calling Catalog directly. All five test identities exist throughout, and the count restriction lives in the handler. Shrinking access does not revoke a ticket. The festival test explicitly revokes it later. The drift fixture overwrites registration contents. The print job uses a separate PNG. These checks establish local consequences only.
