# One photograph. Three scales. How much code stays the same?

> This document covers the original bounded experiment. For the current site direction read the [vision](FRAME-VISION.md) and [HTML brief](FRAME-HTML-MISSION.md). The [FRAME 05 native run](studies/frame-05/native.md) subsequently applied the five-station change and read through its outputs.

FRAME is a teaching exhibit about Effect and Alchemy. The photo booth gives visitors a familiar action they can repeat. Judge a change by what it helps them understand. A feature that only improves running a real event can wait.

**The question to answer in 90 seconds**
When one booth becomes five, and one event becomes a campaign, what can we reuse, what must we change, and how do we know?

## The proposed experience

Start with one synthetic photograph. Keep it in sight when the visitor changes scale. Replay the same input in each isolated scenario. Give each result its own event and photo identity. Reusing the input never transfers a private album or permission to display it.

| Scale | Visitor question | What to reveal | Evidence today |
| --- | --- | --- | --- |
| Birthday · one booth | Where did my photo go? | Save it and retrieve the original. Point to the call that writes it and the binding that chooses the destination. | Browser-local album. Separate local companion available. |
| Festival · five booths | Do four more cameras need four more stores? | Let the visitor predict, then reveal the shared destination and the two proposed updates below. | Recorded local station-count comparison. This isolates one change, alongside the separate festival demo. |
| Campaign · three activations | Can two locations both have a photo #1 without mixing their albums? | Show the event or activation scope next to the same local number. Switch locations and explain which decision keeps the albums separate. | One-device simulation. Regional hosting and throughput remain unproven. |

### Keep the shared lines still

Give the visitor one scale switch and one action, **Save and retrieve**. Keep the photograph, the selected operation and the source position stable. Reveal the explanation beside the result, with details available on demand.

1. **What stayed the same?** Pin the real function and highlight the executed lines. Show shared code once. A short plain-language caption comes first.
2. **What changed?** Show a small before-and-after diff. Separate input values, Effect services and layers, Alchemy resource declarations and plans, and application or policy changes. Omit empty sections unless the absence is the lesson.
3. **Why does it matter?** State the consequence for this photograph. Let the visitor predict the next result, then test it.
4. **How do we know?** Link the source revision and the relevant receipt. Keep the evidence label beside the claim even when the detail view is closed.

On a phone, keep a thumbnail and the current scale visible above the shared lines and the diff. Use words such as “Shared”, “Changed” and “Planned” alongside colour. A first-time visitor should be able to explain the result without reading TypeScript.

## Worked example from the repository

**Visitor** — “I added four booths. Did I just create four more albums?”

**Result** — “Five stations saved and retrieved photos through the same catalog. Alchemy proposed updating the workspace and catalog. It proposed creating nothing.”

**Shared source** from [runCommonWorkflow](../companion/comparison.mjs) inside the per-station loop

```js
const digest = app.save(`grant-${station}`, 'festival', photoId, PNG_FIXTURE)
const claimToken = app.claim(`grant-${station}`, 'festival', photoId)
const retrieved = app.retrieve('festival', claimToken)
assert.deepEqual(retrieved, PNG_FIXTURE)
```

**Changed inputs** condensed from the two calls

```diff
- stations: ['A']
+ stations: ['A', 'B', 'C', 'D', 'E']
```

| Question | Answer from the [native comparison](../evidence/v2/final-native-comparison.json) and its [runner](../companion/comparison.mjs) |
| --- | --- |
| What was applied? | The one-station birthday profile with printing off. |
| What was planned? | In that same profile, stationCount changed from 1 to 5. The plan proposed updates to workspace and catalog, with zero creates. |
| What actually ran? | Both calls received `nativeVolApply.outputs` from the one-station apply. The runner supplied station-specific grants and checked the retrieved bytes. |
| What remains open? | Applying the five-station plan and running against its outputs is a separate experiment. This run establishes neither throughput nor identical code across all three worlds. |

Use this example as a recorded comparison. Never present it as a fresh deployment triggered by a browser click. Never display real grants, pickup tokens or private links.

## Where Effect and Alchemy enter the story

- **Effect** lets the workflow ask for capabilities. In [booth.upload](../browser/src/core/booth.ts) point to `yield* PhotoStore` and `yield* JobQueue`. Show the layer that supplies a chosen implementation. The companion comparison uses its own catalog workload. Keep these examples distinct.
- **Alchemy** manages resources with a lifetime beyond a call. Follow a declared resource through plan, apply and the output consumed by the application. Use the [lifecycle recording](../evidence/v2/final-native-lifecycle.json) to show a repeated plan, drift and repair. Compare against the actual manual implementation and avoid general claims about what Effect can do.
- **Application decisions** deserve visible credit. Saving a photo and approving it for an audience are separate actions. Withdrawing approval should remove the stage image while private retrieval still works. A resource plan alone cannot grant consent.

## How to earn the words “same code”

Compare one named operation at a pinned revision. For each scale, record the entry point, actual invoked symbol, inputs, bindings, resource plan, applied outputs and observed result. Link to the smallest matching source excerpt and evidence. Use synthetic data.

| Label | Required proof |
| --- | --- |
| Shared | The same implementation ran in both cases. Show both call sites or traces and the common source. |
| Shared core, different wiring | Name the common function and show the changed layer, adapter, configuration or caller. Disclose changed branches inside the function. |
| Changed behaviour | Show the actual policy or workflow diff and the visible consequence. |
| Unverified | Say what is missing. Matching screenshots or equal output alone cannot establish shared implementation. |

Keep evidence status independent of code reuse. Distinguish a browser simulation, recorded local run, current execution and proposed plan. Avoid global percentages and unqualified “zero lines changed” claims.

## Next implementation brief

Use $refine-ui for edits to the FRAME 05 scale switch, save-and-retrieve interaction and source comparison. Preserve the photograph, existing HTML studies, Foldkit reference, local companion and archived receipts. Build the explanation first. Defer the full Effect UI port and operational features until the comparison works. This document grants no deployment or infrastructure approval.

Start with one reproducible comparison. Apply the five-station plan only in an authorised isolated fixture, consume its actual outputs, and save fresh evidence separately. Extend the comparison to campaign scope only when its call path can be traced. Surface any divergence as a finding.

**Acceptance test** — After one pass, a visitor can point to one unchanged line, one changed input or binding, one consequence for the photo and one thing the demonstration has yet to prove. A developer can follow those claims to source and reproduce the bounded experiment.
