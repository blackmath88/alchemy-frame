# FRAME 06 · proposed Effect UI port

Keep the [FRAME 05 HTML](../../../studies/frame-05/index.html) and [comparison views](../../../studies/frame-05/) available for review. No presentation has owner approval yet. Freeze the selected revision, fixtures, font files, styles, source excerpts and motion recordings before porting. Use Foldkit as the prior behaviour reference where the [operation matrix](research.md) shows matching responsibilities. Preserve differences explicitly.

## API check

Checked [Foundations 02](https://github.com/blackmath88/effect-ui/blob/072e320/foundations/labs/foundations-02/f02/effect.ts) and the [German Album experiment](https://github.com/blackmath88/what-even-is-alchemy/blob/9efc8b7/effect-ui/src/album.ts). Both use Effect 4.2.1. In FRAME's installed browser Effect 4.2.0 on Node 26.12.0 all seven exports below returned `function`. This checks runtime names only. Typecheck a separate entry and exercise it before inferring compatibility. Leave the companion on its own Effect 4.1.4 and Alchemy 2.0.0-beta.87 lock.

```js
import {Command, UiSchema, Subscription} from 'effect/ui'
import {Html, BrowserHost} from 'effect/ui/html'
import {Button, Collapsible} from 'effect/ui/kit'
console.log([Command.Service, UiSchema.TaggedEnum, Subscription.make,
  Html.component, BrowserHost.mountEffect, Button, Collapsible].map(f => typeof f))
```

## First slice

Port one save and one reversible scale switch. Supply the study's TypeScript engine directly. [build05.mjs](../../../browser/build05.mjs) currently injects source and fixture digests. Keep that build step and resolve the same fixture relative to the new output. Fail on a fixture mismatch. Do not feed the rendered HTML bundle back into a component.

| Responsibility | Proposed boundary |
|---|---|
| Scenario and selection | A session root made with `Html.component(...).make(...)` owns scale, station, backend, selected operation and attempt number. Derive a [Scenario](../../../browser/src/study05/bindings.ts) via identity. Key a photo by backend, event and photo ID. Reusing the image does not transfer flags. |
| Execution | Define intents and completion with `UiSchema.TaggedEnum`. A keyed child emits one intent with `$.emit`. Root validates it via `onEmit` and starts `Command.Service` via `$.evolve(...).run(...)`. Follow F02's queue for saves, rejecting duplicate intent before dispatch. Pass [run, exists, moderate and sticker](../../../browser/src/study05/engine.ts) through a service. Preserve the actual [workflow](../../../browser/src/study05/workflow.ts), Layers and [policy](../../../browser/src/study05/policy.ts). |
| Completion | Match scope, backend, attempt and reset generation before changing selection. A late completion may be valid for its original record. After an ambiguous reply, inspect the scoped original and compare bytes before retry. An existence probe alone cannot establish a matching save. |
| Evidence | Adapt WorkflowEvidence into an immutable projection with operation, symbol, source digest, fixture digest and observed result. Keep recorded native facts on a separate read-only input with their own runner revision. Validate external data first. An absent receipt means unknown. Selecting a code line, opening a plan or closing the inspector must dispatch no domain command. |
| Navigation and explanation | Keep route, selected experiment and scale in the session. Use native links for addressable changes, Kit Button for action, Collapsible for optional details. Opening a view only selects its data. Source position, focus return and disclosure belong to the view. Bind the explanation to the selected result, including whether the user predicted before observing. |
| Lifetime and motion | Mount with scoped `BrowserHost.mountEffect` and interrupt the owning fiber on disposal. Follow [F01](https://github.com/blackmath88/effect-ui/blob/072e320/foundations/labs/foundations-02/f01/effect.ts) for `Subscription.make` keyed by dependencies when observing navigation. Release listeners on removal. Keep work above disposable inspectors. CSS or host-local animation follows committed state. Reduced motion gives the same result immediately. |

## Acceptance after the port

1. Run two independent builds with equal initial records, no mirrored events and separate storage. Remove the inspector mid-save, switch away, return, then repeat without mounting it. Require identical outcomes and operation counts. Remove the entire shell and reopen the device record. A memory store lives for its JavaScript context, so reloading is distinct from unmounting. This tests the [composability proposal](https://github.com/blackmath88/effect-ui/blob/f952231/docs/COMPOSABILITY.md) and [project map](https://github.com/blackmath88/effect-ui/blob/f952231/docs/PROJECT-MAP.md).
2. Preserve the photograph, source line and visible state through resize and reversal. Compare after fonts and images settle on identical engines, zoom and DPR. Measure loaded font weights, line boxes, glyph baselines, tracking, control heights and source coordinates. Include a deliberate mismatch to check that the comparison can fail.
3. Exercise real typing, native selection, long German text, pinch, 200% zoom, forced colours, Tab, Escape, focus return and pointer reversal at normal and reduced motion. [Neutral 05](https://github.com/blackmath88/effect-ui/blob/c1ecf37/systems-graphics/neutral/NEUTRAL-05-REVIEW.md) and [06](https://github.com/blackmath88/effect-ui/blob/48cfa66/neutral-06/docs/REUSABLE-FINDINGS.md) show why to separate visual review from interaction tests. [Plum](https://github.com/blackmath88/effect-ui/blob/81791af/plum-05/docs/HANDOFF-05.md) preserved a frozen original. [Glass 07.1](https://github.com/blackmath88/effect-ui/blob/f4e3f13/glass-07-1/GLASS-07-1-HANDOFF.md) exposed focus failures even after close resting matches. See the [earlier study inventory](../frame-04/port.md) for individual historical findings.
