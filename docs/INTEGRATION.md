# Static and local integration

Build with npm run build and copy the contents of browser/dist/ to a static prefix. Keep app.js, style.css, garden.svg, grounds.svg, evidence/ and dependency-licenses.md together. Serve directory indexes and correct MIME types before any host SPA fallback. Relative asset paths support a nested prefix.

Entry routes are ./?mode=birthday, ./?mode=birthday&store=device, ./?mode=festival and ./?mode=vision. Festival views use &view=booth, claim, operations or stage; station selection uses &station=A through E. Register E in operations first. Link to the product with native document navigation.

The static build has no network capability (CSP connect-src none), cloud SDK, remote session client or private source fetch. Same-origin embedding shares the IndexedDB authority boundary. Any new iframe host/origin policy needs explicit integration review. The companion is a separate process and frontend; static FRAME never silently switches to it.

The optional local companion binds 127.0.0.1:41819 only and prints temporary private links. Do not put those links in a public manifest or screenshot. The manifest publishes the listener base, not an access grant. Source validation does not authorize public deployment.

Browser pins are Effect 4.2.0 and Foldkit 0.170.0, retaining the source gallery's known peer accommodation (Foldkit expects Effect ~4.1.0). The override and --legacy-peer-deps are explicit. Companion pins are Effect 4.1.4 and Alchemy 2.0.0-beta.87. Keep these installations isolated. No compatibility upgrade was attempted during extraction.
