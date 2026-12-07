# One experience, different supporting resources

The research question is whether an activity can retain its workflow while its supporting world changes. Source product planning distinguished volume (more stations using existing resources), substitution (a compatible storage adapter), shape (an optional print capability adds resources), lifecycle, and authority. It did not establish global scalability or agent productivity gains.

```mermaid
flowchart LR
  capture[Browser synthetic capture] --> contracts[Effect capability contracts]
  contracts --> memory[Memory / IndexedDB album]
  memory --> ticket[Browser-local ticket]
  memory --> digital[Digital processing / synthetic print]
  station[Companion station A–E] --> http[Effect HTTP + station grants]
  http --> catalog[SQLite metadata and claims]
  http --> original[Filesystem original PNG]
  http --> spool[Optional digital file spool]
  visitor[Scoped visitor QR/link] --> http
  operator[Operator approval / withdrawal] --> http
  http --> display[Approved display feed]
```

The browser core is an unchanged selected source export from benchmark revision 59b99aef2137c5fc62385821043cc744f5fd4633. PhotoStore, JobQueue, Registry, Captioner, Faults and PrintSpooler remain Effect services; pure synthetic image functions provide actual bytes. Browser digital print completion is a synthetic receipt, not device output. The browser domain guards duplicate/conflicting capture identity, retired sessions, event scope and role, and validates persisted image structure.

The companion keeps SQLite on local disk and originals under an owned directory. Claims are opaque server-generated bearer grants. Station, operator and display scopes are distinct. Filesystem writes and catalog transactions support tested retry behavior; there is no general distributed transaction or production identity service.

```mermaid
flowchart TD
  workspace[FRAME.Workspace] --> catalog[FRAME.Catalog]
  workspace --> spool[FRAME.FileSpool: festival only]
  catalog --> runtime[Resolved outputs consumed by Catalog runtime]
  spool --> runtime
```

Native Alchemy uses localState, resource Providers, diff/reconcile/delete and resolved outputs. Birthday applies workspace/catalog; festival adds spool. Adding a station only changes grants. The lifecycle test proves first apply, no-op, profile change, deliberate registration drift and repair, release and retained sentinel. A manual Effect Layer and native outputs feed the same operation and produce equal digest/job outcomes. Removing the runtime spool binding refuses printing even with a correct declaration graph. This tests plan/runtime/receipt disagreement, not performance superiority.

USB UDisks2 and NAS/SMB selectors consume synthetic snapshots and an explicitly selected temporary path. They do not mount devices, use D-Bus, contact appliances or speak SMB. Selected-volume identity/disconnect tests only prove filesystem fixture behavior. IPP/CUPS integration, physical printing, device management, LAN phone delivery, migrations, unbounded capacity and enterprise deployment remain outside the verified slice.

The fictional birthday, Lakeside festival and Cola Coca campaign preserve the source product direction. Music needs performer approval, sports proposes team/timed judging rules, retail proposes customer opt-in. Only the short campaign recipe sketch exists in the executable edition; the larger Lab narrative and conceptual map are not copied as another runtime.
