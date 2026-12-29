# FRAME 04 · The photograph that explains Alchemy

[Review together](https://study.frame-04-alchemy-frame.pages.dev/review/) · [A · Physical](https://study.frame-04-alchemy-frame.pages.dev/physical/) · [B · World](https://study.frame-04-alchemy-frame.pages.dev/world/) · [C · Instrument](https://study.frame-04-alchemy-frame.pages.dev/instrument/)

The owner chooses the visual reference. The [standalone report](../frame-03/standalone.md) identifies the behavioural reference and the [Lab report](../frame-03/lab.md) follows the separate teaching experiments. The [port proposal](port.md) maps the services, state and experiments for FRAME 05. No port has started.

## Five minutes

1. **0–1 · Make something.** Open A. Change the crop with 1×. Press Auslösen, then Noch mal. Try S/W and save. Note the number on the print. Merken changes only a preference. Sternkopie produces a second number. Reopen the original from Album.
2. **1–2 · Open the case.** Choose Gehäuse öffnen, then Drucker einsetzen. Check what changed before ordering a strip. Print, return to the photo and follow Weiter through Nachweis. The album survived both changes. The simulated job count increased only when you ordered.
3. **2–3 · Move around.** Open [B at the lake](https://study.frame-04-alchemy-frame.pages.dev/world/?mode=festival). Visit booth D, save, note the pickup code and return to the map. Now take one at E. Open Bühne in a second tab on this same origin and browser profile.
4. **3–4 · Change the audience.** In Freigabe, only E can produce a review preview. Prepare it, approve it, check the stage, then withdraw. The stage clears. Abholung still retrieves the original with its code. This is a role simulation. No anonymous user is actually authorized by those letters.
5. **4–5 · Change the scale.** Open [C in Port Echo](https://study.frame-04-alchemy-frame.pages.dev/instrument/?mode=campaign). Capture, save and inspect Zentrale. Enter Relay Park and check its album. Compare the [three explanations](https://study.frame-04-alchemy-frame.pages.dev/review/?view=trace&width=390) and [slow cameras](https://study.frame-04-alchemy-frame.pages.dev/review/?view=camera&speed=slow&width=390). Try the same journey at normal speed and without transitions.

Each directory supports mode=birthday, festival or campaign. The view parameter selects camera, album, detail, print or trace. Festival also has wall, queue, stage and pickup. Campaign has overview. World has map. Use station=A through E where applicable. A photo number in the URL resolves only inside its local scope. The hub's demo=1 namespace seeds one example per visited empty scope and direction. Reset clears those examples. Direct product entries start clean in a new profile. The stage opens separately and has no navigation to private photos. Close its tab to leave.

## Design decisions and independent review

Preserve the first visible shutter and the existing separation between a scenic view, a saved photograph and an audience. Preserve the image itself while explaining it. The Lab loses that continuity when the monster takes over. The HTML studies test whether the same small photo can carry both the consequence and the explanation.

| Direction | Judgement | Trade-off |
| --- | --- | --- |
| [A · Sofortbild](physical.webp) | The recessed finder, shutter travel and counter make the first action especially inviting. The same photo sits beside a paper mechanism when the case opens. | The enclosure consumes space on a small screen. It explains paper more naturally than cross-site ownership. |
| [B · Gartenfest](world.webp) | The illustration is the navigation. The booth, album and public stage are places. Adding a print destination draws a route. | The three scales reuse a park. Its geography is metaphorical, especially for the campaign. Labels need more deliberate placement than a linear control bar. |
| [C · Sucher](instrument.webp) | The contact previews let you compare actual framing and tone. The two outputs distinguish stored photos from print jobs. | The instrument assumes more familiarity with camera controls. The optical readings are fictional. |

[Phone comparison](mobile.webp) · [Photo routes](routes.webp) · [Motion samples](motion.webp)

Three reviewers operated the localhost applications and inspected desktop and phone renders. Their six perspectives informed changes, without a numerical score.

- **Originality and education.** The first explanations converged on the same line diagram. A now exposes rollers and an album, B draws the second link across the park and C patches a second channel. Direct printing originally contradicted the receipt. It now explicitly connects and prints. A second visual review passed all six connection and print paths. A final edit moved B's print destination onto land and corrected C's singular count.
- **Interaction and accessibility.** The phone finder initially cropped a different image from the print. The saved recipe now preserves that crop. Removed duplicate Karte actions, labeled the zoom value, condensed the festival selector on phones and made a withdrawn photo disappear immediately. The next review found a submission could push a focused approval outside the viewport. Restore the same control and scroll it into view on storage changes.
- **Port feasibility and honesty.** Refresh used to select the newest copy and a second tab could report stale approval. The scoped number now survives refresh. Storage updates refresh detail and stage. The audience can no longer enter moderation through a stage control. Keep domain identity and scoped subscriptions in the future port. Do not port wholesale DOM replacement.

### Reference and refinement method

The [refine-ui branch](https://github.com/blackmath88/effect-ui/tree/tools/refine-ui/.agents/skills/refine-ui) provided three passes. Composition exposed repeated controls and the crowded phone station row. Detail exposed duplicate camera labels, the misaligned campaign pin and the lost crop. Interaction exposed focus loss, stale detail, movement that replayed on every explanatory step and the print contradiction. Recheck each change with the same photo, viewport, font and route.

- [Polaroid self-timer](https://support.polaroid.com/hc/en-us/articles/360012476259-How-do-I-use-the-self-timer-feature-with-Polaroid-Now-camera) informed cancellation at the same shutter. [Exploratorium Shadow Box](https://www.exploratorium.edu/exhibits/shadow-box) suggested showing a retained result before teaching the mechanism.
- [Design Museum on Rams](https://designmuseum.org/discover-design/all-stories/what-is-good-design-a-quick-look-at-dieter-rams-ten-principles) informed the small control set. [OP-1 field](https://teenage.engineering/products/op-1) suggested grouping by touch and consequence. The red shutter is the only raised high-emphasis control.
- [ATEM Mini multiview](https://documents.blackmagicdesign.com/UserManuals/ATEM_Mini_Manual.pdf) informed a separate monitor, review and program output. [Apple accessibility guidance](https://developer.apple.com/design/human-interface-guidelines/accessibility) informed single-action controls, motion alternatives and keeping pinch zoom available.

Motion uses 90 ms shutter depression, three 650 ms count beats, 520 ms development, 390 ms transfer and 260 ms spatial reveals with ease-out. At the halfway sample both 180 and 260 ms openings still clipped the last part of the lesson. Keep 260 for the first opening to follow the physical movement, then change subsequent lessons instantly. Slow mode triples durations. Reduced motion and instant mode remove travel and flash, retaining the cancellable countdown. A withdrawn image leaves the public DOM immediately. Only the empty message settles. These timings are design judgements, not device measurements.

## Operational boundary

Only static assets are served. The original birthday and musician portraits and illustrated park are generated fictional artwork. Other views use [FRAME's CC0 panorama source material](../../../provenance/scenic-sources.json). DM Sans uses a local Latin variable font with [its licence](../../../studies/frame-04/shared/FONT-LICENSE.txt). No camera, live video, upload, physical paper, cloud resource changes or analytics. Captures store a reference to a bundled still, crop and colour settings in localStorage. Repeated identical settings give identical pixels. Copies reference the original number. This is weaker than the reference's independently persisted image bytes. Print strips are previews with simulated job counts.

The studies use the expanded five-station festival and the standalone E-only policy. They omit real grants, ticket expiry, simultaneous-writer conflict resolution, remote clients, the party host setup flow and persistent resource execution. Station, operator and viewer are presentations within a single browser trust boundary. The same-origin review frames contain only the public studies. Never use this storage or these codes for personal photos. Clearing site data removes everything. Campaign numbers are local counts. The static resource graph and specimen manifest are unchanged.

**Recommendation for FRAME 05.** Take one owner-selected design through three controlled changes. Decorate a copy, swap an in-process Effect layer, then provision a separately owned queue and repair its registration. Ask for a prediction and show the observed receipt at each step. The native run changed two resources when adding four booths even though it created none. That is a better test of understanding than counting servers.

See [verification and deployment](verification.md) for reproduction and limitations.
