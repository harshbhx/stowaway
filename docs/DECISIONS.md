# Decisions

Short records of choices that shape the project. Newest last.

| # | Date | Decision | Why | Alternatives rejected |
| --- | --- | --- | --- | --- |
| D1 | 2 Dec | Build an invasive-species arrival forecaster | Real data, a checkable forecast, a topic anyone understands, no similar entry | Career skill tree (duplicate exists), etymology graph (not useful enough) |
| D2 | 3 Dec | Learn routes from the sighting history itself | Beats both baselines without trade data; removes a 2.3 GB dependency | CEPII BACI trade flows |
| D3 | 3 Dec | Single-file Relate bundle plus sealed capsules, committed | Judges and agents open the exact file; a capsule can't leak the future | Directory store; in-memory only |
| D4 | 3 Dec | Rebuild the graph in the browser from an export | Relate's WebAssembly build can't open a .rl bundle | A server; a smaller demo graph |
| D5 | 3 Dec | Pre-register the test and tune only on 1980 | So the result can't be bent afterwards | Report the prototype numbers |
| D6 | 3 Dec | Keep flagged "possibly native" species visible, greyed | Hiding them would hide the method's weakness | Silent removal |
| D7 | 3 Dec | Learn routes with Cypher inside Relate; keep numpy as a twin | The whole model then runs in Relate; the twin gives AUC and a cross-check | numpy as the source of truth |
| D8 | 3 Dec | Use GBIF occurrence counts for Today's lists only | Outside evidence of presence without touching the registered test | Apply to the back-test (would need year-bounded counts for every candidate) |
| D9 | 3 Dec | Adopt Astryx for interface components, themed with STOWAWAY tokens | Accessible components and one token layer instead of hand-rolled controls | Keep hand-written CSS components; shadcn/ui |
| D10 | 3 Dec | New features go issue → branch → pull request; small fixes go straight to main | Reviewable history that reads like a product team's | Everything on main |
| D11 | 3 Dec | Keep GBIF evidence and common names out of sealed capsules | A present-day record or a famous name could hint at what happened after the capsule's year | One store shape for everything |
| D12 | 3 Dec | Set species aside instead of removing them | A reader should see what was taken off the list and why | Silent filtering |
| D13 | 3 Dec | Ship the Species view even though it is weaker, with the number on the page | Officers ask the question; hiding a weak result is worse than labelling it | Drop the page; ship it without the caveat |
| D14 | 3 Dec | Serve fonts from the site | "Nothing leaves this tab" should be literally true | Google Fonts |
| D15 | 3 Dec | Keep six custom components | Astryx has no map, stamp, tally or query strip; everything else is Astryx | Force-fit Astryx parts; keep the hand-written kit |
| D16 | 3 Dec | Redesign the interface as a place, a container terminal, and keep Astryx for the controls | Version 2 read as a dark dashboard that could belong to any product; the subject has its own strong vocabulary (containers, boards, stamps, a scanner) | A lighter reskin of v2; dropping Astryx |
| D17 | 3 Dec | Rewrite four motion patterns from React Bits and beUI by hand; install neither | Both ship large Tailwind sources with many options. Four patterns mean something here and come to about 200 lines | `shadcn add` wholesale; no motion at all |
| D18 | 3 Dec | Four typefaces with one voice each; Newsreader italic only for scientific names | The product joins two worlds, logistics and natural history, and the type should say so | One family for everything; keep Space Grotesk |
| D19 | 3 Dec | Container paints are categories, never status | Stamp red, tide green and amber each keep a single meaning | Reusing status colours for chart series, as v2 did |
| D20 | 3 Dec | Define the mark's animation once, as keyframe tracks in the brand script | SVG, GIF, MP4 and the site all come from the same tracks, so they can't drift | A hand-made GIF plus separate CSS; Lottie |
| D21 | 3 Dec | Light mode's page is harbour mist, not cream | Cream paper with a red accent is the commonest generated look; mist belongs to the morning-shift scene | Keep the paper background |
| D22 | 3 Dec | Charts count in containers | A row of boxes is literal for this subject and reads as "so many per hundred" | Smooth bars |
| D23 | 3 Dec | Publish from the build session: git pushes, and the GitHub API for issues, pull requests and merges, all as the owner | The laptop wasn't needed, and every issue and merge is the owner's | Wait for the laptop agent |
| D24 | 3 Dec | Draw the graph as the query's own pattern (three columns: species, places, target), not as a force layout | A layered picture can be read in one look and maps one to one onto the Cypher; a force layout of the same rows is a hairball | Force-directed layout; no graph picture |
| D25 | 3 Dec | Overpass and Atkinson Hyperlegible replace Big Shoulders, IBM Plex Sans and Newsreader | Each face has a reason in the subject (road signs for routes; legibility for field use); two voices instead of three | Keep v3's type; a single family |
| D26 | 3 Dec | Show stepping-stone places as a description, not a forecast | The early-warning effect did not replicate across our two test years | Rank them as warnings, as the literature suggests |
| D27 | 3 Dec | Keep the registered route model; hide thin routes only in the table | Requiring own-group evidence changes hits per 100 by under 0.3 | Change the model after the registered test |
| D28 | 3 Dec | Draft the Relate fix as an issue for Harsh to file, with the AI disclosure Relate asks for | Relate takes fixes as issues, requires disclosure and a human reviewer | File it ourselves; open a pull request |
