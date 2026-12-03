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
| D29 | 3 Dec | One table of agent tools, used by the built-in planner, Claude on the site and the MCP server | The hackathon's theme is agents; three answerers over one tool table can't drift apart, and every tool is a Relate query | A chat box over raw Cypher; separate tools per surface |
| D30 | 3 Dec | A built-in planner that answers without a model, beside Claude with the visitor's own key | Judges may have no key; the rules say keyed features must be shown working and their provider, model and key field named. The planner keeps every feature usable with no key | Claude only; a STOWAWAY-hosted model (needs a server and a key we hold) |
| D31 | 3 Dec | The browser calls Anthropic directly with the visitor's key, and stores it only for the tab if asked | STOWAWAY has no server, so nothing else could see the key; Anthropic supports direct browser access for exactly this | A proxy server; storing keys in localStorage |
| D32 | 3 Dec | The agent can act: a what-if inside one transaction, a shortlist, CSV, links to views | Officers need to do something with an answer; each action is reversible or local | Read-only answers |
| D33 | 3 Dec | Run the MCP server locally (stdio), not as a hosted endpoint | Building the graph takes about 430 MB in Node, over a Cloudflare Worker's 128 MB; a local server needs no account and no key | A hosted MCP endpoint on another host |
| D34 | 3 Dec | Answer the landing page from the sealed forecast file first, then replace it with Relate's live answer and check the two agree | The graph takes about 20 seconds to build on a first visit; the sealed list is the same query's answer, published with its hash | A spinner; precomputed answers only |
| D35 | 3 Dec | `stowaway verify`: re-run the registered test in Relate from the committed files | Judges can check the headline in 30 seconds without downloading or rebuilding anything | Point to `stowaway all` (downloads, about 15 minutes) |
| D36 | 3 Dec | Load GBIF evidence one country at a time | Loading all 109,031 rows took about 10 seconds; one country's is a few hundred | Load it all; index-only speed-up (7 seconds) |

| D37 | 4 Dec | Design system version 4, "Night watch", on Linear's discipline (read from getdesign.md): near-black canvas, surface ladder, hairlines, one lavender accent, Inter and Geist Mono | Version 3's container terminal competed with the list for attention, and Harsh rejected it; the list is the product, so the chrome should be quiet and the subject live in one picture | Keep the port and polish it; copy a light SaaS look (Vercel, Stripe) |
| D38 | 4 Dec | The dotted globe is the one picture, drawn on a canvas from Natural Earth land as 4,884 dots, with real routes from the visitor's live list | It shows the product's idea (routes into your country) with the graph's own rows, and costs 41 KB and no library | A 3D library (three.js, cobe); a static image |
| D39 | 4 Dec | Green means an outcome (arrived, passed), lavender the forecast and the action | One colour per meaning, as before; red is now kept for errors, so an arrival reads as a result, not an alarm | Keep red ARRIVED stamps |
