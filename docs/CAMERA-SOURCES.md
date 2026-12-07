# Camera inputs

The Birthday and five Lakeside booths each ship an eight-second silent H.264 replay. They pan across photographs rendered from licensed HDR panoramas. Roads, water, gardens and buildings remain still within each photograph. The camera movement is authored. Playback needs only FRAME's own origin. A real camera becomes available after the guest grants permission.

| Input | Preview | Shutter | Result |
| --- | --- | --- | --- |
| Local scenic replay | One decoded MP4 in an active booth or selected preview | Yes | Full 640 × 400 decoded frame, encoded as PNG |
| Physical webcam | Consented local MediaStream | Yes | Device-resolution frame, encoded as PNG |
| Generated input | Original campaign drawing | Yes | The current generated PNG |
| External live panorama | Official provider's player, opened deliberately | No | Viewing only |

The Foldkit Mount owns the replay decoder, intersection observer and event listeners. Leaving the view releases the media source. Hidden and offscreen videos pause. Reduced-motion mode presents a paused decoded frame. Unselected stations can display posters without starting additional videos. The typed CaptureInput service exposes frame capture only for the first three source types. On decode or permission failure the shutter reports a failure and keeps the user's current selection. Retrying or switching input is explicit.

## Fixture credits and reproduction

All six source assets are distributed under CC0. The producer used Poly Haven's downloadable 2K Radiance files, then tone-mapped the radiance data, projected a perspective view and encoded the motion locally. The JPEGs are rendered first frames. The source manifest records authors, publisher URLs and hashes. [Asset licence](https://polyhaven.com/license) · [Source manifest](../provenance/scenic-sources.json)

| Booth | Source | Creators |
| --- | --- | --- |
| Birthday | [Sunny Rose Garden](https://polyhaven.com/a/sunny_rose_garden) | Dimitrios Savva, Jarod Guest |
| A · Main Gate | [Rural Asphalt Road](https://polyhaven.com/a/rural_asphalt_road) | Alexander Scholten |
| B · Sound Meadow | [Alps Field](https://polyhaven.com/a/alps_field) | Andreas Mischok |
| C · Craft Alley | [Pine Picnic](https://polyhaven.com/a/pine_picnic) | Jenelle van Heerden, Greg Zaal |
| D · Lakefront | [Lakeside Sunrise](https://polyhaven.com/a/lakeside_sunrise) | Greg Zaal, Jarod Guest |
| E · Artist Lounge | [Joburg Central Sunset](https://polyhaven.com/a/sunset_jhbcentral) | Dimitrios Savva, Greg Zaal |

The public repository includes the ready-to-play files. To reproduce them, use an isolated Python environment with Pillow 13.0.0, NumPy 2.5.5 and imageio-ffmpeg 0.8.2. Run `python scripts/prepare-scenery.py`. An optional directory argument caches the six original HDR assets. Downloads occur only when deliberately rebuilding these fixtures.

## Public scenic-feed research

These intentionally public provider pages were reviewed on 7 December 2026. A reachable listing verifies the provider's offer, while live feed uptime, advertising, regional restrictions and player support depend on the provider and device. FRAME uses only an optional link to the provider's Rome player. Provider-player failures leave the booth's local source available. A user's original never depends on a stream URL, screenshot of a remote player or cross-origin canvas access.

| Location | Provider and reuse decision |
| --- | --- |
| Paris | Météo-Paris lists views over the city, including SkylineWebcams players and periodically refreshed images. The SkylineWebcams terms permit the supplied unmodified embed under specified viewing conditions and reserve recording, capture and republication for authorized uses. [Météo-Paris](https://www.meteo-paris.com/en/ile-de-france/webcams) · [SkylineWebcams terms](https://www.skylinewebcams.com/en/terms-of-use.html) |
| Rome | SkylineWebcams offers a city skyline player. An owner can open the provider page via event setup. The station capture contract excludes the provider player. [Rome skyline](https://www.skylinewebcams.com/en/webcam/italia/lazio/roma/roma-skyline.html) · [Provider terms](https://www.skylinewebcams.com/en/terms-of-use.html) |
| New York | EarthCam publishes a distant Manhattan skyline from Jersey City. Its FAQ directs app embedding and rebroadcast inquiries to licensing. Its social-sharing allowance is specific to outputs from the EarthCam player. [Official player](https://www.earthcam.com/usa/newyork/skyline/) · [EarthCam FAQ](https://www.earthcam.com/faq.php) |
| Switzerland | Zermatt Tourism lists mountain webcams. The listing does not establish a capture or redistribution licence from each operator. These feeds remain outside the booth. [Zermatt Tourism webcams](https://zermatt.swiss/en/p/webcams-01tVj0000064opLIAQ) |
| Tokyo | Fuji TV publishes a rooftop view from Odaiba on its visitor site. Its website terms reserve reproduction and public transmission beyond personal home use for written permission. [Official visitor page](https://www.fujitv.com/visit_fujitv/) · [Fuji TV terms](https://www.fujitv.com/terms_of_use/) |

The offline Lab does not embed third-party players. Media capability testing targets the locally supplied H.264 clips on Chromium. Browser builds without an H.264 decoder report the replay as unavailable.

## Browser verification

Run `node scripts/check-scenic-inputs.mjs` against the local running booth. Set `FRAME_ACCEPTANCE_URL` to the loopback URL of a static or nested build when testing an integration. The script uses a fresh Chromium context, registers the artist booth in that test album, seeks each clip and compares its paused decoded PNG with the draft from the shutter. It also checks decoder cleanup, media failure, reduced-motion behavior and off-origin requests. No physical camera is opened.
