# Red team log

We attack our own entry the way three hostile readers would, write down every finding, and close each one with a fix, a test or an honest limit. A finding is closed only when its check passes.

- **A, the engine judge:** builds Relate; asks whether the graph does real work and whether the claims run.
- **B, the sceptical scientist:** asks whether the result is real or an artefact.
- **C, the officer:** asks whether they could use it on Monday.
- **D, the designer (from round 3):** has seen a hundred hackathon dashboards; asks whether this one could belong to any other product.

Status: `fixed` (with the check that proves it), `accepted` (a stated limit), `open`, or `needs Harsh`.

## Round 1 (3 December 2026, against v1)

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| A1 | High | Route strengths are computed in numpy; Relate only stores them | [Issue 1](issues/001-learn-routes-in-relate.md): learning is Cypher in `queries/learn/`. Check: `pytest pipeline/tests/test_learn_parity.py` | fixed |
| A2 | Med | The size-rule query takes 4.5 s in the browser | Sort before the existence check: about 45% faster on the file, same rows. Check: parity test | fixed |
| A3 | Med | DESIGN.md claims axe runs in CI; it doesn't, and no test opens the real site | [Issue 8](issues/008-e2e-accessibility-tests.md): Playwright opens every page in both modes and runs axe-core; 22 contrast pairs run as unit tests. Check: `pnpm --filter @stowaway/web e2e` | fixed |
| A4 | Low | Social image URL is relative, so link previews break | Absolute URLs for the image, page and canonical link | fixed |
| A5 | High | The blinded agent run has not happened | Needs a fresh agent session that has never seen the answers | needs Harsh |
| A6 | Low | The spread vector is hand-made and only used in the Today view | Documented in the Queries page | accepted |
| B1 | High | Three settings came from a prototype that had seen the test years | [Issue 2](issues/002-robustness-report.md): 75 of 75 other settings pass; worst margin 1.79× size, 1.45× neighbour. Check: `stowaway robustness` | fixed |
| B2 | High | The headline ratios have no uncertainty | Issue 2: 95% intervals from 10,000 resamples, plus place-by-place sign tests | fixed |
| B3 | Med | No placebo: would random routes do as well? | Issue 2: shuffled routes score 3.96 and 2.67 against 8.17 and 5.53 | fixed |
| B4 | Med | No ablation: what do recency and group-specific routes add? | Issue 2: five ablations; each part adds a little | fixed |
| B5 | Med | Within one species group the gain is smaller | Stated in Results and Limits | accepted |
| B6 | Med | First records measure detection as well as arrival | Stated in Limits | accepted |
| B7 | Low | No forward forecast is on record | [Issue 6](issues/006-sealed-forecasts.md): `results/forecasts-2023.json`, hash in the README. Check: `pytest pipeline/tests/test_forecasts.py` | fixed |
| C1 | High | Today's lists include species that are native or already present | [Issue 3](issues/003-gbif-evidence.md): Today's lists are checked against GBIF occurrence records by country; present species are set aside with the count shown. Check: `pytest pipeline/tests/test_gbif_evidence.py` | fixed |
| C2 | Med | Can't ask where one species is heading | [Issue 4](issues/004-species-page.md): Species page with search, ranked places and Reveal | fixed |
| C3 | Med | A list can't leave the page | [Issue 5](issues/005-export-share-links.md): CSV download with credits, and a link that reopens the list (revealed if it was) | fixed |
| C4 | Low | Species names lead nowhere | Issue 5: every species links to its GBIF page and its own Species page; common names from GBIF | fixed |
| C5 | Med | Hand-written controls: uneven focus, native select, no tooltips | [Issue 7](issues/007-astryx-design-system.md): Astryx components throughout: searchable selector, segmented controls, tooltips, focus rings from one token | fixed |
| C6 | Low | Only three coarse species groups | Issue 5: a second filter narrows to one of the dataset's 20 groups | fixed |
| C7 | High | Not live and not public | Laptop agent: push and deploy | needs Harsh |
| C8 | Low | "Not by window end" on a missed pick is unclear | Now reads "not recorded by 2010" | fixed |
| C9 | Low | The header takes a third of a phone screen | Issue 7: Astryx app shell; links collapse into a drawer on phones | fixed |

| B8 | Med | Found by issue 2: 17 of the 30 scored places are European; the graph loses in the two African places | Stated on the Scorecard, the Robustness page and Limits | accepted |

Ideas tested and rejected in this round are in [RESEARCH.md](RESEARCH.md) (E4, E5).

## Round 2 (3 December 2026, against v2)

The same three readers, attacking what round 1 built.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| A7 | Med | Does the watch list now depend on present-day data? If GBIF leaks into scoring, the back-test is void | GBIF data is only in the unsealed store and only read by `seen_in.cypher`. Tests check that no capsule holds it and that no scoring query or module names it | fixed |
| A8 | Med | Common names in a sealed capsule would hint at which species became notorious | Capsules carry no common names; a test checks it | fixed |
| A9 | Low | `watchlist.cypher` changed after the test was registered (it now returns names and takes `$fine`) | With `$fine` null the ranking is identical: the back-test was re-run and every number matches; the parity test covers it | fixed |
| A11 | Med | Images in the docs were broken on the deployed site: the static export pointed them at an image optimizer that doesn't exist there | Image optimisation is off for the export, so images are plain files. Found by opening the merged build, not by a test | fixed |
| A10 | Low | The interface is about 300 kB of JavaScript gzipped in the first load, most of it the component library | Every page but the landing page loads on demand, and the code highlighter and table stay out of the first bundle. First load is still under 10 s to a live result | accepted |
| B9 | High | The new Species view looks like a second validated result. Is it? | No. Measured: 52% against 46% in 1990, 46% against 46% in 2000. Said on the page, in Robustness and in Limits | fixed |
| B10 | Med | GBIF's 10-record threshold is arbitrary | Stated with its reason; the count is shown on every card so a reader can apply their own | accepted |
| B11 | Med | GBIF counts are by country, so Hawaii's records count against the mainland United States | Stated on the page and in Data. Places that share a code with others get no check and say so | accepted |
| B12 | Low | Not every species was checked against GBIF | Each species carries a `gbifChecked` flag; an unchecked one shows no GBIF badge, and the CSV says "not checked" | fixed |
| C10 | Med | The sealed forecasts can't be graded for a decade | True, and said in FORECASTS.md. The point is that they can't be changed | accepted |
| C11 | Low | The Species page's default example finds 1 of 14 arrivals | Kept: it is the honest picture, and the page lists every miss with its rank or "no route" | accepted |
| C12 | High | Still not public or live; no blinded agent run; no film | Hand-off prompt for the laptop agent covers push, issues, pull requests and deploy. The agent run needs a session that has never seen the answers | needs Harsh |

## Round 3 (3 December 2026, against v2's design)

Harsh's verdict on version 2 was one word: sloppy. A fourth reader went through it screen by screen.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| D1 | High | The interface could belong to any product: one card style everywhere, a mono all-caps label over every heading, one word of the headline in the accent colour, strings joined with a middle dot, an arrow on every button | Version 3, "the port of entry": a container terminal with its own parts (scene, containers, arrivals board, stamps). All five habits removed | fixed |
| D2 | High | The logo was still. The only animation was a three-second GIF of a peek, with no idea behind it | One six-second loop that tells the product (look, duck, scan, peek), defined once and exported as animated SVG, GIF, MP4 and the site's mark | fixed |
| D3 | Med | The watch page squeezed three columns into the width: headings wrapped, cards were tall and half empty, the map was a thumbnail | An arrivals board that responds to its own width, a dossier beside it, the controls in one strip under the title | fixed |
| D4 | Med | The headline numbers were a row of four statistics, the most common hero there is | The numbers are stencilled on containers standing on the quay; the stowaway sits on the tallest stack | fixed |
| D5 | Med | Colours meant several things: green was "pass" and "our bars", amber was "caution" and "the neighbour rule" | One job per colour; chart series and species groups use container paints; unit tests for markings on every paint | fixed |
| D6 | Med | Motion said nothing: either every card faded in, or nothing moved | One moment per page, each tied to an event: containers land, stamps slam, tiles flip, the seal resolves | fixed |
| D7 | Low | Nothing on screen showed Relate working unless you opened a query strip | The pill in the top bar names every query as it finishes, with rows and milliseconds | fixed |
| D8 | Low | Light mode was cream paper with a red accent, the commonest generated look there is | Light mode is harbour mist with white boards; the scene turns to morning | fixed |
| D9 | Low | The redesign adds weight: first-load JavaScript is 325 kB gzipped (was about 300), fonts about 265 kB (was about 130) | Motion loads only the features the pill needs; fonts swap in. Said here and in Research, E16 | accepted |
| D10 | Low | axe on the new shell found two things: the footer was a second `contentinfo` inside `main`, and footer text on light-mode water was 4.2:1 | The footer is a plain block and its light background is lighter. All 26 browser tests pass | fixed |
| A12 | Med | CI depended on Zenodo answering every time. Two of the first six runs on GitHub failed on HTTP 500 | Downloads retry with a growing wait; CI caches the source files | fixed |
| C13 | High | Published to GitHub on 3 December (private, eight issues, eight pull requests), but still not deployed or public; no blinded agent run; no film | Deploy needs Harsh's Cloudflare account; the agent run needs a session that has never seen the answers | needs Harsh |

## Round 4 (3 December 2026, against v3)

Harsh: still average. The designer read every page again, top to bottom, header to footer, app and docs.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| D11 | High | The landing page told the method in three paragraphs of text; the most graph-shaped idea on the site had no picture | A five-step story on one pinned map, from 267 places to ARRIVED 2004, every number live from Relate | fixed |
| D12 | Med | The docs site was a stock Fumadocs theme in our fonts: it didn't look like the same product | Same port: lamp-marked sidebar, signage titles over a quay line, container cards, manifest tables, a yard of numbers, the animated lockup | fixed |
| D13 | Med | The footer was four columns of small print; nothing led anywhere useful | A sitemap of every page and every proof document, the credits, and a hull-painted wordmark | fixed |
| D14 | Med | The Relate section was an icon grid, the same eight features any page could list | A ledger: feature, what STOWAWAY does with it, and the file that does it | fixed |
| D15 | Low | A still mark (footer, reduced motion) showed the scanner and the x-ray mid-sweep | The keyframes now carry a resting frame | fixed |
| D16 | Low | The top bar's open page was a grey pill | A lamp-coloured bar under it; the bar is sticky and blurred over the scene | fixed |
| D17 | Low | axe on the first build: faded story passages and the faint footer word failed contrast | Inactive passages keep readable colour and lose only the lamp edge; the footer word is decoration drawn by CSS | fixed |

## Round 5 (3 December 2026, against design pass 4)

Harsh: show the Relate graph itself, and the fonts say an AI chose them.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| D18 | High | A Relate entry never showed the graph. Nodes and relationships were only ever described | A live graph view of the exact pattern the watch list matches, on three pages, with a schema diagram counted by Relate | fixed |
| D19 | High | The type looked chosen from a trend list: Big Shoulders, IBM Plex Sans and Newsreader italic, none of them with a reason tied to the subject | Overpass (road-sign lettering, for a product about routes) and Atkinson Hyperlegible (made for legibility, for people reading lists in the field). Two families, each with a reason written down | fixed |
| D20 | Low | Atkinson's slashed zero shows in every year and score | Kept on purpose: it separates 0 from O. Big numbers use Overpass | accepted |
| D21 | Low | axe on the first build: species nodes' accessible names didn't start with their visible text | Names now begin with the name and rank as shown | fixed |

## Round 6 (3 December 2026: research, Relate itself, and the routes table)

Harsh: find more ideas, use Relate more, find a bug in Relate, check the research.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| A13 | High | Relate hangs forever when a process forks after a store has loaded (our forecast build hit it) | Root cause found in Relate's load pool; workaround (`RELATE_LOAD_THREADS=1` or spawn) confirmed; a fix with a regression test that fails without it, filed as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227) with the fix on [our fork](https://github.com/harshbhx/relate/tree/fix/load-pool-after-fork) | filed, waiting on Relate |
| B13 | Med | The research says hubs are worth watching. Is that true in this data? | Stepping-stone places added (queries/hubs.cypher, Routes page). Checked: species new in a hub spread further for 2000 (1.30x) but less for 1990 (0.72x), so they are shown as a description, not a forecast. results/HUBS.md | fixed |
| B14 | Med | About two thirds of kept routes are learned from fewer than 3 species of their group; the Routes table led with them | They borrow strength from the all-species route by design. Requiring own evidence changes hits per 100 by under 0.3, so the model stands; the table now hides them behind a switch. results/EVIDENCE.md | fixed |
| B15 | Med | A species never recorded as alien anywhere can't be forecast, and the literature says such species are a large share of new records | Stated in Limits and Research, with the source | accepted |
| C14 | Med | Nothing placed STOWAWAY in the research it builds on | A Research page: hubs, bridgeheads, emerging species, where to look inside a country, shipping networks, relational event models; what each means here | fixed |
| C15 | Low | The repository had no contribution guide, security policy, issue templates, citation file or deploy automation | CONTRIBUTING, SECURITY, CITATION.cff, issue and pull request templates, and a deploy workflow that runs once Cloudflare secrets are set | fixed |

## Round 7 (3 December 2026: the agent, and how ready the site is for agents)

Harsh: make the agent take actions, make the site agent-ready (llms.txt, MCP servers), and go for the most points under the rules.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| A14 | High | The hackathon's theme is agents, and STOWAWAY was a website with an MCP experiment on the side | An agent with 13 tools on the graph, on the site (/ask) and as an MCP server; it shows every query and can act. D29 to D33 | fixed |
| A15 | High | A judge without an Anthropic key couldn't use a model-driven agent; the rules ask for the provider, model and key field to be stated | A built-in planner answers with no key; Claude mode names provider, model and the key box in the page, the README and the docs | fixed |
| A16 | High | An agent could be talked into writing to the graph or stating numbers it didn't get | `run_cypher` is read-only (checked twice: the tool and the worker); the what-if deletes its own sighting in the same statement, and a test checks none is left; the system prompt says to use tool numbers only; the planner writes only template text filled from rows | fixed |
| A17 | Med | Answers from a model are text a page might render as HTML | Answers render through a small markdown-to-React renderer; links only to the site or http(s); nothing is injected as HTML | fixed |
| B16 | Med | The landing page's first answer took about 20 seconds on a first visit | The sealed forecast answers in under a second, then the live answer replaces it and the page says whether they match (they do). D34 | fixed |
| B17 | Med | Loading GBIF evidence took about 10 seconds before any Today list | Evidence loads one country at a time, without ever creating a row twice. D36 | fixed |
| C16 | Med | "One command to verify" was promised in the PRD but didn't exist | `stowaway verify`: 16 checks, the registered test re-run in Relate from committed files, about a minute (30 seconds at first). D35 | fixed |
| C17 | Low | Agents reading the site had only the docs' llms.txt | llms.txt now lists the views and their URL parameters, the MCP setup and the data files; AGENTS.md briefs coding agents | fixed |
| A18 | Med | Claude mode can't be tested end to end without a real key | Its tool loop is tested in a real browser against a stubbed Anthropic API (tool calls, results, actions, errors); a live run belongs in the demo video, as the rules ask | accepted |

## Round 8 (3 December 2026: live, checked from a Windows laptop)

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| C18 | High | Not live (C7, C12, C13) | Deployed to [stowaway.byharsh.cv](https://stowaway.byharsh.cv) with `wrangler deploy`. The full browser suite with axe ran against the live site: 34 of 34 pass | fixed |
| A19 | High | On Windows, git's CRLF checkout changed `docs/PREREG.md` and `results/forecasts-2023.json`: `stowaway verify` failed 2 of 16 checks, and a Windows build put a wrong seal hash in `graph/quick.json` | `.gitattributes`: text files check out with LF everywhere, `data/` stays byte for byte (#27). Check: on Windows, `stowaway verify` holds 16 of 16 and a build changes no file | fixed |
| C19 | Med | A first visit from a country with many records is slow: for the United States the live answer replaces the sealed list after about 40 s in headless Chrome and about 90 s in Chrome on an i5 laptop, because the landing page's queries wait in one worker queue | The sealed list is on screen at once, and the live answer matches it when it arrives | open |
| C20 | Low | Pushes to `main` don't deploy: the deploy workflow has no Cloudflare secrets yet | Secrets added on 4 December, but the token secret is rejected ("Invalid format for Authorization header"); it must be pasted again as the bare token. Until then every merge is deployed from the build session with `wrangler deploy` | needs Harsh |
| A5 | High | Still no blinded agent run, no film | The run needs the Relate CLI on the machine and fresh sessions that have never seen the answers | needs Harsh |

## Round 9 (4 to 5 December 2026: an end-to-end product audit)

Every screen swept in dark mode, light mode and at phone width, from one browser session each. Then the main flows were run as a visitor would: reveal a past list, follow a species, pick a route on the map, ask the built-in agent, save species and print the shortlist, and leave a page while the graph builds.

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| P1 | Critical | Leaving during the first visit (tab closed or page reloaded mid-build, or just after while the browser was still saving) left constraints in browser storage without the Meta node that marks a finished graph. The next visit tried to build on top: "The graph could not start: ConstraintAlreadyExists", on every visit after that, until the visitor cleared site data | The worker resets the store whenever it doesn't hold a finished graph of this export (D45). A browser test leaves at both moments; it fails without the fix | fixed |
| P2 | High | On a phone, the start page's list rows kept "Ask why" beside the name, squeezing the text to a few words a line and running long scientific names under the bar | Below 640 px a row's action moves under its text; names wrap | fixed |
| P3 | High | The printed shortlist was a black box: the dark theme's surfaces printed, with black text on them | In print the frame's backgrounds and shadows go and the page uses the light colour scheme | fixed |
| P4 | Med | Repeat visits said "First visit only: Relate is building 79,621 records", and the loader promised the graph "opens at once"; in fact it opens from storage in 3 to 5 seconds | The sidebar, the loader and the overview's banner say "Opening the graph" on a repeat visit; build steps show only while building; "a few seconds" here and in the docs | fixed |
| P5 | Med | The sidebar's node count differed between visits (24,932 to 26,588), because routes and evidence load as pages need them | The sidebar gives the records count (79,621); the engine room says its counts are from when the graph opened | fixed |
| P6 | Med | On a phone, the scorecard's tables broke headers mid-word ("Capsul e") and the graph drawings shrank too small to read | The tables keep a minimum width and scroll sideways; the drawings keep a readable size and scroll in their own box | fixed |
| P7 | Med | Searching "lantana" offered hybrids first ("Lantana camara L x Lantana montevidensis…"); the species people mean was seventh | Results are weighed by how far each species has spread, and labelled everyday name first | fixed |
| P8 | Med | Ask's lookup rows cut the tool names to a few letters ("run_cyph…", "watch_li…") | Each row shows the tool and a plain title; the arguments move into the row's detail | fixed |
| P9 | Low | The revealed summary said each rule three times ("Route graph", "Route graph: 4 of 20", "4 of 20") | The bar's own label is hidden from view and kept for screen readers | fixed |
| P10 | Low | Sealed dates were shown as "2026-12-03" | Written out: "3 December 2026" | fixed |
| P11 | Low | The map's panel said "From Canary Islands"; the cards under the map stretched to the taller one | `the()` names; the cards align to the top | fixed |
| P12 | Low | The graph drawing named species by scientific name only, unlike every list | Everyday name first, scientific in italics when there is none | fixed |

## Round 10 (6 to 7 December 2026: what is left before submitting)

| ID | Sev. | Finding | Fix | Status |
| --- | --- | --- | --- | --- |
| C21 | Low | The deploy still fails (C20) | The job now trims anything pasted around the token, checks both secrets' shape and names the usual mix-ups (the Global API Key, an ID). That check found the cause: the token secret holds a 32-character ID (a token's ID or the account ID), not the token, which is why Cloudflare answered "Invalid format for Authorization header" (6111). It must be replaced with the token itself, the long value Cloudflare shows once when the token is made (Workers Scripts: Edit). Manual deploys from the build session work | needs Harsh |
| A21 | Med | The agent's lookups are shown on screen but not stored: nothing in the graph says which calls an answer came from, and a rival entry keeps that trail (Relate's tool-call provenance recipe) | Every call is now a `ToolCall` node with `TOUCHED` edges to the places and species it read, and every answer is `BASED_ON` its calls, under a `NODE KEY` and typed relationship-property constraints (D49). Kept in browser storage between visits, drawn under each answer and on `/trail`; `trail.test.ts` checks the planner's trail, a refused call kept as `rolled_back`, the constraint and that `run_cypher` can read it but not delete it; `ask.spec.ts` reads it back after a reload and clears it | fixed |
| A20 | High | No film (A5) | The submitted film (1:59) is made: recordings of the real site with marks drawn on them, template scenes labelled as illustrations, several voices (D48). The blinded agent run in A5 is still to do | fixed |

## What "worth winning" means here

Checked against the judging criteria on the hackathon page, and against the two strongest entries we have seen.

| Criterion | Where STOWAWAY stands |
| --- | --- |
| Uses Relate in a real way | The model is Cypher: route learning, ranking, what-if, vector, full-text and point queries, sealed capsules, WebAssembly with OPFS, MCP |
| Useful | A named user, a ranked and explained list, CSV out, present-day cross-check, a species view |
| Proven | Registered test passed; 75 other settings pass; placebo fails as it should; limits found and published |
| Runs for a judge | One click on the live site, on a desktop or a phone; one CLI command on the committed file; 64 browser tests, with axe on every page in both colour modes |
| Honest | Every caveat is where the number is; a weaker view is labelled weaker |
| Looks like itself | One design system end to end (Astryx), quiet around the list, with one picture of its own (the dotted globe), a guide for newcomers (Pip) and an animated mark that tells the product in six seconds |

