# What the second apply changed

**Five stations used the same local catalog.** The new [recording](../../../studies/frame-05/native.json) includes an actual five-station apply and five reads through that result. The plan changed two existing resources. It created none. The returned directory, profile and print capability had exactly the same values as before. The changed station count is in the registration. The application decides what to do with it.

## Reproduce and challenge

From repository root, after `npm ci --ignore-scripts` and `npm run setup`, run the following on a machine supporting Node SQLite and loopback. The fresh test used Node 26.12.0, companion Effect 4.1.4 and Alchemy 2.0.0-beta.87.

```sh
node --test companion/native05.test.mjs
npm run evidence:v2
```

The [first command](../../../companion/native05.test.mjs) validates the public envelope against the fields and types in [v1](../../../evidence/v1/schema.json), checks the Effect schema and pinned SHA-256 hashes, then reruns the experiment and compares all serialized fields. It leaves the recording untouched. To replace **only** the FRAME 05 recording deliberately, run `node companion/native05.mjs`. Every run creates a fresh root, uses a scoped virtual printer on an ephemeral loopback port and removes its own root in a finally block. The viewer reads JSON only. No user data, live grant values, claim links, absolute runtime paths or listener handles are exported.

The second command reproduces the independent historical benchmark. Both generated SHA-256 digests matched the archived [comparison](../../../evidence/v2/final-native-comparison.json) and [lifecycle](../../../evidence/v2/final-native-lifecycle.json). In [the old call sites](../../../companion/comparison.mjs#L85), the five-station call takes the first apply's outputs. It runs a Festival workload under a Birthday profile. That evidence establishes what was proposed and what the initial directory could serve.

## Reading the new recording

The base pin identifies the inherited code, not the later runner. Resolve the runner and input from `pins.runner` and `pins.input` at the study revision. Their hashes pin the exact file bytes. A source digest alone cannot establish execution. The call chain below and repeated test supply that evidence.

1. [transition](../../../companion/native05.mjs#L411) declares the [same stack](../../../companion/workspace.mjs#L54) with separate 1, 5 and 1 inputs. Only stationCount changes. Birthday remains the profile and event for this controlled sequence. A–E are test identities. The real Birthday launcher normally supplies A.
2. [nativeRows](../../../companion/native05.mjs#L291) reads Alchemy's resourceType from Plan.describePlan. The inherited [summary](../../../companion/alchemy-ops.mjs#L23) reads type, which is absent in beta.87. The runner compares IDs and actions from both previews with the plan passed to Apply.apply. Edges come from the existing summary's dependency mapping.
3. In each row, resources is the preview. Applied lists the plan passed into the successful apply. Operations contains only the workspace provider's own callbacks, such as register. These fields are not a log of individual SQLite mutations. Registration is a separate disk read. Repeat is a subsequent real plan. No-op rows mean zero proposed changes.
4. [exerciseStations](../../../companion/native05.mjs#L105) constructs a fresh Catalog from **that call's** raw outputs.directory. It also passes the read-back registration as configuration to the actual [request handler](../../../companion/handler.mjs#L132), using an in-process runtime fixture. Each station issues a scoped state request. The harness runs saves only for admitted stations. It writes through CatalogLayer directly, outside the HTTP upload route.
5. [saveRetrieve05](../../../companion/native05.mjs#L40) requests CatalogService, saves, claims, redeems, compares every byte and checks the digest. Each station repeats its operation using the same ID and bytes. Verified counts distinct captures, excluding retries. A second Catalog reopens all original rows. Retained counts those tracked identities, including the current step's captures. The shared WebP produces one content digest. The database keys differ. This is independent of the [browser workflow](../../../browser/src/study05/workflow.ts), which uses PhotoStore and JobQueue.

| Step | Plan | Observation |
| --- | --- | --- |
| one | Create workspace and catalog | A admitted. B–E refused. One verified original. |
| five | Update workspace and catalog | A–E admitted. Five new identities. All six read back. |
| back | Update workspace and catalog | B–E refused again. A writes a seventh identity. All seven remain readable by the test owner. |
| printer | Update both and create virtual-ipp | Apply produces a spool directory. Validation leaves zero jobs. An explicit Print-Job yields state 9 and one completed digital job. The spool file matches the submitted bytes. |
| repair | Update all three | [Test drift](../../../companion/alchemy-ops.mjs#L107) overwrites the registration. The next plan detects drift. Apply restores the expected registration and a subsequent plan converges. |
| release | Delete three resource registrations | The workspace registration disappears. The owner marker and seven tracked originals remain. The test reads them via the previous directory before removing its temporary tree. |

[Virtual printing](../../../companion/native05.mjs#L219) uses a separate generated PNG because the virtual printer accepts PNG. The party WebP is never claimed to have been printed. This is a synchronous protocol fixture. Acceptance alone would not establish completion. No physical device participated. The [sticker](../../../companion/native05.mjs#L194) stores an SVG embedding the original WebP and a gold star. The runner reopens the copy, compares bytes and rechecks the original. The following plan has two no-op rows. This tests file integrity, not SVG rendering parity with the browser.

## Authority and limits

A separate [Festival run](../../../companion/native05.mjs#L310) applies the Festival profile at five and then one. The E image is private, published by the operator and withdrawn. Display counts are 0 → 1 → 0. On reduction, A still gets HTTP 200 and B–E receive 403 from the state endpoint. The test retains the same in-memory identities. These grants are gated, not destroyed. Direct Catalog authorization checks event and role, not stationCount. An existing visitor claim still retrieves the private E original. Only explicit revocation makes that retrieval fail in this test. Data retention, station eligibility and claim revocation are separate decisions.

[Campaign](../../../companion/native05.mjs#L142) exercises the same function at station A under three distinct events. All store photo_0001. A Music claim cannot retrieve from Sports or Retail. Only Music approves an image. The bounded projection contains counts and public fixture labels. All rows use the existing catalog, with no resource change. There is no campaign profile in the provider or HTTP event schema. This is a direct Catalog test with logical partitions, no proof of independent regional infrastructure or throughput.

## What ordinary code can do

The [manual control](../../../companion/native05.mjs#L252) writes registration atomically, skips unchanged values, repairs a modified file and checks convergence. Both implementations run the same station loop, CatalogLayer, fixture, idempotency checks and retrieval assertions. The manual version owns directory setup, change detection and registration replacement. It can do this well for one known tree. Alchemy supplies a persistent state store, dependency-aware planning and a repeatable provider lifecycle. FRAME still implements ownership, comparison, file operations, retention and binding consumption. The manual control does not attempt a second IPP provider graph. No cost, performance or general productivity claim follows.

| Experiments | Ordinary code and Effect | Added lifecycle responsibility | Still an application decision |
| --- | --- | --- | --- |
| 01–02 | Replace the browser store via a Layer. A local map or IndexedDB suffices. | None required here | Restart semantics and migration |
| 03, 09 | Compute station keys and filter access. The manual control matches the observed rows. | Reconcile registration and dependent catalog | Admission, revocation and retention |
| 04 | Call a printer service at runtime. | Own the persistent spool directory | Select a job and verify completion |
| 05 | Encode a derivative and store it beside its source. | No plan changes | Preserve the original |
| 06 | A direct file comparison can repair simple drift. | Track dependencies, plan and apply repair | Define drift, ownership and recoverable data |
| 07, 10 | Enforce moderation and audience policy in code. | Existing storage is sufficient | Human approval and withdrawal |
| 08 | Key by event and authorize reads. | No new local resources | Tenant boundaries and aggregate scope |
