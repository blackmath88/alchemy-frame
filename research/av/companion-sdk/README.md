# Companion 5.1.4 read probe

Run from this directory with Node 26.14.0. FRAME itself retains its original browser and companion pins.

```sh
npm ci --ignore-scripts
npm run setup
npm test
```

Setup fetches public source at the exact revisions recorded in setup.mjs. It does not install the Companion or Distilled monorepo. The first setup needs internet for source and packages. Subsequent verification uses the checked-out source and loopback. Use `npm run generate` to regenerate the tracked official schema and the selected client.

| Artifact | What it establishes |
| --- | --- |
| openapi.json | Response of the pinned router's real GET /api/v2/openapi.json |
| generated/companion.ts | Reproducible, read-only Distilled Effect SDK slice for GET /surfaces/v1 |
| verify.mjs, protocol.ts | Strict response validation, fixture and authenticated loopback executions |
| receipt.json | Schema and SDK hashes, full-generation operation count and hash, typed failures and live response |

The setup follows APERTURE's pinned compiler checkout and double-generation method. FRAME uses Distilled's generic REST protocol, per-call redacted credentials, strict generated response validation, and an explicit allowlist for the single operation. Twelve operations are generated twice in memory from the full spec to measure reproducibility. The retained client exposes one GET. A narrow fixture verifies the method, path, success and a malformed response. [APERTURE SDK evidence](https://github.com/blackmath88/alchemy-aperture/blob/2e828b8650c254fe99896cb10b42a6815fbe8957/docs/SDK.md) · [Pinned Distilled source](https://github.com/alchemy-run/distilled/tree/fc948a0d9cc4912e8b029ced81f0531e545dbccc)

The live probe compiles unmodified pinned router, auth, token-store, OpenAPI and surface endpoint sources. A local Express host mounts those modules on an ephemeral 127.0.0.1 port. The host supplies an in-memory key table, a single synthetic disconnected surface, an empty connection router, a quiet logger and an empty Swagger UI mount. It accepts only GET. A synthetic inventory row is data returned by the backend fixture, not a registered piece of hardware. The router and HTTP interactions are real. The source slice intentionally omits the desktop launcher, production registry, admin UI and device drivers.

The operation succeeds with a read-scoped token, fails with HTTP 401 for missing or revoked keys, and fails with HTTP 403 for an authenticated key scoped solely to connections. The fixture host revokes its in-memory key directly. The final read returns Effect's typed HttpClientError after the host closes the socket. Raw keys never enter the receipt.

The runtime was verified with Node 26.14.0, Distilled core 1.0.0-rc.20 and Effect 4.1.4. Bitfocus and Distilled license files accompany the experiment. No packages from this directory are included in the public browser build.
