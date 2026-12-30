# FRAME · One app. Three levels of scale.

**What happens to the software when a birthday photo booth becomes a professional festival service and then a reusable enterprise campaign?**

FRAME is an interactive technical exhibit. A visitor recognises the activity in seconds, can operate it, and can investigate what it takes to run. The shorthand “one app” names the continuing activity. Every assertion about identical code must name the operation, implementation and evidence.

This is the owner direction after reviewing Layout 04. Read it before planning a new study. [HTML implementation brief](FRAME-HTML-MISSION.md) · [Build both references](../studies/layout/README.md) · [Bounded evidence criteria](EXPLAINING-SCALE.md)

## Preserve the idea

The first thing a visitor should be able to point at is the same booth in three different worlds. The last thing an engineer should be able to point at is a source line, a resource operation or a missing implementation that explains a difference.

Show how the activity grows in three ways. Volume changes the number of participants. New capabilities change the shape of the system. Organisational responsibility changes who can do what, and for how long. Keep all three visible. Adding cameras alone misses the point.

| World | Human request | What the scene should reveal |
| --- | --- | --- |
| Birthday | Leni wants to keep a picture and take home a print. | A laptop, a camera, a host and a local album. A parent quietly handles decisions that become explicit later. |
| Festival | Four visitor cabins and an artist camera need pickup, processing, printing and a stage. | Shared services, separate interfaces, asynchronous work, ticket holders, moderators and audiences. Physical cabins and venue equipment are illustrative unless verified. |
| Enterprise | Regional teams want to launch different events without rebuilding every integration. | Music might need stage approval, sport a competition and retail a print. Show what can be composed, what needs new logic, who approves it and what is retired. Three local scopes are demonstrated. Regional rollout and vendor support are proposals. |

Follow **Capture → Save → Process → Deliver**. A single familiar photograph can anchor the story. Preserve identity within a run. A replayed fixture in another scope is a different record. Never imply that an audience permission travels with the bytes.

### Three kinds of growth, kept apart

Explainer 02 showed that these must not share one picture. **More of the same** changes a number: one booth to five kept two resources and rewrote one file. **Something new** adds a resource and the code that uses it: a print queue prints nothing by itself. **Several owners** adds decisions no declaration can express. Say which kind a scene is about, and never let the one-to-five run stand in for a move from Birthday to Festival. [What was observed](../studies/explainer-02/EVIDENCE.md)

## How people find their way

The accepted groundwork is the structure of Layout 03 and the richer direction of 04. Keep the white drawing surface, restrained type, blue system drawings, red selection, original scale illustrations, working app access, persistent left story rail and selectable map. The current icons, app skins and technical navigation are open to refinement. Redesigning the embedded products is lower priority.

1. **Three seconds.** A separate entrance shows the laptop, festival and enterprise together. One question, three selectable worlds, a guided start and a direct route into the lab. No sales copy or feature gallery.
2. **Thirty seconds.** Select a world. The same drawings become the scale navigation. A small working-app preview stays visible. Select a camera and see the concrete equipment underneath the stable capability.
3. **Three minutes.** Follow the story or explore independently. Each step gives one request, one action and one consequence. Introduce a new relationship only when needed. Keep the whole map recoverable with one action.
4. **Ten minutes and beyond.** Inspect the requirement, implementation, resource plan, runtime and evidence. Compare all three scales in one aligned view. A developer can chase a call site and reproduce a bounded experiment without losing their place.

Scale, capability and depth are independent. Preserve the other two when one changes. The guided route can intentionally move to a new capability. A direct link, browser Back or returning from the app should restore the selection and keyboard focus.

Keep the positions of Camera, Identity, Storage, Processing, Printing, Pickup, Display, Moderation and Coordination stable. Begin with the path in focus. Selecting a part reveals its direct dependencies. “Show full system” exposes the rest. Distinguish absent, optional, proposed and operational elements with text or shape as well as colour. Explain what a connector means. Avoid decorative wires.

The inspector belongs to the selected object. Use questions like “What does the app ask for?”, “What supplies it here?”, “What must exist before it runs?” and “How do we know?”. Put short technical names beside those answers. Source should be visible without opening GitHub. Going deeper must always have a way back.

## The comparison is the lesson

For any capability, start with a falsifiable claim. Align the three worlds in columns. Show the common source once above the differing rows. Put a readable consequence next to each difference. A missing adapter deserves an explicit empty state. Never manufacture three implementations to fill three boxes.

### Camera · worked example

**Claim** — Once the capture adapter supplies an image in the expected form, the original browser command can consume it through the same service. A professional camera still needs a working adapter, hardware access and permission.

From the [browser command](../browser/src/frame/command.ts#L226-L246) and [capture contract and implementations](../browser/src/frame/cameraSources.ts#L102-L138):

```ts
const camera = yield* CaptureInput
const png = yield* camera.framePng
```

| Compare | Birthday | Festival | Enterprise |
| --- | --- | --- | --- |
| What visitors see | Laptop camera | Four visitor stations plus artist E | Three venue profiles |
| Existing example | Opt-in [webcam](../browser/src/frame/webcam.ts#L21-L31) or replay | Selected scenic sources simulate the stations | [Activation routing](../browser/src/frame/worlds.ts#L3-L12) separates music, sports and retail |
| What changes | Input selection and browser consent | Station, source and artist review policy | Event scope, local rules and capabilities |
| Remaining work | Handle refused or lost device access | Supply a real cabin adapter and validate the physical installation | Integrate each supported vendor and establish operational ownership |
| Alchemy boundary | No camera provisioned | A recorded station count can be reconciled independently of hardware | Regional and device provisioning require actual providers |

In the original command, the caller also chooses the input and supplies its layer. Make that visible. The two lines above describe the shared consumption point. They do not prove zero integration work.

The [FRAME 05 engine](../browser/src/study05/engine.ts#L19-L32) starts later. It loads the same WebP fixture and invokes [saveAndRetrieve](../browser/src/study05/workflow.ts#L9-L21) with [different identities](../browser/src/study05/bindings.ts#L10-L18). That is real evidence of shared saving. It does not exercise the webcam or prove vendor portability.

### Printing · worked example

**Question** — “We installed the printer. Why are there zero jobs?”

[The application](../browser/src/core/booth.ts#L147-L158) asks for PrintSpooler and submits a request. Queuing and completion are different states. [The local Alchemy stack](../companion/workspace.mjs#L218-L229) can provision the virtual spool. In the [recorded native test](studies/frame-05/native.md), setup left zero jobs. An explicit Print-Job completed one digital job with a separate PNG. No physical printer participated. The browser code and protocol test are two experiments. Connect them visually only when a trace proves the link. See [reproduction caveat](HANDOFF.md) for the PNG digest mismatch.

### What is easy, what is hard?

Annotate each change with the actual work and who owns it. Avoid arbitrary scores.

| Change | Best fit | Why and where the effort goes |
| --- | --- | --- |
| Switch between existing inputs | Configuration | Cheap when both adapters already honour the contract. |
| Exchange an in-process store | Effect layer | Reuse the consumer. Moving old data and changing persistence guarantees are separate work. |
| Own a persistent resource | Alchemy declaration and provider | Plan, apply, consume the output, detect drift and reconcile. The provider must implement that lifecycle. |
| Add a new cabin model | Device integration | Driver, protocol, consent, disconnect recovery and physical testing remain. |
| Allow a stage audience | Application policy | New rules, review UI, withdrawal and server enforcement. Storage does not decide who may publish. |
| Operate internationally | Organisational and operational design | Capacity, regional governance, retention and incident handling need independent proof. |

Compare manual wiring and Alchemy on equivalent topology and behaviour. Show when ordinary code suffices, what reconciliation buys, and which complexity moved into the provider. The same top-level workflow may hide substantial work elsewhere.

## Evidence discipline

- FRAME 04 embeds are synthetic interface studies. The older Foldkit application, FRAME 05 browser workflow and local native companion have distinct execution paths. [Operation matrix](studies/frame-05/research.md).
- The historical one-to-five benchmark reused the first outputs. FRAME 05 applied both configurations and consumed the fresh outputs. Two registration updates, zero new resources, unchanged directory. A separate handler interpreted the count. No throughput conclusion follows.
- “After the festival” asks whether a visitor can still collect a photo. In the festival test the claim survived reduction until explicit revocation. Distinguish this from the separate 1 → 5 → 1 run with seven retained originals.
- Label simulation, recorded observation, live local execution, proposal and failed reproduction adjacent to the claim. Never imply that clicking a browser control deployed infrastructure.

## Design lineage

[MCP Lab](https://github.com/blackmath88/mcp) contributes the stable workshop, guided route and evidence beside the object. The [Alchemy stack map](https://github.com/blackmath88/what-even-is-alchemy/blob/feat/v2-paired-playgrounds/src/lab/map.ts) distinguishes declarations from the provider world. Recover the [three-scale plan](https://github.com/blackmath88/what-even-is-alchemy/blob/feat/v2-paired-playgrounds/docs/PHOTO-BOOTH-THREE-SCALES-PRODUCT-PLAN.md) and [Software as Activity](https://github.com/blackmath88/what-even-is-alchemy/blob/feat/v2-paired-playgrounds/docs/SOFTWARE-AS-ACTIVITY-COLA-COCA.md) for the festival and campaign scope.

Study [Explorable Explanations](https://worrydream.com/ExplorableExplanations/) for editable assumptions, [Mechanical Watch](https://ciechanow.ski/mechanical-watch/) for revealing a familiar mechanism, [Red Blob Games](https://www.redblobgames.com/pathfinding/a-star/introduction.html) for manipulable diagrams, [spatial alignment](https://doi.org/10.1037/xhp0000726) for matching comparison rows and [narrative visualisation](https://idl.uw.edu/papers/narrative) for combining a route with free exploration.

Success means a visitor can point to one shared operation, one changed implementation, one resource Alchemy actually managed and one responsibility that remained human. An engineer can inspect the evidence and disagree with the claim.
