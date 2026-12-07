# Static and local integration

Build with npm run build and copy the contents of browser/dist/ to a static prefix. Keep app.js, style.css, garden.svg, grounds.svg, evidence/ and dependency-licenses.md together. Serve directory indexes and correct MIME types before any host SPA fallback. Relative asset paths support a nested prefix.

Entry routes are ./?mode=birthday, ./?mode=birthday&store=device, ./?mode=festival and ./?mode=vision. Festival views use &view=booth, claim, operations or stage; station selection uses &station=A through E. Register E in operations first. Link to the product with native document navigation.

The static build has no network capability (CSP connect-src none), cloud SDK, remote session client or private source fetch. Same-origin embedding shares the IndexedDB authority boundary. Any new iframe host/origin policy needs explicit integration review. The companion is a separate process and frontend; static FRAME never silently switches to it.

The optional local companion binds 127.0.0.1:41819 only and prints temporary private links. Do not put those links in a public manifest or screenshot. The manifest publishes the listener base, not an access grant. Source validation does not authorize public deployment.

Browser pins are Effect 4.2.0 and Foldkit 0.170.0, retaining the source gallery's known peer accommodation (Foldkit expects Effect ~4.1.0). The override and --legacy-peer-deps are explicit. Companion pins are Effect 4.1.4 and Alchemy 2.0.0-beta.87. Keep these installations isolated. No compatibility upgrade was attempted during extraction.

## Nested-prefix acceptance

From the root run `npm run setup` and `npm run build` on Node 25.8.2. Use `browser/dist/index.html` as the entry and mount the entire `browser/dist/` directory at `/playgrounds/frame/`. A temporary loopback host can exercise this exact layout:

```sh
frame_site="$(mktemp -d)"
mkdir -p "$frame_site/playgrounds/frame"
cp -R browser/dist/. "$frame_site/playgrounds/frame/"
python3 -m http.server 41821 --bind 127.0.0.1 --directory "$frame_site"
```

| URL suffix after `http://127.0.0.1:41821/playgrounds/frame/` | Controls and observation |
| --- | --- |
| `?mode=birthday` | Capture photograph, then reload to verify the memory album clears. |
| `?mode=birthday&store=device` | Capture photograph, Download original, then reload to verify the same original remains. |
| `?mode=festival&session=acceptance&view=operations` | Register artist lounge. After the artist capture, Process next print and Approve. |
| `?mode=festival&session=acceptance&view=booth&station=E` | Capture photograph, then expand Show claim ticket. Keep the ticket out of screenshots. |
| `?mode=festival&session=acceptance&view=claim` | Enter the ticket and select Retrieve original in a same-profile tab. |
| `?mode=festival&session=acceptance&view=stage` | Check the approved capture appears. Withdraw it from Operations and confirm it disappears. |
| `?mode=vision` | Check the Global · Cola Coca music, sports and retail concept. |
| `evidence/v1/native-comparison.recheck.json` | Read the fresh native-local/manual comparison envelope. |

The static artifact includes the checked evidence JSON allowlist and both attribution files. The historical screenshot and test logs remain in the source evidence directory. Keep companion grant links, visitor claim tickets and any physical-device captures out of public artifacts.
