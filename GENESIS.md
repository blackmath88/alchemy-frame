# The photograph that needed a stage

Take one photograph at a birthday party and ask a simple question. Who is allowed to see it next? At a party the person beside the camera can answer by looking at the guests. At a festival with five booths and a stage screen, the person at the shutter may never meet the stage operator. Saving a photograph and approving it for an audience then need different places in the design.

FRAME is where I tried to follow that photograph all the way through. FRAME belongs to a larger Alchemy investigation whose parent essay is private. The short version: the larger question is *when the activity changes, how much of the surrounding system can change with it, and who has to do the connecting?* The photo booth was the first scene I used to ask it.

## Why a photo booth

I work in change management at a university. Much of that work is the distance between what a system technically allows and what a person has to do to get something done. The person becomes the integration layer. A photo booth is a small enough system to see that layer clearly. Someone has to know where the originals live, who may publish, and what to do when a booth is replaced.

The picture I use for the technical side is Pac-Man. An application gradually swallows the wiring around it. The infrastructure still exists. What changes is where the knowledge of assembling it lives. The [README](README.md) describes the resulting workflow as Capture, Save, Process, Deliver, and the [architecture notes](docs/ARCHITECTURE.md) compare two ways of expressing it: ordinary Effect composition and native Alchemy.

## What the history shows

The git history is shorter than the thinking behind it. The repository begins on 7 December 2026 with an initial commit at 15:48, and 40 minutes later comes "Extract FRAME research playground from verified V1 baseline". The earlier V1 work was not copied in, so this history starts at the extraction, not at the idea.

The rest of that day is the V2 build. The commits move from a three-mode photo booth to "three FRAME worlds": a Birthday with a family album, a Lakeside Festival with five booths, a monitor wall and a stage, and a fictional Cola Coca campaign. Another commit on that day records the move from one photograph's workflow to a comparison of six scaling decisions. Pull request #2, "FRAME V2 · One application, three worlds", merged on 10 December after a final round of verification. The [handoff](docs/HANDOFF.md) lists what was implemented, what is partial (reaching a phone from outside the machine, shared family accounts) and what is bounded research (audio-video control, physical printers).

## What I took from it

The comparison in the PR is the result I care about. For the five changes tested, the manual and native compositions produced the same workflow outcome. Alchemy added something specific: reconciliation when resources persist outside the application. A browser-only decoration changed the image and left the resource plan empty. So the answer to "how much can change?" came back as *some*, and it came with a boundary I could point to.

Everything runs on one machine's loopback. The handoff names that boundary and leaves real phone reachability and distributed infrastructure as future work. The [publication review](docs/PUBLICATION.md) also leaves the licence decision open.

## Where the question goes next

[APERTURE](https://github.com/blackmath88/alchemy-aperture) asks the same thing about a telescope session instead of a photograph. Behind both is the question I have not settled: when an activity ends, what can be released, what must survive, and who decides?

---

*Last revised 2026-12-15. History gives context; it does not approve plans or authorise actions. Links point only to sources this repository's audience can open.*
