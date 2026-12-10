# One experience, different supporting resources

The research question is whether an activity can retain its workflow while its supporting world changes. FRAME V2 tests this across all five APERTURE scaling axes — **volume**, **substitution**, **structural-capability**, **lifecycle**, and **authority** — comparing **Manual Effect** (`Context.Service` + `Layer`) against **Native Alchemy** (`Stack`, `Resource`, `Provider`, `Plan.make`, `Apply.apply`, `localState`) on the exact same workflow function (`0` workflow lines changed).

```mermaid
flowchart LR
  capture[Capture Booth: scenic replay / opt-in webcam] --> contracts[Effect capability contracts]
  contracts --> memory[Browser Memory / IndexedDB album]
  memory --> ticket[Same-profile browser ticket]
  station[Companion Station A–E + Foldkit UI] --> http[Effect HTTP + Schema + Grants]
  http --> catalog[SQLite catalog + atomic filesystem originals]
  http --> spool[FRAME.FileSpool: digital PNG]
  http --> ipp[FRAME.VirtualIppSpool: RFC 8010/8011 loopback IPP]
  visitor[Scoped visitor QR/link] --> http
  operator[Operator moderation & Alchemy lifecycle] --> http
  http --> display[Approved Stage Display feed]
```

## Browser vs Companion Boundary

The browser core (`browser/src/core/*`) preserves the unchanged benchmark Effect contracts (`PhotoStore`, `JobQueue`, `Registry`, `Captioner`, `Faults`, `PrintSpooler`). The Foldkit V2 UI (`browser/src/frame/*`) separates pure Schema models, past-tense messages, immutable `update`, evidence-driven SVG projections (`graphStateOf`, `festivalMapOf`), and views from runtime boot (`entry.ts`).

The static build (`browser/dist/`) uses a network-disabled connection policy (`CSP connect-src 'none'`) and ignores companion credentials. It serves its assets from the same static origin. Browser storage (volatile Memory or 40-photo IndexedDB) and Companion storage (SQLite + atomic filesystem originals) are strictly separate hosts with explicit UI boundary badges and no implicit migration.

## Native Alchemy Resource Graph & Virtual IPP

```mermaid
flowchart TD
  workspace[FRAME.Workspace] --> catalog[FRAME.Catalog]
  workspace --> spool[FRAME.FileSpool: digital PNG]
  workspace --> ipp[FRAME.VirtualIppSpool: loopback RFC 8010/8011]
  catalog --> runtime[Resolved outputs consumed by Catalog runtime]
  spool --> runtime
  ipp --> runtime
```

- `Plan.make` previews resource actions and drift without mutating disk; `Apply.apply` reconciles `create`, `noop`, config changes, drift repair, and `release`. Deploy/apply never executes capture, print, or delivery operations.
- Release deletes `profile.json` registration while retaining original PNGs, `.owner`, and the retention sentinel.
- Omitting the runtime spool binding against a festival-applied workspace triggers `wrong-binding` (`503`), proving Plan / Runtime / Receipt discrepancy detection.
- `companion/ipp.mjs` implements a real RFC 8010 / RFC 8011 binary IPP/1.1 & IPP/2.0 loopback server (`Get-Printer-Attributes`, `Validate-Job`, `Print-Job`, `Get-Jobs`) bound strictly to `127.0.0.1:0` and verified against Apple's `/usr/bin/ipptool` on loopback only — never touching system CUPS queues or physical printers.
- USB UDisks2 and NAS SMB selectors (`companion/mount-contract.mjs`) remain explicitly preview-only contract fixtures over owner-supplied JSON snapshots and temporary `.frame-volume` markers. They never mount OS devices or open D-Bus/SMB sockets.

See [docs/STACK-AUDIT.md](STACK-AUDIT.md) for the complete file-by-file Effect/Foldkit/Alchemy audit.
