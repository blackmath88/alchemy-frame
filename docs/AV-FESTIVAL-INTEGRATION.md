# Optional festival services

Open the organiser of a browser rehearsal and select **Open festival website**. On a local companion, start from its private stage launcher and choose the same link. The website, mobile web app and network study can also open directly with `?mode=festival&publication=web`, `app` or `network`. Preserve `host=companion` when opening an issued display session. The `session` parameter partitions browser rehearsals.

| Service | Lakeside Festival | Acoustic Gathering |
| --- | --- | --- |
| Approved website | Browser rehearsal or private companion reader | Browser rehearsal, separate event album |
| Mobile web app | Independent reader of the same feed | Disabled |
| Guest contribution | Repeat PNG submissions with a valid booth ticket enter the open review desk | Disabled |
| Social export and festival overlay | Download approved original or cropped, branded PNG | Disabled |
| Merchandise | Browse approved photographs, preview the native SVG shirt, choose size, create a synthetic receipt | Disabled |

**Visit Acoustic Gathering** opens a second publication recipe. **Open rehearsal booths** opens its isolated booth session. The base organiser uses Lakeside's shared station names and graphics. Acoustic Gathering's audience sees the second event's identity and service selection. The companion's festival authority currently serves Lakeside only.

A photographer's original stays intact. The festival overlay is a separate 1080-pixel-wide derivative with a source digest. The shirt mock is an original vector illustration. A synthetic order receipt lives in the current visitor view and never reaches a payment processor or production queue. The actual social export is a file download. Automatic official-API posting is proposed.

## Integration seams

- The publication Foldkit application owns its messages and model. The shared entry selects it for the three publication routes. It uses `StageDisplay` to read a projection, and has no moderation method.
- `programFor(scope)` exposes service flags. The two concrete programs share the same code path. An event recipe can supply the flags when integrating event-specific capabilities.
- `contribute(scope, ticket, file)` is a same-profile rehearsal adapter. It validates PNG input, rechecks the issuing photo's ticket, expiry and revocation inside the write transaction, and accepts repeat contributions for the same event. Resubmitting identical bytes with the same ticket is idempotent. It uses the existing station E moderation workflow. The operator must register the review booth and explicitly process and approve the guest image. Both visitor and artist images currently appear in that review desk. The connected website never accepts a claim ticket as an upload grant. The integration target is the independently implemented `/api/frame/parties` contribution authority, with invitations issued per event for `?party=join`, host control in `?party=setup` and approved viewing in `?party=wall`. The server must bind any festival invitation to the correct festival catalog before offering that link. This lane does not register festival albums in the separate party store.
- `festivalOverlay(photo, title)` returns a derived image, kind and source digest. This uses the party decoration pattern: an explicit client-side PNG derivative, zero new infrastructure resources, and an immutable original. The festival artwork and source identity are specific to this publication.
- Companion audiences use the existing display-scoped endpoints and grants. A publicly accessible venue website needs a separately deployed, narrowly scoped publisher. This study serves independent local browsers on loopback.

[Browser receipt](evidence/festival-publication/receipt.json) · [Networking study](FESTIVAL-NETWORKING.md) · [AV research](AV-RESEARCH.md)
