# Stage output in FRAME

The stage receives photographs through the media plane. A browser renders the approved gallery. A control API such as Companion REST or OBS WebSocket can inspect or configure software. A playback computer, switcher, video processor and physical display make up the apparatus at a venue.

| Experiment | Executed | Boundary |
| --- | --- | --- |
| FRAME stage feed | Two independent display-grant Chromium clients saw the same approvals and withdrawals on loopback | Mobile viewport emulation, no phone or stage hardware |
| Bitfocus Companion 5.1.4 | Official REST router, schema generator, auth middleware, token store and surface-list handler inside an isolated Node process | In-memory key table, synthetic disconnected inventory entry, no admin UI or device drivers |
| OBS RPC 1 | Handwritten Effect adapter identified to an authenticated synthetic peer over a real WebSocket and read GetVersion | Protocol fixture. No OBS Studio process or scenes |
| Native Alchemy 2.0.0-beta.87 | Reconciled a local display descriptor, observed drift, repaired and released it | Prepared file and scoped credential reference. No stage command, media publication or physical display operation |

## FRAME media

`StageDisplay.approvedPhotos` returns station, stable photo ID, source digest and image data. The typed failure is `FeedUnavailable`. The companion Layer reads the existing display-only `GET /festival/feed` and protected `GET /api/frame/photo/festival/:station/:id`, verifies original bytes, and reuses those bytes while the digest remains published. The browser rehearsal Layer projects the approved part of the event's IndexedDB album. A failed refresh clears the visible media. A fresh approval read precedes each export or synthetic order.

Use the private display launch link issued by the companion, then select **Open festival website** or **Mobile app**. Both are independent web surfaces. The actual server grant stays in the individual browser session. The website and mobile app route do not mint a grant. Review the two-client record and screens in [festival evidence](evidence/festival-publication/receipt.json).

## Bitfocus control plane

The pinned 5.1.4 OpenAPI document describes twelve operations in the surface and connection families. Connection listing, configuration, creation, deletion, movement and restart have distinct scope requirements. Surface operations inspect inventory or update brightness. This schema has no endpoint to send a video feed or arbitrary stage command. The generated read probe lists known surfaces. A disconnected synthetic inventory row exercises the API's nullable brightness, size and page fields. [Pinned API implementation](https://github.com/bitfocus/companion/tree/6b1f1ee943020e6730639dfa132c895604f4a288/companion/lib/Service/RestApi) · [Official REST guide](https://companion.free/user-guide/v5.1/remote-control/rest-api/) · [Authentication](https://companion.free/user-guide/v5.1/remote-control/rest-api/authentication/)

The full desktop/server distribution was outside the verified runtime. The release advertises account downloads, the macOS guide uses an application bundle, and this machine had no Linux container runtime for a headless isolated installation. The source-pinned embedded router allowed operation-level verification with no device backends or admin listener. See the [experiment and reproduction instructions](../research/av/companion-sdk/README.md).

## OBS control plane

The official protocol describes WebSocket frames and RPC requests in a custom JSON format. The adapter models the Hello / Identify / Identified exchange, challenge authentication, GetVersion request and correlated response. A future generator could translate request and response fields to Effect schemas while retaining the WebSocket session, request IDs and authentication in a transport adapter. There is no OpenAPI conversion in the OBS probe. [Pinned OBS protocol](https://github.com/obsproject/obs-websocket/blob/bbd1ef0af54598f3f9f105b2d1a79986afcfa910/docs/generated/protocol.json) · [Handshake](https://github.com/obsproject/obs-websocket/blob/bbd1ef0af54598f3f9f105b2d1a79986afcfa910/docs/generated/protocol.md)

Run `npm ci --ignore-scripts && npm test` inside `research/av/obs`. Effect 4.1.4 and ws 8.23.0 are independently locked. The fixture verifies the challenge response, sole read request, incorrect password and closed endpoint. The test host had no OBS Studio application installed. Scene switching, playback output, streaming and recording were outside this experiment. [OBS receipt](../research/av/obs/receipt.json)

## Native Alchemy lifecycle

The independent local study stack exposes `FRAME.ApprovedFeedDisplay`. It owns a local descriptor under an explicitly supplied root. Inputs select fit or fill and a scoped reference such as `display/lakeside`. Its output identifies the approved feed and configured fit. Credential material belongs to the session that explicitly consumes the reference. The current FRAME stage does not load this study descriptor automatically.

Run `npm test --prefix companion`. The test uses the same pinned native Resource, Provider, Plan.make and Apply.apply APIs as the FRAME workspace. It records create, no-op, configuration update, repair after an external file edit and delete. Publication requires a separate moderator action. [Provider](../companion/display-binding.mjs) · [Lifecycle test](../companion/display-binding.test.mjs) · [Recorded actions](../research/av/display-binding/receipt.json)
