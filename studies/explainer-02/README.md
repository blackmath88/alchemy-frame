# FRAME · HTML explainer 02

One photo booth in three worlds, and what changes in the code. Plain HTML, CSS and browser modules. No dependency, no framework, no network.

```sh
node studies/explainer-02/preview.mjs      # builds, then serves http://127.0.0.1:4180 on this machine only
```

`build.mjs` alone writes `dist/`, which also opens straight from disk.

| Folder | Holds |
| --- | --- |
| `content/` | The claims for nine capabilities in three worlds, and `excerpts.json` with path, lines and SHA-256 of every quoted source |
| `lens/` | What each comparison puts in front. Every quote is checked against a pinned excerpt |
| `src/` | State, content and rendering in separate modules, so a later port can keep the behaviour |
| `EVIDENCE.md` | Every claim with its trace, receipt and limits |

Changing one character of a quoted source line makes the build fail and names the excerpt.

## Open a view directly

Append to `http://127.0.0.1:4180/`.

| View | Link |
| --- | --- |
| Entrance | `#view=entrance` |
| FRAME Lab, five-booth replay | `#view=lab&change=capacity&step=five` |
| Camera, compare all three | `#view=workspace&world=festival&cap=camera&depth=compare` |
| Printing, compare all three | `#view=workspace&world=birthday&cap=printing&depth=compare` |
| Map, full system | `#view=workspace&world=festival&cap=moderation&map=full` |
| Story scene 1 to 7 | `#view=workspace&world=birthday&cap=camera&story=0` to `story=6` |

`world` is `birthday`, `festival` or `enterprise`. `cap` is `camera`, `identity`, `storage`, `processing`, `printing`, `pickup`, `display`, `moderation` or `coordination`. `depth` is `app`, `effect`, `alchemy`, `evidence` or `compare`. They combine freely.

## Check it

```sh
node --test studies/explainer-02/tests/*.test.mjs
PLAYWRIGHT=/path/to/node_modules/playwright node studies/explainer-02/tests/acceptance.mjs chromium   # or firefox, webkit
PLAYWRIGHT=/path/to/node_modules/playwright node studies/explainer-02/tests/lab-acceptance.mjs
```

Run `build.mjs` before the second command. Screenshots are in `screenshots/`.
