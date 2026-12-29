# FRAME 05 · One photograph, three scales

[Open the integrated exhibit](https://study.frame-05-alchemy-frame.pages.dev/) · [A · Code](https://study.frame-05-alchemy-frame.pages.dev/?study=code) · [B · World](https://study.frame-05-alchemy-frame.pages.dev/?study=world) · [C · Predict](https://study.frame-05-alchemy-frame.pages.dev/?study=predict) · [Review hub](https://study.frame-05-alchemy-frame.pages.dev/review)

**One named operation survived.** All three browser configurations executed [saveAndRetrieve](../../../browser/src/study05/workflow.ts#L9) with the same WebP. Event and booth identities changed, the service implementation was interchangeable, and approval required additional logic. The [operation matrix](research.md) distinguishes this from the older Foldkit application, FRAME 04 simulations and independent companion workload. A percentage across those codebases would obscure the difference.

## Visitor route · 90 seconds

1. **0–25 s.** In Geburtstag, press **Speichern & prüfen**. The exercise takes a fixed synthetic image and compares the retrieved bytes. Tap line 12. The code asks for a place to put a photo. The currently selected place is temporary. Change Flüchtig to Auf Gerät. The device album starts empty on first use. Save there and refresh.
2. **25–55 s.** Choose Festival. Track the same source line. Five cameras now lead to one album. Choose E and save. Open **Alchemy · Aufzeichnung** and step forward. Two resources were updated and no new database was created. This is a replay of a real local experiment. Close it.
3. **55–90 s.** Choose Kampagne. In Versuch 08 use **Auflösen → An allen Orten prüfen**. Visit two locations and compare the number 1 beside different names. Mark one as a favourite, review it, approve it and withdraw it. The picture stays. Public display was a separate choice.

## Developer route · five minutes

- **Minute 1.** In [Code](https://study.frame-05-alchemy-frame.pages.dev/?study=code), select line 11 and open the full function. Step into upload via Nachweis. Registry checks the identity, PhotoStore writes once and JobQueue accepts pending work. Only the original is verified here. No thumbnail worker runs.
- **Minute 2.** Compare the contract, Layer and call site. Try [switching storage](https://study.frame-05-alchemy-frame.pages.dev/?lab=2). A second save at the same key and bytes is a duplicate. The [browser report](workflow.md) includes negative controls. The demo fixes sequence 1 and does not implement a production sequence allocator.
- **Minute 3.** [Predict](https://study.frame-05-alchemy-frame.pages.dev/?study=predict) before opening the recording. Compare Plan, Angewendet, Ausgaben und Registrierung and Beobachtet. Inspect transition and exerciseStations. The directory value alone cannot identify which apply produced it.
- **Minute 4.** [Compare manual and native](https://study.frame-05-alchemy-frame.pages.dev/?open=manual). Both repaired registration drift. The manual version owns its comparison and atomic replacement. The native version uses Alchemy's dependency graph, persistent state and provider lifecycle. The provider still needs comparison and repair code. Open [repair](https://study.frame-05-alchemy-frame.pages.dev/?lab=6&open=native), then Abbau.
- **Minute 5.** Inspect [the policy boundary](https://study.frame-05-alchemy-frame.pages.dev/?lab=10). Compare the conditional in decide with the absence of audience logic in saveAndRetrieve. Check the [evidence inspector](https://study.frame-05-alchemy-frame.pages.dev/?open=evidence) and follow a pinned source link.

## Engineer route · reproduction

Use a fresh clone at the PR head, Node 26.12.0, npm 11.20.0 and Chromium. Run from the repository root. Browser Effect 4.2.0 and companion Effect 4.1.4 with Alchemy 2.0.0-beta.87 have separate pinned dependency trees.

```sh
npm ci --ignore-scripts
npm run setup
npm run typecheck
npm test
npm run build
node browser/build05.mjs
node scripts/source05.mjs
node browser/test05.mjs
node --test companion/native05.test.mjs
python3 -m http.server 4177 --bind 127.0.0.1 --directory studies/frame-05
```

Open [localhost](http://127.0.0.1:4177/). Set CHROMIUM to the browser executable if necessary. The root tests already include the new native tests. The explicit repeat independently exercises temporary storage, SQLite and loopback virtual IPP. It compares the serialized result with the committed recording, then cleans up. No cloud account or printer is required. The generation steps create ignored engine.js, source.json and workflow.json. The source extractor checks each file against Git and checks the common fixture identity. The deployed revision can be selected explicitly with `node scripts/source05.mjs 3d0942b` while the extracted sources match. Never deploy the repository root.

For the UI suite, install Playwright 1.66.1 in a separate tooling directory with matching browsers. Run in another shell with the local viewer still open.

```sh
tools=$(mktemp -d)
npm install --prefix "$tools" --no-audit --no-fund playwright@1.66.1
export NODE_PATH="$tools/node_modules"
node scripts/check05.cjs chromium
node scripts/check05.cjs firefox
node scripts/check05.cjs webkit
```

FRAME_URL selects another origin with no trailing slash. The script uses isolated browser contexts. The browser [receipt](workflow.json) is a recording. Live receipts are scoped to the current visit. [Native evidence](../../../studies/frame-05/native.json) and [method](native.md) explain the separate CatalogService implementation and its limits. Inspect the fields rather than taking a green status as proof.

## The result that changed the explanation

The historical code planned 1 → 5 but reused the first outputs. The [new transition](../../../companion/native05.mjs#L411) actually applies five, reads the registration, passes the fresh outputs into a newly opened catalog and reopens the originals. The profile remains Birthday to isolate the count. A separate Festival profile tests publication and admission.

| Applied count | Proposed and applied | Handler permits | Newly verified | Tracked originals after step |
| --- | --- | --- | --- | --- |
| 1 | Create workspace and catalog | A | 1 | 1 |
| 5 | Update both, zero creates | A–E | 5 | 6 |
| 1 | Update both, zero creates | A | 1 | 7 |

Every repeat plan converged. The returned values were identical. The changed registration supplies metadata. The harness passes the observed configuration to the handler and exercises the catalog directly for admitted stations. Station gating does not erase identities or revoke existing claims. The separate Festival exercise retained five originals and a previously issued claim until explicit revocation. Campaign reused one catalog under three event keys, without any new regional deployment. No throughput claim follows.

See [design and verification](review.md) and the [FRAME 06 proposal](effect-ui-port.md). Await owner evaluation before porting.
