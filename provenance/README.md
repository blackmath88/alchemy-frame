# Source lineage and selection

source-files.json records original file bytes before extraction edits; sha256 is not a claim that every exported file is unchanged. export-files.json records the final selected export bytes (excluding itself). Differences are explicitly enumerated in docs/HANDOFF.md. New standalone files have no source-file record. No Git history or repository credentials are needed.

The six browser/src/core files, static SVG artwork, original receipt/schema JSON and historical birthday image must match their source-file digests. Preserve those original receipts. Record any later evidence separately and never rewrite a historical capture to make a new claim.

The source project license is unresolved; the retained third-party notice is attribution, not a blanket license grant for FRAME. See docs/PUBLICATION.md.
