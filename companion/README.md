# FRAME companion

From repository root, run npm run setup, then FRAME_ROOT="$(mktemp -d)" npm run companion. See ../README.md for grants, restart and loopback limits. npm test runs the native lifecycle, catalog, request-boundary, process-restart, selected-volume and mount-contract fixtures. The image module is read from ../browser/src/core/image.ts; no Git object database is needed.
