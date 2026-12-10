# Birthday parties

In **The Birthday → Event setup**, open **Set up your party**. Save a recipe before issuing a link or opening a wall. The host can open any saved photo in the studio, position a drawn decoration, choose the original or rendered copy and then download or print that choice. The local garden replay and camera adapters are the same ones used in the booth. Decoration happens entirely in the browser. The album keeps the original; a decorated PNG is generated on demand.

## Where the album lives

| Party experience | Storage and authority |
| --- | --- |
| Birthday in the static build | IndexedDB on this profile. The first party reads the existing Leni album. A local wall can show approved images on a second tab of that profile. |
| Birthday operator in the companion launcher | Existing SQLite catalog and content-addressed files. The first party uses the existing `birthday` event and station A, so guest contributions also appear in the connected booth album. The host reopens or refreshes the album to see arrivals. |
| Next birthday | Enable recurring birthdays, enter a name and select **Create birthday**. Each new birthday gets a UUID and a separate album. Links keep their original event scope. The host can return to previous events. The application does not copy old photos to a new event or transfer browser albums to the companion. |

The companion listens on loopback. Start it with a persistent `FRAME_ROOT` and use the **birthday operator** link in its private launcher file. The local web rehearsal uses separate Chromium profiles on one machine. A physical phone would need a reachable private HTTPS origin, a matching allowed origin/host on the companion and an invitation minted for that address. Current QR payloads point to the companion’s loopback origin. Phone scanning, physical camera hardware and printer output have not been verified.

## Permissions and resources

The recipe is an Effect Schema containing seven Boolean selections: `guestCameras`, `sharedAlbum`, `photoWall`, `decorations`, `printing`, `recurring` and `accounts`. Each host instantiates the schema using its own pinned Effect package.

On the companion, guest inputs and wall reads resolve to optional `Contributions` and `PhotoWall` Effect layers. Both call the existing Catalog. Guest inputs and the display reuse the shared catalog even when the host has not selected the album separately. The wall uses the same approved-only feed and per-image authorization as the festival stage. Approval starts off for new photos. Revocation and withdrawal take effect on subsequent reads, including the wall's three-second refresh. Copies already downloaded to a device remain there.

A native plan preview runs `Plan.make` in a separate local stage when the recipe requires shared persistence. It describes the existing workspace/catalog provider topology. It never applies the preview or allocates a resource per party or guest. A recipe containing only client-side options has an empty resource plan. Browser printing uses the system dialog. Family accounts are a research choice and do not grant album access.

## Browser and HTTP contracts

`?party=setup` uses the current profile. `?party=setup&host=companion` uses the Birthday operator credential already adopted from the private launcher. Add `event=<id>` for an archived party. Issued links open `?party=join&event=<id>#invite=…` or `?party=wall&event=<id>#invite=…`. The capture surface requires explicit camera permission. A local same-profile wall uses `?party=wall&local=1&event=<id>`. Guest and display credentials use role- and event-specific tab storage. They never occupy the host grant slot.

All party endpoints use `/api/frame/parties`. In this table, `:event` and `:id` are path parameters.

| Method and path | Authority and result |
| --- | --- |
| `GET /api/frame/parties` (base URL), `GET /:event` | Birthday operator. Archive list or recipe, photo metadata and closable link IDs. |
| `PUT /:event/recipe`, `POST /:event/plan` | Birthday operator. Save or preview `{recipe}`. Disabling guests or the wall retires its issued links. Re-enabling the feature requires new links. |
| `POST /:event/next` | Birthday operator. Create a new named event from the current recipe when recurring birthdays are enabled. |
| `POST /:event/links`, `DELETE /:event/links/:id` | Birthday operator. Issue a four-hour join or wall link, or revoke it. SQLite stores a digest of the bearer secret. |
| `GET /:event/invitation` | Valid guest for that event. Event name and expiration only. |
| `PUT /:event/contributions/:id` | Valid guest for that event. Raw camera PNG with a UUID retry key. Same key and bytes are idempotent. The result contains an ID, digest and byte length. |
| `PUT /:event/captures/:id` | Birthday operator. Save a host capture through the same immutable storage operation. |
| `GET /:event/photos/:id`, `PUT /:event/photos/:id` | Birthday operator. Read exact bytes or set `{approved}`. |
| `GET /:event/wall`, `GET /:event/wall/:id` | Valid event display. Read the approved-only feed or an approved PNG. |

Each upload is limited to 8,000,000 streamed bytes and 32 megapixels. The companion validates the compressed scanlines of canvas PNGs and checks the grant again after the body arrives. Each invitation allows 24 upload attempts per minute and 200 distinct photos. Retrying an existing photo with the same bytes does not consume another photo slot. The rate and photo count survive restart. Typed JSON refusals include `WrongGrant`, `Revoked`, `Expired`, `TooLarge`, `InvalidPhoto`, `UploadRate`, `UploadQuota`, `Conflict` and `PhotoUnavailable`. The original five-minute individual retrieval claim remains a distinct permission. A guest invitation provides neither photo retrieval nor album enumeration, event management or publication.

## Optional account study

The local companion pins Alchemy `2.0.0-beta.87` and Effect `4.1.4`. The isolated study matches those versions with `@alchemy.run/better-auth@2.0.0-beta.87`, `@alchemy.run/sql@2.0.0-beta.87` and `better-auth@1.7.30`. The adapter declares Effect `^4.1.4` and Better Auth `^1.7.5`. The regular browser and companion lockfiles are unchanged. The Domain package at beta.87 also declares Alchemy beta.87 and Effect `^4.1.4`; Domain is source/package-metadata research here. The beta.88 adapters require Alchemy beta.88 and Effect `~4.2.0`.

The Domain example derives a request principal from a verified session and authorizes actions and view reads using that principal. A family deployment would need persistent user and session storage, a stable signing secret, event membership and a protected delivery origin. An external identity provider would also require its own registration, server-side credentials and callback binding. Individual accounts and memberships are application records. [Alchemy Domain session example](https://alchemy.run/domain/better-auth/) · [Alchemy sign-in providers](https://alchemy.run/better-auth/sign-in-providers/)

To run the disposable experiment, install its lockfile with `npm ci --prefix companion/auth-study --legacy-peer-deps --ignore-scripts`. Run `npm run test:party-auth`. To mount it in the companion, set `FRAME_BIRTHDAY_AUTH_STUDY=1` before startup. Its route prefix is `/api/frame/account-study`. The default companion serves a 404 there.

The real Better Auth service supports local password registration, sign-in, session lookup and sign-out under `/auth`. It uses the Alchemy Memory database layer and a process-random signing secret. Restart discards accounts, memberships and sessions. The existing Birthday operator can assign a study membership with `POST /members` and `{event,userId,role}`. `POST /check` checks the signed-in user's membership for `{event,action}`. This check returns an authorization decision. The live booth and its storage continue to enforce the established scoped grants.

| Study role | Authorized actions within its event |
| --- | --- |
| Host | Manage event, contribute, moderate, display, route AV |
| Guest | Contribute |
| Moderator | Moderate |
| Display | Display |
| AV operator | Route AV |

## Reproduction

Run `npm run setup`, `npm ci --ignore-scripts`, `npm run typecheck`, `npm test` and `npm run build`. Run `npm run test:party` with Chrome installed. The Playwright driver uses only a free loopback port in the 42350–42549 range and its own temporary data root. Set `FRAME_BIRTHDAY_AUTH_STUDY=1` for the optional mounted-auth smoke check after installing the study lockfile.

The [browser receipt and screenshots](evidence/birthday-party/) cover the built product at 320, 390 and 1200 pixels, generated camera input, independent host/guest/display contexts, byte-exact downloads after restart, wall approval and withdrawal, a separate recurring album, and the released static HTML with its network-disabled CSP. On macOS, Core Image decoded the QR pixels rendered in the host page and recovered the exact invitation URL. The print check compares the bytes handed to the browser's print boundary. The server test advances an injected clock to exercise expiration without waiting four hours.
