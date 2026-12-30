# FRAME development

Programme context: read https://github.com/blackmath88/grimoire-effect-foldkit-alchemy/blob/main/AGENT-BRIEF.md first.

## FRAME’s purpose

For explainer work read [the current owner direction](docs/FRAME-VISION.md) first, then the [HTML mission](docs/FRAME-HTML-MISSION.md) and [layout references](studies/layout/README.md). Preserve the illustrated worlds, capability map, working apps and source comparison. [Explainer 02](studies/explainer-02/README.md) is the current study. Layout 04 was the starting point. The current mission supersedes the older layout brief.

Read [Explaining scale](docs/EXPLAINING-SCALE.md) before planning work. FRAME is a teaching exhibit about Effect and Alchemy. Repeat one operation at Birthday, Festival and Campaign scale. Show which code runs unchanged, which bindings, resources or policies change, and what that means for the photograph. Prioritise the explanation and reproducible evidence. Defer operational photo-booth features unless they teach a specific difference.

Treat “same code” as a claim to verify per operation. Distinguish simulated, planned, applied and observed outcomes. The historical one-to-five comparison reused the initial outputs. FRAME 05 separately applied five and read through those outputs. Preserve existing studies and disclose divergent paths.

## Working agreements

Read FOLDKIT.md before browser changes and the installed version-matched Effect AGENTS.md before Effect changes. Preserve Foldkit model/message/update/view boundaries. Do not upgrade dependencies incidentally. Browser and companion intentionally have independent pinned dependency trees.

subtree_prompted: true

Work only on the smallest requested slice. Run npm run typecheck, npm test and npm run build after code changes; record evidence and limitations in docs/HANDOFF.md. Keep source digests and archived receipts immutable. New evidence goes in a new file using evidence/v1/schema.json. Update specimen.json for capability or resource graph changes. Do not introduce private Git imports.

Only local synthetic fixtures are authorized by ordinary tests. Deployment, paid APIs, public/LAN listeners, physical printers, host mounts and real device operations require explicit scope. Never commit runtime data, grants, .env files, node_modules or native Alchemy state. No delegation unless explicitly requested.
