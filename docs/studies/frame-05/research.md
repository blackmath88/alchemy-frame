# How much of a save survives?

**Finding.** Nine synthetic saves took the same Effect path in the FRAME 05 memory experiment. The input bytes stayed fixed. The event, station and key changed. Even the fifth booth used the same store. A stage, in contrast, needs an extra decision about a particular photograph and an audience. Installing storage cannot make that decision.

## Recovery boundary

[Main b3479b1](https://github.com/blackmath88/alchemy-frame/tree/b3479b1) remains the Foldkit and companion reference. [PR 9](https://github.com/blackmath88/alchemy-frame/pull/9) at `47a11d7` supplies the three HTML studies and [review hub](https://study.frame-04-alchemy-frame.pages.dev/review/). The preview resolved to the hub with HTTP 200. [PR 10](https://github.com/blackmath88/alchemy-frame/pull/10) at `1103095` supplies [the teaching criterion](../../EXPLAINING-SCALE.md). Comparing the combined starting revision [caa9f9e](https://github.com/blackmath88/alchemy-frame/tree/caa9f9e) to #9 showed only AGENTS, README and the brief changed. Its browser and companion trees match main. [Issue 11](https://github.com/blackmath88/alchemy-frame/issues/11) asks for the bounded proof. [Issue 8](https://github.com/blackmath88/alchemy-frame/issues/8) asks for a reusable review history after removing a shell. Successful retrieval alone cannot establish that stronger claim.

The [standalone](../frame-03/standalone.md) and [Lab](../frame-03/lab.md) runs and [04 checks](../frame-04/verification.md) are historical observations. The matrix distinguishes execution in this investigation from paths identified by source inspection. Paths below use `browser/src/` unless otherwise indicated.

## Operation matrix

| Operation and source | Birthday | Festival | Campaign | Classification and limit |
|---|---|---|---|---|
| 05 [saveAndRetrieve](../../../browser/src/study05/workflow.ts) → [upload](../../../browser/src/core/booth.ts#L38) → PhotoStore.get | A | A through E | A, B, C | Identical implementation with different inputs. One invocation per key, same bytes. No ticket exchange. |
| 05 [identity and bindings](../../../browser/src/study05/bindings.ts) | birthday | one festival event | cola-coca/music, sports, retail | Different routing logic. One fixture registry per invocation. Capture sequence is fixed at 1, so replay tests an existing key. |
| 05 PhotoStore | Memory or device | Same choice | Same choice | Shared contract, different implementations. MemoryStore and DeviceStore change lifetime. IndexedDB uses one object store. Separate prefixes provide logical separation. No migration or cloud isolation. |
| 05 [decide](../../../browser/src/study05/policy.ts) | Private favourite | Preparation before approval | Preparation before approval | Different policy. This teaching model omits the older artist-station restriction. A simulated decision carries no server authority. |
| Foldkit [ClickedSaveDraft](../../../browser/src/frame/update.ts#L519) → [AccessBrowserAlbum](../../../browser/src/frame/command.ts#L250) → [access](../../../browser/src/frame/client.ts#L5) | leni-garden, optional memory | lakeside session, device | activation scope, device | Shared core with different wiring. The companion branch dispatches CaptureCompanionPhoto separately. |
| [apply](../../../browser/src/frame/domain.ts#L153) → upload | A | E needs expansion | Reject wrong activation station | Shared upload, different guards. Each transaction builds a local world with event kind festival even for Birthday. The enclosing [transact](../../../browser/src/frame/storage.ts#L28) persists the album. The transient Effect store alone cannot explain reload survival. |
| [claim](../../../browser/src/frame/client.ts#L26) → domain.redeem | One album | Shared across stations | One album per activation | Identical implementation for a supplied album, expiry and revocation checks. Distinct from reopening an album or 05's direct read. Campaign ticket UI parity unverified. |
| [Processing and display](../../../browser/src/frame/domain.ts#L240) | Party wall has its own host workflow | Artist E and thumbnail before stage | Approval without artist rule, central [counts](../../../browser/src/frame/storage.ts#L5) | Different application logic and policy. Thumbnail processing, digital spool, OS print dialog and a completed paper print are separate outcomes. |
| [04 HTML](../../../studies/frame-04/shared/frame.js#L591) | Scene descriptor | Moderation simulation | Filtered albums | The three camera shells differ in presentation. Shared JavaScript stores scene choices and one counter per study. Its simulated print count cannot establish byte recovery or two local number ones. |
| [Companion Catalog](../../../companion/catalog.mjs#L73) | Local event | Scoped stations, operator and display | No regional run | Different implementation. Files, SQLite, grants and redeemable claims. A local operator can approve beyond E. Global capacity and physical delivery remain unverified. |

### Fresh checks and reproduction

Node 26.12.0 after repository setup. In the baseline domain probe, create a fresh album per scope and pass its epoch to `apply`. Expand the festival as reviewer. Capture as station in leni-garden A, lakeside-practice A–E and the three activation scopes A/B/C. The nine generated images were 4,612 bytes each. All nine matched on redemption. Our initial assertion expecting the previous station's ticket to fail returned `Missing expected exception`. The album was shared. Rechecking all tickets within each album succeeded and tickets from the preceding album failed. This was a direct domain test. No UI, camera or persistence was involved.

Repeat the separate **05** memory check from repository root. At review the workflow file's SHA-256 began `638e91b3df19` and bindings began `343b4d43b307`. The run returned nine distinct keys with verified true. This is a sequential example, with no claims about concurrent allocation.

```sh
cd browser
node --input-type=module <<'JS'
import { Effect } from 'effect'
import { capture } from './src/core/image.ts'
import { identity, bindings } from './src/study05/bindings.ts'
import { saveAndRetrieve } from './src/study05/workflow.ts'
const bytes = capture(38, 1)
for (const [scale, ids] of [['birthday','A'], ['festival','ABCDE'], ['campaign','ABC']]) {
  for (const id of ids) {
    const s = identity(scale, id)
    const result = await Effect.runPromise(
      saveAndRetrieve(s, bytes).pipe(Effect.provide(bindings(s, 'memory'))))
    console.log(result.key, result.verified)
  }
}
JS
```

## What the old comparison can establish

[runCommonWorkflow](../../../companion/comparison.mjs#L36) constructs a Catalog from bindings. Its event is always festival, even when the workspace profile is birthday. The harness supplies grants, saves a fixed PNG, claims it, checks retrieved bytes and separately moderates a photo. A manual Layer supplies a directory prepared by the caller. The native stack returns a directory from the catalog dependency. Both run that JavaScript workload. Neither invokes the browser upload routine.

[Lines 85–117](../../../companion/comparison.mjs#L85) and [the archived receipt](../../../evidence/v2/final-native-comparison.json) show one apply, a plan for five and both workload calls using the first outputs. Zero creates and two updates describe this plan. [Workspace](../../../companion/workspace.mjs#L72) compares registration metadata. Catalog checks the SQLite file. [The stack](../../../companion/workspace.mjs#L203) returns no station admission list. A new station still requires application authority. The [lifecycle record](../../../evidence/v2/final-native-lifecycle.json) concerns registration repair and retention. Repair cannot reconstruct lost bytes. Only a fresh apply and observed consumption can speak for the updated configuration. Keep that run separate from the archive, with the [receipt schema](../../../evidence/v1/schema.json) distinguishing plan, runtime and outcome. The old [specimen](../../../specimen.json) records extraction ancestry.

## Teaching decisions

- The [benchmark](https://github.com/blackmath88/what-even-is-alchemy/tree/59b99ae/experiments/photo-booth-benchmark) separates declared, runtime and observed graphs. The conventional dry run and synthetic provider plans prove different things. Ask for the consumed output before attributing an outcome to provisioning.
- [Lab #25](https://github.com/blackmath88/what-even-is-alchemy/tree/934d31f) still pins FRAME 4d71a73. Its monster moves a declaration while the resource stays put. Keep the photograph anchored instead. Its five-axis inspector summarizes archived evidence. Never transfer the embedded photograph into the separate lesson by implication.
- The [three-scale plan](https://github.com/blackmath88/what-even-is-alchemy/blob/2bb07e9/docs/PHOTO-BOOTH-THREE-SCALES-PRODUCT-PLAN.md) and creative bible keep one activity recognisable. The campaign was a proposal. Test scope instead of illustrating worldwide throughput. [Workspace research](https://github.com/blackmath88/what-even-is-alchemy/issues/29) suggests asking what survives removing a temporary capability.
- The [IES practice guide](https://ies.ed.gov/ncee/WWC/Docs/PracticeGuide/20072004.pdf#page=40) supports asking learners to explain why. Proposed transfer check after the worked example — give a sixth camera the same album and ask which permission is missing. A useful answer identifies a shared line, a changed identifier, a consequence and a limit. The 90-second target requires a newcomer study.

## Reading the new runner alongside the browser

[engine.run](../../../browser/src/study05/engine.ts) uses the bundled WebP, checks its digest and invokes saveAndRetrieve. The command-line probe above deliberately uses generated bytes instead. The engine's review path stores separate flags and sticker returns a derivative after checking the original again. Neither operation calls a provider.

[The 05 local runner](../../../companion/native05.mjs) uses a separate Effect function, saveRetrieve05. Inspect transition → exerciseStations → saveRetrieve05 for one, five and back. The profile stays birthday to isolate station count. The handler reads eligibility from configuration. Catalog alone does not enforce station count. The manual comparison also implements reconciliation. The practical contrast is who supplies that machinery. The activation probe uses A three times under different events, a stronger collision test than changing both event and station. Inspect [the generated recording](../../../studies/frame-05/native.json) for the observed results. This paragraph traces source and recorded evidence, independent of the direct browser-domain probes above.
