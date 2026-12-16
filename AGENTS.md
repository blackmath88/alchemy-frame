# FRAME development

Programme context: read https://github.com/blackmath88/grimoire-effect-foldkit-alchemy/blob/main/AGENT-BRIEF.md first.

Read FOLDKIT.md before browser changes and the installed version-matched Effect AGENTS.md before Effect changes. Preserve Foldkit model/message/update/view boundaries. Do not upgrade dependencies incidentally. Browser and companion intentionally have independent pinned dependency trees.

subtree_prompted: true

Work only on the smallest requested slice. Run npm run typecheck, npm test and npm run build after code changes; record evidence and limitations in docs/HANDOFF.md. Keep source digests and archived receipts immutable. New evidence goes in a new file using evidence/v1/schema.json. Update specimen.json for capability or resource graph changes. Do not introduce private Git imports.

Only local synthetic fixtures are authorized by ordinary tests. Deployment, paid APIs, public/LAN listeners, physical printers, host mounts and real device operations require explicit scope. Never commit runtime data, grants, .env files, node_modules or native Alchemy state. No delegation unless explicitly requested.
