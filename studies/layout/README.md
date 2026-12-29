# FRAME · One app. Three levels of scale.

The owner approved the **structure** of FRAME-Layout.html (03). After review, Layout 04 is the groundwork for the next HTML iteration. Preserve the richer structure and refine the map, inspector and three-way comparison. See the [current vision](../../docs/FRAME-VISION.md) and [active HTML mission](../../docs/FRAME-HTML-MISSION.md). Neither file replaces the product, simulation or experiment it explains. This layout numbering is independent of FRAME 04 and 05 product studies.

## Run both studies

Use Python 3 from the repository root. Open the resulting HTML files in a browser. The templates are build inputs. No server, credentials, live camera or network are required.

```sh
python3 studies/layout/build.py /tmp/FRAME-Layout.html --approved
python3 studies/layout/build.py /tmp/FRAME-Layout-04.html
```

For the typography used in the owner preview, optionally supply `--fonts /path/to/node_modules/@fontsource-variable` with geist and geist-mono 6.0.1 installed. Otherwise system fonts apply. The builder inlines the existing FRAME 04 assets and font notices. It adapts the frozen demo's module imports, navigation and album storage for isolated frames. The thumbnail shows the starting state, while Open app keeps a temporary interactive album for each scale. Avoid committing the generated files.

## Decisions for future agents

- Keep the white Alchemy Lab drawing surface, blue technical illustrations, red selection, three illustrated worlds, left narrative, stable system map and contextual explanation. The map is the navigation. Do not replace it with a marketing page.
- The first impression is the same familiar activity in three different environments. “One app” is our story. Prove reuse separately for each operation. Multiple implementations, additional policies and missing adapters are legitimate findings.
- Each node has two readings. The top icon and noun identify the enduring capability. The second icon, local name and quantity explain what supplies it here. For instance, Camera → laptop webcam, then four guest cabins plus one artist camera, then a proposed venue fleet. Distinguish physical quantity, service instances and infrastructure resources.
- Keep the selected capability and inspection depth when switching scale. A guided step may select a new capability deliberately. Dim optional parts with a text or shape cue. Never make an unavailable resource look deployed.
- Show the app without making visitors leave the map. Show actual code beside the explanation. Link each excerpt to a source revision. Distinguish the existing Foldkit browser, FRAME 04 synthetic app, FRAME 05 Effect study, native companion and proposed hardware.
- Replace “Close an event” with a question people can answer. After the festival, a station stops taking photos. Does its ticket still work? Does the original survive? Separate the three decisions.

## Historical brief · superseded by the HTML mission

Use $refine-ui for edits to the FRAME explainer navigation, map, embedded app preview and source inspector. Preserve 03 as the layout reference and keep 04 available for comparison. Work in a separate HTML study. Do not start the full Effect UI port, deploy or merge as part of this brief.

1. Refine the three original SVG scenes as a coherent family. Show the same booth at human, event and organisational scale. Keep equipment identifiable at phone size. Draw a consistent icon set for both capability and implementation. Check that labels, counts and connector geometry hold with all nine selections.
2. Keep the first read simple. Use the selected part to explain four questions. What does the app do? What does Effect require? What can Alchemy establish? What was actually verified? The 04 tab titles are provisional. Always keep the selection and explain why a source line matters. Where no resource exists, explicitly say so and avoid implying a dedicated provider.
3. Start with Camera and Printing, then cover storage, processing, identity, pickup, review, stage and coordination. Follow a print from request to completion. The browser PrintSpooler and recorded local virtual IPP job are distinct experiments. Draw a continuous runtime path only when an execution trace supports it.
4. Show how one activity changes shape. Festival needs independent guests, artist capture, review and a shared display. Enterprise teams reuse capabilities but may omit display, add printing or introduce new policy. Regional infrastructure is conceptual. No throughput claims.
5. Replace hand-maintained source fragments with build-time extraction and checks. Keep evidence labels next to the claims. Verify keyboard navigation, phone readability, accessible names and focus restoration. Compare desktop and mobile screenshots with the owner-approved layout.
6. Acceptance walkthrough: switch Birthday → Festival while Camera remains selected. Explain why five cameras need no automatic one-to-one mapping to storage. Open the embedded festival map. Select Printing and distinguish creating a spool from submitting a job. Finally explain which access survives the festival and why. Preserve unrelated work and report remaining uncertainties.

References: [teaching direction](../../docs/EXPLAINING-SCALE.md), [shared code matrix](../../docs/studies/frame-05/research.md), [native experiment](../../docs/studies/frame-05/native.md), [original three-scale plan](https://github.com/blackmath88/what-even-is-alchemy/blob/feat/v2-paired-playgrounds/docs/PHOTO-BOOTH-THREE-SCALES-PRODUCT-PLAN.md).
