# FRAME · HTML explainer 02

One photo booth in three worlds, and what its software really does when something changes. Plain HTML, CSS and browser modules. No framework, no dependency, no backend.

[Open the review copy](https://frame-html-explainer-02.imbodi55.workers.dev/) · [Evidence](EVIDENCE.md) · Alchemy 2.0.0-beta.87, companion Effect 4.1.4, browser Effect 4.2.0

```sh
node studies/explainer-02/preview.mjs      # builds, then serves http://127.0.0.1:4180 on this machine only
```

`build.mjs` alone writes `dist/`, which also opens straight from disk.

## Two experiments

**Add four booths (Alchemy).** Booths above the floor, managed resources below it. A visitor changes one declaration and sees what was planned, what was written to disk and what the app allows. Five experiments share the stage: more of the same, something new, asking twice, taking it down, asking for something nobody built.

**Swap the camera (Effect).** Two lines ask for a picture and never move. Four cameras can be plugged in, one has no plug, and every real one fails along the same path.

## Repeat the Alchemy run

```sh
npm ci --prefix companion --ignore-scripts --legacy-peer-deps
node studies/explainer-02/experiments/record.mjs           # a fresh run in a temporary folder, compared with recorded.json
node studies/explainer-02/experiments/record.mjs --write   # replaces the recording, then read the difference
```

It uses the unchanged stack from `companion/`. No cloud account, camera or printer.

| Kind | What it covers |
| --- | --- |
| Executable here | `experiments/record.mjs`, the companion and browser tests |
| Recorded | Every plan, file and answer in the Alchemy experiments, and the FRAME 05 receipts |
| Simulated in the browser | The three German FRAME 04 apps. They do not run the quoted code, and the page says so |
| Drawn | The camera experiment and scenes marked as illustration |
| Proposed | Professional cabins, scoring, a retail lab, regional rollout. Nobody has written them |

## How it fits together

| Folder | Holds |
| --- | --- |
| `experiments/` | `recorded.json` (observed), `experiments.json` (the words), `experiments.mjs` (joins both and asserts every sentence that depends on a fact), `resources.json` (which resource stands behind which part) |
| `content/`, `lens/` | Claims for nine parts in three worlds, their overview and comparison, tied to pinned lines |
| `src/` | State, content and rendering apart from each other, so a later port can keep the behaviour |
| `tests/` | See below |

The build stops when a quoted line, a companion file behind the recording, or a fact behind a sentence changes.

## Open a view directly

Append to `https://frame-html-explainer-02.imbodi55.workers.dev/` or `http://127.0.0.1:4180/`.

| View | Link |
| --- | --- |
| Entrance | `#view=entrance` |
| One booth becomes five | `#view=lab&change=capacity&step=one`, then `five` and `back` |
| Add a printer | `#view=lab&change=printing&step=before`, then `declared` and `used` |
| Ask twice, and tamper | `#view=lab&change=same&step=applied`, then `again`, `damaged` and `lost` |
| Take it down | `#view=lab&change=retire&step=running`, then `removed` |
| Ask for the impossible | `#view=lab&change=missing&step=twelve`, `cabin` or `lab` |
| Swap the camera | `#view=camera&input=replay`, `webcam`, `generated` or `cabin`, with `&outcome=fail` |
| What must exist | `#view=workspace&world=festival&cap=storage&map=resources` |
| Full system | `#view=workspace&world=festival&cap=moderation&map=full` |
| Compare all three | `#view=workspace&world=festival&cap=camera&depth=compare` |
| Story scene 1 to 7 | `#view=workspace&story=0` to `story=6` |

`&open=roles,plan,simpler,repeat` opens the evidence below an experiment.

## Check it

```sh
node --test studies/explainer-02/tests/*.test.mjs
export PLAYWRIGHT=/path/to/node_modules/playwright AXE=/path/to/axe-core/axe.min.js
for t in acceptance lab-acceptance camera-acceptance routes; do node studies/explainer-02/tests/$t.mjs chromium; done   # or firefox, webkit
node studies/explainer-02/tests/live.mjs https://frame-html-explainer-02.imbodi55.workers.dev
```

Build before the browser checks. `routes.mjs` opens every address at twelve widths and scans accessibility.

## Publish the review copy

`npx wrangler deploy --config studies/explainer-02/wrangler.jsonc` uploads `dist/` and nothing else. Always pass the config: `wrangler pages deploy` without it guessed the `browser/` folder and published that for a few minutes on 30 December 2026.
