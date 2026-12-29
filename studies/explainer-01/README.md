# FRAME · HTML explainer 01

One photo booth in three worlds, and what changes in the code. Plain HTML, CSS and browser modules. No dependency, no framework, no network.

```sh
node studies/explainer-01/preview.mjs      # builds, then serves http://127.0.0.1:4180 on this machine only
```

`build.mjs` alone writes `dist/`, which also opens straight from disk.

| Folder | Holds |
| --- | --- |
| `content/` | The claims for nine capabilities in three worlds, and `excerpts.json` with path, lines and SHA-256 of every quoted source |
| `lens/` | What each comparison puts in front. Every quote is checked against a pinned excerpt |
| `src/` | State, content and rendering in separate modules, so a later port can keep the behaviour |
| `EVIDENCE.md` | Every claim with its trace, receipt and limits |

Changing one character of a quoted source line makes the build fail and names the excerpt.
