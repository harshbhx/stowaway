# Changelog

## Unreleased (v4)

- **What an invasion scientist said** (README): Prof. Cang Hui's words on the tool and on how long validation takes, quoted with his permission, and two reasons he gave why a pick can miss without being wrong (interceptions that never become first records, and the introduction debt), added to "What this does not claim".
- **Fixed: a tab could wait for ever at "Opening browser storage".** A browser can leave its storage hanging (a handle an earlier page never let go), and the open then never settles. It now has a 10-second limit, after which the tab builds its own copy of the graph in memory and says so.

- **Use it in your own tools: a feed of early signals per country, and a Darwin Core checklist**. The Worker now serves `/feeds/<place id>.xml` and `/feeds/all.xml` (Atom 1.0, `apps/web/worker/feeds.ts`): one entry per early signal, newest first, with the species, the country, the GBIF record date and link, the species' rank on the sealed list and a link to its page, each saying an early signal is not a confirmation. Built on request from the KV value the daily job already writes, cached at the edge for an hour; no new writes, secrets or cookies. **Follow this list** on the watch list and the overview copies the address, and the page head advertises the feed. **Checklist (Darwin Core)** next to the CSV downloads a watch list with `scientificName`, `vernacularName`, `locality`, `countryCode`, `occurrenceStatus = absent`, `stowawayRank`, `stowawayScore`, `listYear`, `listGroup` and `basis = forecast: not yet recorded here` (`apps/web/src/lib/dwc.ts`); kingdom to family are left out because the graph does not carry them. Sealed results, the data and the daily job are unchanged.
- **Ask's lookups, rebuilt as tool cards that open smoothly** (DESIGN.md, section 6 "Lookup cards" and section 7). Each lookup is a card in the shape of shadcn's AI Elements Tool: its plain name, a small state badge (Running with a calm dot, Done, Error, Stopped), the rows and time it took, and a chevron; it opens with a 200 ms height animation onto **Query** (the parameters, each Relate query highlighted with copy and Run it in the engine room) and **Result** (a compact table of the first rows, then the exact JSON the answerer read). Fixed along the way:
  - Opening a card jumped it open in one frame (up to 1,300 px) and closing snapped it shut; both now glide, and the header and everything above it stay where they are.
  - A running lookup was a different element from a finished one, so the card was rebuilt as its lookup finished; it is now one button all along. A lookup that runs a while opens by itself and closes quietly when the answer arrives, without first opening out.
  - "Show the lookup" under a drawing centred the opened card, which put its header above the screen when the card was tall; it now brings the header to the top and moves the focus to it.
  - Bringing a new question to the top of the view kept scrolling while the reader scrolled the other way; it now stops at once.
  - The page header's description re-wrapped when "Start over" came back after an answer, moving the whole conversation 24 px; the button now stays, disabled while an answer is written.
  - Every query's first line was cut off under its title in the code block; the query now sits under its own header, without the file's opening comments (the engine room link and the file keep them).
  - The sheen across a running card and the shimmering lines are gone: one calm dot says a lookup is running. With reduced motion, cards open and close at once.

- **The engine room draws answers as a graph, as Neo4j Browser does.** Any answer made of nodes, relationships or paths gets a Graph tab beside its table: a force layout you can drag, zoom and click, coloured by label with a legend, an inspector for every property and relationship, and keyboard and screen-reader access; with reduced motion it settles before it is drawn. It is capped at 300 nodes and 500 relationships, with a note when trimmed. The browser collects the graph from Relate's answer as `relate-db`'s `Cursor.graph()` does, and fetches what an answer left out (the ends of a relationship, an `elementId()`) with one more read; "Connect the nodes" adds the relationships between the nodes drawn. Four ready-made graph queries in `queries/graph/`: the graph's schema (`CALL db.schema.visualization()`, with `SHOW INDEXES` and `SHOW CONSTRAINTS` in `queries/indexes.cypher` and `queries/constraints.cypher`), the routes into Spain, how the Asian tiger mosquito could reach Spain, and where the agent's last answer came from. New: `apps/web/src/ui/graph/`, `pipeline/tests/test_graph_queries.py`, and parity tests that the drawing holds exactly what `Cursor.graph()` collects from `data/stowaway.rl`, and that the schema Relate reports in the tab is the store's. Found: Relate 1.5.0's `shortestPath()` cannot keep to one capsule's routes of one group (README, "What Relate doesn't do here").
- **Where the list comes from, at once and in one answer.** On a first visit the map's "Your list" (its default view) waited for the tab's graph, which takes 20 seconds to 2 minutes to open, and until then showed single routes ("13 of 701 moved") under that label. Each source place's part of the list's score (`queries/list_sources.cypher`, the map's query, `$limit` 100) is now computed ahead of time for every place, year and group and served with the place's other answers, so "holds 19 listed species" rows show at once; the page says they were computed ahead of time, and the tab checks them live once its graph is open, like the other precomputed answers. The overview's "Most of the list would come by routes from ...", its map's label and its map "Where they would come from" now use the same answer (the three places supplying the largest part of today's list, all groups) instead of the three strongest single routes: for Spain that is the United Arab Emirates, Slovenia and Switzerland, where it used to say Slovenia, Belarus and Croatia. Parity tests check Germany's and Spain's (and two sealed years') against the live engine.
- **A few GBIF records, said plainly.** On today's lists, a species GBIF holds 1 to 9 occurrence records of in the country stays on the list (10 is the threshold that sets a species aside), and its row and panel now say "GBIF holds 3 records here, fewer than the 10 that would set it aside." instead of "GBIF: none". Germany's number 1, the grapevine leafhopper *Scaphoideus titanus*, is one. These counts are not in the graph (`SEEN_IN` holds only pairs with 10 or more records), so the precompute reads them from the committed GBIF cache `SEEN_IN` was built from (`data/gbif/occurrences_by_country.csv`, the same fetch) for the species on each place's lists, leaving out species whose stored key was a synonym's; they ship with the place's precomputed answers. `data/stowaway.rl` is unchanged.
- **What the routes add, on the watch list.** A quiet switch, "Ranked by: Route graph | Neighbour rule | Size rule", shows each simple rule's own top 20 for the same place, year and group: the neighbour rule's species already recorded in the most places of the same world region, and the size rule's most widespread species (`queries/neighbour_rule.cypher`, `queries/size_rule.cypher`, the two rules of the registered test). Under the route graph, a species the neighbour rule's top 20 doesn't have is tagged "Only the routes" (an (i) says what that means); in Spain's 2000 insects that is 19 of the 20. After Reveal each view marks its own hits. Both rules' lists are computed ahead of time for every place, year and group, today's included; a narrower group asks the graph, with a still placeholder until it answers.
- **Reveal answers at once.** On the watch list, Reveal (the sealed years 1980 to 2010) no longer waits for the tab's graph, which on a first visit takes 20 to 50 seconds to open. For every place, sealed year and group, which of the list's top 20 were first recorded in the place within the next ten years (and when), and the same for the size rule's and the neighbour rule's top 20, are computed ahead of time with the same queries the tab runs (`reveal`, `size_rule`, `neighbour_rule`) and served with the place's other answers (`public/precomputed/`). The page says they were computed ahead of time; once the tab's graph is open it asks the same questions live and says "Verified live in your tab" (an answer that differed would be replaced by the live one, and the difference logged). Spain, 2000, insects, with the graph held back: Reveal answers in under a second, where before it waited for the graph and never answered. A pressed Reveal is kept in the address, so a copied link opens the list revealed. Parity tests check a sample, Spain's 2000 insects among them, against the live engine.
- **Fixed: the GBIF "already recorded" check missed species stored under a synonym's key.** The GBIF key stored for a species (`Taxon.gbif`, from FirstRecords) is sometimes a synonym's key, and GBIF holds almost no occurrence records under a synonym key. Example: *Quercus rubra* is stored as "Quercus borealis" (key 9231809): 0 records in Belgium under that key, 39,017 under the accepted key 2880539. So some species GBIF already holds plenty of records of were not set aside. As of 9 December 2026 the live lists are corrected: `stowaway gbif-accepted` resolves each of the 4,697 checked species' key to its accepted key (638 were synonyms) and re-asks GBIF for the country counts of those keys. 15,575 (species, country) pairs, 607 species, now count as already recorded at the same threshold of 10 records. The result is the committed [`results/gbif-accepted.json`](results/gbif-accepted.json); Today's lists, the agent's tools, the CSV and the export apply it on top of `SEEN_IN`. `data/stowaway.rl` and its hashes are unchanged. The sealed 2023 forecast is hashed and was not changed: it still lists these species as they were, so a later "hit" on one of them should be read with that in mind. New: `stowaway gbif-accepted`, `pipeline/stowaway/gbif_accepted.py`, `results/gbif-accepted.json`; the store, `data/BUILD.json`, the capsules and `results/forecasts-2023.json` are untouched, and `stowaway verify` still passes.
- **"How it could get here": chains of routes, up to three hops**: for a species and a place (and a year capsule), the strongest chains of `ROUTE` edges from the places it is recorded in, each hop's strength shown and the direct route marked, ranked by the product of the strengths (`queries/route_chains.cypher`: a variable-length path pattern with the capsule and group filtered inside it, bounded to run in the tab). A new agent tool, `how_it_could_get_here` (now 14 tools; the planner answers "How could X reach Y?", Claude and the MCP server have it too), a `RouteChains` component in the answer catalog, an engine-room example, and parity tests against the store. It describes how the routes connect and is never shown as a forecast: stepping-stone places did not predict spread.
- **Docs a judge can follow, and a feedback channel for every list**: a "For judges" page first in the docs sidebar, pages for the ablation and impact count, the agent A/B test, the official-list check, the early signals and the privacy of the two server routes, a link check in the docs build, and an "Is this list right for your country? Tell us" link under the watch list and the overview's top 10 that opens a pre-filled GitHub issue form (`.github/ISSUE_TEMPLATE/list-feedback.yml`).
- **"What if this route closed?" on the map of routes**: pick a route into a place and Relate ranks the place's list, sets that route to zero, ranks it again and puts it back, in one statement (`queries/close_route.cypher`); the page shows the top 10 before and after, who drops out and who moves up, and that the graph is unchanged.
- **The start page tells one story** (DESIGN.md 5.1).
  - The fold centres the question over the globe, which rises from the foot of the screen and draws the live routes into your country, with one action: your place and its list.
  - "Could it have seen the tiger mosquito coming?": Spain's insect list from the sealed 2000 capsule stays on screen while four short passages scroll past. The graph knows nothing after 2000; it puts the Asian tiger mosquito first; Spain recorded it in 2004; 2 of the top 5 arrived by 2010, and the 3 misses stay on the board.
  - **With the graph, and without it**: about 6 in 100 picks from the graph's routes were recorded within ten years (8 for 1990), against about 3 with shuffled routes, 3 for the neighbour rule and 2 for the size rule. Every number comes from the committed scorecard and stress tests.
  - Then your list, how it works over a drawing of the route behind your number 1, what other visitors are watching this week, and questions. The boot frame matches the new fold.
- **The pulse, and Claude's answers cached** (D54). A second Worker route, `/api/pulse`, keeps a few anonymous counts for the week in Cloudflare KV: lists opened (only the place id, at most once a day per place, and nothing under Global Privacy Control or Do Not Track), the places opened most, and questions Claude answered. On the site's key, `/api/claude` keeps each answer for 7 days, so a repeated question is answered at once without spending the key. The privacy wording on the site, in the docs and in SECURITY.md says exactly this.
- **For judges**: a judge-first README (the graph against no graph on the first screen, the fix landed in Relate, a 60-second tour), and [`JUDGE.md`](JUDGE.md): the tour, the verify commands with their real output, and every headline number with the file that holds it and the command that reproduces it.
- **Numbers that can't go stale**: `python -m stowaway.facts` writes `results/facts.json` from the committed results, and a test fails if README.md or JUDGE.md states any of them differently. A new CI job does what a judge would do from a fresh clone on Linux, macOS and Windows (install, `stowaway verify`, compare with JUDGE.md, build the site).
- **An agent A/B test** (`apps/web/src/eval/`, `scripts/agent-eval.mts`): 24 officer questions with gold answers computed from the graph, answered by Claude with the 13 graph tools, with the same records as flat tables, and with no tools, graded automatically. A dry run and 44 tests check the harness. First run (9 Dec, Claude Sonnet 5.5): graph tools 24/24, flat tables 15/24 at four times the cost, no tools 3/24 ([results/AGENT-EVAL.md](results/AGENT-EVAL.md)).
- Fixed: the store has 26,596 nodes (the architecture drawing said 26,588); `stowaway verify` takes about a minute (it said 30 seconds); the site needs Node 22.18 or later to build.

- **A first visit that opens smoothly** (D53).
  - The first paint, before the app's script arrives, is drawn in the page's own layout: the sidebar and page outline in the app, and on the start page the question in its exact place and type. When the app is ready it fades in over it, so nothing jumps.
  - Relate (7.3 MB) and the first records (2.7 MB) now download at the same time, and the progress counts their real bytes ("4.1 of 10.0 MB"). The bar moves from the first second, and a first visit finishes sooner.
  - The graph's opening is told in three places that never move the page: the sidebar card (stage, a gliding bar and percentage, then "Graph ready, built in 9.2 s"), a hairline along the top of the page, and a ring round Pip that fills as it builds. The overview's banner is gone.
  - The first-visit card on the watch list, species and trail pages ticks off its steps with the megabytes or species so far. On a phone Pip keeps quiet until it is done, so its bubble never covers the progress.
  - Pages hold their places while their data loads: the place picker, the start page's "Checked against" line and its button keep their size, and the globe fades in once its land has loaded.
- **The design, lit** (DESIGN.md version 5).
  - Each app page has a soft light in its header, and names its section above the title.
  - Cards catch the light on their top edge.
  - The overview leads with the answer, set large: the species most likely next, its group, where the list would come from and what is close by, with "Why?" and "Follow it". The figures are large and count up, with a bar of what the list is made of.
  - Lists rank in tabular figures, with the top three in the accent, and their bars grow in down the list.
  - The start page has a light behind the globe, a band behind the track record, sections that rise in as you scroll, and a lit closing card.
  - Every motion stops with reduced motion.

- **Claude with nothing to set up: the site's own key** (D51). The site has one server route, `/api/claude`, a Cloudflare Worker that lets Claude answer on the site's Anthropic key, so visitors need no key of their own.
  - The route adds the site's own system prompt and 13 tools (`apps/web/worker/agent-spec.json`, generated from the agent's source and checked by a test), so the key can't be used for anything else.
  - Same-origin only, two models (Claude Sonnet 5.5 by default, or Haiku 5.5), at most 60 messages and 400 KB per request, 20 requests a minute per visitor and 240 for the whole site, and no logging.
  - The key is a Worker secret; it is not in the repo, in GitHub secrets or in the browser bundle. `pnpm dev` serves the same route with `ANTHROPIC_API_KEY` from your environment.
  - Only your question and the compact results of the tools Claude calls go to Anthropic; the graph and every tool still run in your tab.
  - **Use my own Anthropic key**, in the Ask page's side panel, still sends your key straight from your browser to `api.anthropic.com`, and adds Opus 5.5.
- **Falls back to the built-in planner.** If the site's key is missing or refused, the Ask page says so and the built-in planner answers from then on.
- **The Ask page, redesigned** (D52). It follows shadcn's AI Elements (conversation, message, chain of thought, tool, suggestion, prompt input with a model selector), built from Astryx's chat parts.
  - **Who answers**, in the question box, picks the built-in planner or a Claude model; Claude is the default when the site's key is set up.
  - Each answer has a trace: "Looked it up in 4 steps, 2.9 s" (with a clock that ticks while it works), opening onto one line per lookup, each opening onto what it was asked and the Cypher it ran.
  - Answers have **Copy**, **Ask again** and **Answer looks wrong? Tell us**. You can ask by voice, and suggested next questions follow each answer.
- **Pip, a companion on every app page, and Ask Pip** (D52). Pip sits in the bottom-right corner, breathes and looks around (still under reduced motion), says what each page is for the first time it opens in a visit, and names each lookup while the agent works.
  - **Ask Pip** opens a side drawer (full screen on phones) that explains what something means, with suggested questions for the page. Select any word on a page and an **Ask Pip** button appears beside it.
  - Words STOWAWAY uses are explained at once from its word list, with no model; anything else goes to Claude, which can look things up, with every lookup shown and kept in the trail. Without Claude, Pip says so and points to the Ask page and the word list.
  - Pip's speech bubble is hidden from screen readers, because everything it says is in the page's own text. Turning Pip off leaves a plain **Explain** button.
- **Open it in GitHub Codespaces** (D50). A badge in the README opens the repository with everything installed: the pipeline with Relate 1.5.0, the Relate CLI, pnpm and the site's packages. `stowaway verify`, `relate` queries, `pnpm test` and `pnpm dev` (on a forwarded port) work at once. CI builds the same container and runs `stowaway verify` and the unit tests inside it.
- **The agent's trail: every lookup kept in the graph** (D49). Each tool call the agent makes, built-in or Claude, is now a `ToolCall` node in the Relate graph in your tab. It is linked to the places and species it touched and to the answer written from it, following Relate's tool-call provenance recipe.
  - Under each answer, **Kept in the graph** draws that answer's lookups and what they touched, read back with Cypher. Point at a lookup or a place to follow the edges.
  - A new page, **[The agent's trail](https://stowaway.byharsh.cv/trail)**, lists every answer, how often each tool ran, acted or was refused, and what was looked at most, each with its query.
  - A refused call is kept as `rolled_back` with its reason. `(session, seq)` is a `NODE KEY`, and each call's time is a typed relationship property.
  - The trail stays between visits. Claude can read it with `run_cypher` but can't change it, and only you can clear it. The MCP server keeps one too.
  - The graph's record counts leave the trail out.
- **A human opening** at the top of the README: the Asian tiger mosquito, found in Spain in 2004, is first on Spain's insect list made from the records up to 2000.

- **A demo film, 1:55, made in code from the real site** (issue 42). Every browser window in it is a recording of the built site taken frame by frame; the numbers come from one file and agree in the voice, the captions and the pictures; the Claude scene shows the provider, the model and where the key goes. `video/` makes it, one scene at a time.
- **A shared list's link previews its own list** (issue 43). The overview's **Copy link** (and the watch list's, for today's list) copies `stowaway.byharsh.cv/s/<place>`, whose preview card names that place's top three; it opens the list itself. The 267 cards are drawn from the sealed forecast, and the pages are static files written at build time.
- **The README, docs and screenshots, brought up to date** (issue 41):
  - Every screenshot in the README and docs was retaken from the current build.
  - The README has a new "Design and accessibility" section, and its pages table, test counts and records reflect the product as it is.
  - The user guide covers the phone menu, the agent's lookups, search and printing; the design page and the browser-build page are updated to match.
  - The decisions log has D42 to D45, and the red team has its ninth round: the product audit, with 12 findings, all fixed.
  - AGENTS.md and CONTRIBUTING.md say to build with Astryx and to retake the screenshots when a screen changes.
- **The graph drawing names species by their everyday name**, like every list (scientific name in italics when there is none).

- **Fixed: leaving during the first visit could break every later visit.** If the page was closed or reloaded while Relate was building the graph, or just after, while the browser was still saving it, the next visit said "The graph could not start: ConstraintAlreadyExists", and so did every visit after that. A graph that isn't finished is now cleared and rebuilt. A browser test leaves at both moments and checks that the next page opens.

- **An end-to-end product audit** (issue 40). Every screen was checked in dark, light and on a phone, along with the main flows: reveal, follow a species, pick a route, ask, and keep a shortlist and print it. Fixes:
  - **Lists on a phone:** a row's action ("Ask why") moves under the row's text, so names no longer run under the bar. Long scientific names wrap.
  - **Printing the shortlist** gives a white page; before, the dark theme printed the list as a black box.
  - **Repeat visits** say "Opening the graph" instead of "First visit only: building…". The build steps show only on a first visit, and "opens at once" became "opens in a few seconds" (also in the user guide and the architecture page).
  - **The sidebar** gives the records count (79,621), which never changes, instead of a node count that grows as routes load. The engine room labels its counts "when the graph opened".
  - **Sealed dates** read "3 December 2026", not "2026-12-03".
  - **The revealed summary** names each rule once, not three times.
  - **Species search:** the result people usually mean comes first (Wild sage for "lantana", not a hybrid), with the everyday name first.
  - **Ask's lookups** show the tool's name and a plain title in full; the arguments sit in the detail.
  - **Scorecard tables** scroll sideways on a phone instead of breaking headers mid-word. The graph drawings keep a readable size and scroll too.
  - **The map:** the route panel says "From the Canary Islands", and short cards no longer stretch.

- **The engine room and the scorecard on Astryx** (issue 39):
  - Published hashes (the store, PREREG.md) are Astryx code blocks with a copy button.
  - The console is an Astryx text area, and the graph's controls sit in an Astryx grid.
  - The scorecard's panels and columns are Astryx grids and cards.
  - The watch list's graph view sits in a card, and stat cards keep their own height beside a note.

- **The whole site on Astryx** (issue 38):
  - The site's header is Astryx's top nav, with an Astryx drawer for the links on phones.
  - The footer is Astryx text and links, and the app sidebar's status is an Astryx card with a status dot.
  - Every tile on the start page and the judges' page is an Astryx card; the four journey tiles are whole-card links.
  - The questions are Astryx's accordion. The words we use are a metadata list, and the judges' command is a code block with a copy button.
  - The Relate ledger is an Astryx table, and the engine room's numbers are cards.
  - Headline sizes live in the Astryx theme, so every headline is an Astryx heading.
  - About 230 lines of hand-made CSS are deleted.
- **The header's blur works again.** The CSS build had kept only the `-webkit-` form of `backdrop-filter`, so Chrome and Firefox showed the page through the bar unblurred.

- **The start page's lists and the site pages, on Astryx** (issue 37):
  - The start page's two lists use the same Astryx list rows as the app, in Astryx cards. The fake browser bar above the first one is gone.
  - Page and section heads on the scorecard and the engine room are Astryx headings, and their panels are Astryx cards.
  - "Passed" is an Astryx badge, and each rule's check is a status dot with its sentence.
  - The old row, stamp, pill and frame styles are deleted, and the last hand-made list component (`ui/WatchCard.tsx`) with them.

- **Ask and the shortlist, rebuilt on Astryx** (issue 36):
  - Ask is now an Astryx chat. Your question is a message, and the agent's lookups show as Astryx tool calls: each with its status, time and row count, and the Cypher behind it when opened.
  - The answer sits in a card, and you type into Astryx's chat composer. The examples are cards you click.
  - The settings, the shortlist and the MCP note sit in the side panel, and under the chat on a phone.
  - The shortlist page lists species by place as list rows, with an empty state that says what to do. It still prints as a one-page briefing.
  - About 50 lines of old Ask styles are gone.

- **The overview and the map, rebuilt on Astryx** (issue 35):
  - The overview follows Astryx's dashboard pattern: the summary beside last time's record, three stat cards, then the top 10 as list rows next to the map, a question box with suggestion tokens, and the shortlist.
  - The map page keeps the map in the content and the routes in the side panel, as list rows with a bar. A picked country opens above the routes, with its numbers in sentences and its strength folded away. On a phone, the routes sit under the map.
  - About 60 lines of old hand-made styles are gone.

- **The watch list and the species page, rebuilt on Astryx** (issue 34). Both pages now use Astryx's own frame and parts instead of hand-made styles:
  - a page header with the title, one line, the actions and the controls, which stays put while the list scrolls;
  - the list as Astryx list rows, each with a group token, a bar against number 1, or a status dot and words once revealed;
  - a detail panel beside the list, with the routes as a table and the journey as a list of years, in folding sections;
  - on a phone, the panel opens as a bottom sheet when you tap a row;
  - the shell's content area is now a raised surface, set apart from the sidebar.

- **Place names read as English, and route strengths read the same everywhere** (issue 33):
  - Sentences now say "the United Kingdom", "the Netherlands" and "the Canary Islands" (39 of the 267 places take "the"); titles and lists keep the bare name.
  - The species page and the map give route strengths "in every 100", like the watch list.
  - The map's route list says each number once, in words ("24 of 3,131 moved"), instead of twice.
  - On a phone, the Ask page no longer opens scrolled past its own title.
  - The overview's shortlist card leads with everyday names.

- **The watch list and the agent's answers, read by a newcomer** (issue 32):
  - On a phone, the watch list's column no longer runs off the right edge of the screen. The phone test now catches a column that is cut off, not only a page that scrolls sideways.
  - The two info boxes above the list are now two short lines inside it, so on a phone the first species is near the top.
  - Rows show a bar under "Compared with No. 1" instead of "score 0.174". The score moves to the panel beside the list, with a new glossary word, "score", that says it is not a chance.
  - The panel leads with the everyday name, gives each route's strength "in every 100", and lists the species' journey a line per year.
  - The agent's answers lead with everyday names, drop bare scores and show their list numbers and bullets again. Claude is told a score only ranks species.

- **A detail pass on every screen** (issue 31):
  - The engine room's schema drew its three node circles in black under dark labels: they still used colour names from the old design. They now use the current label colours.
  - "First record" everywhere: the footer, the loading steps, the page description and the README no longer say "first sightings".
  - Everyday names come first on the start page's Spain example and on the shortlist, and the start page no longer shows raw scores.
  - The printed briefing drops the buttons and links.
  - The overview's what-to-do steps show their numbers, and long scientific names wrap instead of being cut off.
  - The questions on the start page line up with their heading, and glossary words start with a capital.
  - The Ask page's shortlist panel loses an accent line that meant nothing.
  - The story steps on the judges page lose their trailing full stops.

- **A first paint before the script arrives** (issue 30). On a slow phone connection (1.6 Mbps, 150 ms, a 4× slower phone) the page used to stay blank for 3.8 s; it now says what it is at 1.5 s, in the visitor's colour mode, while the app loads.
- **The docs open with STOWAWAY in one minute**, with Pip, in plain words, then say which pages to read for using it, for how it fits together and for the full method (the three layers the research recommends). (Issue 30)
- **Cleaner for screen readers** (issue 30). The (i) tips sit beside headings instead of inside them, so a heading reads "Last time, here", not "Last time, here What "track record" means". The maps' descriptions now name the same places as the summary and the list beside them, instead of the strongest thin routes.

- **Found by using the site as a newcomer, on a phone and a desktop** (issue 29). Pip's page notes now open by themselves only the first time you see a page, then wait folded as "Explain this page", so on a phone the watch list's species are on the first screen when you come back. Each species' "already in …" line wraps instead of being cut off. "Biggest source" says "None yet" instead of "No routes learned yet" for places where no single place sent species in the last decade, which had contradicted the map. The map and watch-list notes are shorter.
- **The shortlist prints as a one-page briefing**: a Print button, and print styles that drop the app around it and add the date, the source and who to tell about a sighting. (Issue 29)
- **Species pages lead with the everyday name**, the scientific name under it, and end with what to do if you think you've seen it (the same card as the overview, now one component). (Issue 29)

- **Ask**: the agent's lookups now sit under a visible "What it looked up in the records"; its limits are written beside the question box; a question it can't read gets a plain reply ("I couldn't find a place or a species…") and a pointer to Claude; every answer has an "Answer looks wrong? Tell us" link that opens a GitHub issue with the question filled in (never a key). (Issue 28)
- **A second unslop pass**: no negative letter spacing on small text, no trailing periods on headings, the scorecard's two simple rules drawn in one neutral so the route graph is its one accent, and the judges page's weights as quiet text instead of tinted pills. (Issue 28)

- **Meet Pip**, a drawn beetle who crossed the world in cargo and now guides newcomers: a note from Pip opens every app page (what it shows, one thing to try), and Pip sits with the loading card, the agent's pending answers, empty pages and the not-found page. Six moods; blinks, and looks at the pointer; still under reduced motion. Close any note and it stays closed; turn Pip off in the sidebar and the notes keep their words. Static SVGs in `brand/pip/`. (Issue 27)
- **Plain words everywhere**: one list of 14 words (route, first record, track record, …) behind small (i) tips on the pages, a "Words we use" section on the start page and a glossary in the docs. Everyday names now come before scientific ones; each species on the overview says where it would come from, in a sentence, instead of a score. (Issue 27)
- **The overview** answers in a sentence first ("In short"), and shows last time's record as squares, one per species, green if it arrived. A new card says what to do if you think you've seen one. (Issue 27)
- **The map** asks its question as its title, shades countries in five named classes (very weak to very strong), draws the ten strongest routes (all on request), says under the map that shading is the past and a pale country isn't a safe one, and explains a picked route in sentences. (Issue 27)
- **The start page**: a split hero with Pip on the globe, how it works in four plain steps, and the track record counted in 100s ("about 6 in every 100 species named", against 2 for a simple rule and 0.3 for chance). An unslop pass removed the grid backdrop, the colour washes, the globe's glow and the pill badge. (Issue 27)

- **An app with a sidebar.** Pick your place once (it is remembered); the sidebar holds it, the views and the graph's status. **Overview**: the top species for your place, the strongest route in, the species within 800 km, how the method did there last time, a question for the agent and your shortlist. **Map of routes**: real country shapes (Natural Earth, Equal Earth projection) with every place that sends species to yours shaded by route strength; zoom, pan, and click a country to see its route or make it your place. **Shortlist** page with CSV. The watch list now opens on your place, today, all species. (Issue 26)
- **A start page for anyone**: the question and your country's answer in the first screen, then how it works in three steps, the track record, what you can do, who it is for and plain answers to common questions. Clean, centred top bar. (Issue 26)
- **For judges** (`/judges`): the hackathon's criteria one by one with links, the one-command check, the LLM statement, the architecture diagram, the registered test, the graph and every Relate feature in use. (Issue 26)
- First visits show each step of building the graph, in the sidebar and on a loading card; every screen shows the sealed forecast or skeletons until Relate answers. (Issue 26)
- Docs: a **user guide** for non-technical readers and an **architecture** page with diagrams of the system, the graph, the pipeline, Relate in the browser and the agent. (Issue 26)
- **Design system version 4, "Night watch"**, on Linear's discipline (read through getdesign.md): a near-black canvas and surface ladder, hairline borders, one lavender accent for the forecast and the action, green only for an outcome, yellow for a caution. Inter with its optical-size axis and Geist Mono replace Overpass and Atkinson Hyperlegible. Every page and the docs rebuilt; light mode is the same system inverted. (Issue 26)
- **The globe**: the landing page turns a dotted globe to your country and draws the routes from your live list along great circles. Drag to turn it. 41 KB of land dots from Natural Earth, no library. (Issue 26)
- The landing page leads with the question and the globe, then your country's live list in a product frame, then the proof (2.7 times the size rule's hits, from the scorecard), the story, Ask, the graph and the Relate ledger. (Issue 26)
- Outcomes read as results: "Arrived 2004" is a green mark, "Passed" a green pill; red is kept for errors. Charts count in small squares. (Issue 26)
- Brand kit regenerated: mark, lockups, favicons, the social card with the globe, the mark loop and the outcome GIF. (Issue 26)
- **Proof that the docs are true**: the shell commands in README.md and JUDGE.md are marked `<!-- runnable -->` and a new CI job (`scripts/run-doc-commands.mjs`) runs them as written on a clean Linux runner with a time limit each, listing what was skipped and why (PowerShell, the data rebuild, the dev servers, `claude mcp add`, the browser tests); `pipeline/tests/test_doc_citations.py` fails if a path, a `path:line` or a quoted symbol the docs cite is gone (it found and fixed four stale paths in AGENTS.md and docs/DECISIONS.md); a coverage floor of 49% on `pipeline/stowaway` (measured 53%) in the pipeline job; and a new docs page, [Accessibility](apps/docs/content/docs/accessibility.mdx), with what axe, the contrast test and the keyboard tests check and the known gaps. The web unit tests have no coverage floor: `@vitest/coverage-v8` is not installed and was not added.
- **The facts test covers every docs page**: the numbers on the docs site, in docs/*.md and in AGENTS.md and CONTRIBUTING.md are checked against results/facts.json like the README and JUDGE.md, including tables of test counts. A `facts-ignore` comment, with its reason, marks a block that quotes someone else's figures. Two docs tables still said 122 pipeline tests.
- **Fixed: a documented query could upgrade the committed store.** The Relate installer fetches the newest release (1.6.0 today), and a newer Relate that opens a store for writing upgrades its file format, which the pinned `relate-db` 1.5.0 then cannot read (and `stowaway verify` fails on the changed bytes). Found by running the docs' commands in CI. Every documented query on a committed `.rl` file now opens it `--read-only`, the docs say why, and CI fails if a documented command changes a committed file.
- **Agent test: a placebo arm, cost per question, and a way to query without cloning.** `--arms graph,flat,none,placebo` adds a control that gives the agent the same 13 tools, prompt and grader on a graph whose learned routes are pointed from random places (the pipeline's shuffled-routes idea, fixed seed), and the report now lists tokens and cost per question for every arm. The new arm is documented as added, not yet run; no recorded result changes. Quickstart and the judges' page gain "Query it without cloning": download `data/stowaway.rl` from its raw GitHub URL and ask it questions with `relate --read-only`.
- **A one-page watch bulletin per place, and an agent that says what it can't answer.** **Print bulletin** (beside the CSV, checklist and feed buttons on the watch list and the overview) opens `/bulletin?place=<id>&year=2023&group=<g|all>`: the top 10 species with everyday and scientific names, group, rank and the places each is already recorded in, the places the list would mostly come from, the place's early signals ("Not available offline" when the daily check can't be reached), how to read it in plain words, the date generated, the data version (FirstRecords v4.0), the sealed list's hash prefix for today's list, the limits link and a short link to the live list. It is drawn from the precomputed answers (`apps/web/src/lib/bulletin.ts`, `pages/Bulletin.tsx`), so it needs no graph, stands outside the app's frame, and prints black on white on one page of A4 or Letter. The agent now refuses plainly what the graph can't answer: harm or impact, control or legal questions, costs, whether a species is "established" (the graph has first records, not establishment), when something will arrive or a year after 2023, and a name that is neither a place nor a species in the data. Each answer names the missing fact and offers the nearest thing it can answer, with that lookup run: the built-in planner does it in `apps/web/src/agent/refuse.ts` (before, a question about harm or cost was answered as "is it on the list", a year after 2023 was silently read as today, and an unknown place was reported as a missing species); Claude's prompt says the same (`worker/agent-spec.json` regenerated). The agent's scored evaluation questions, sealed results and data are unchanged. The user guide has a section on the bulletin and on what the agent won't answer.
- **A plain-code oracle and a broken-on-purpose table**: `pipeline/stowaway/oracle.py` re-derives the watch list, the route strengths and the published hits per 100 in ordinary Python from the raw first records, and `test_oracle.py` requires it to agree with the Cypher in Relate (same species in the same order, scores to 1e-9). `scripts/sabotage.py` breaks seven guards of the model on a temporary copy and records which tests catch each ([docs](https://stowaway.byharsh.cv/docs/sabotage)). `scripts/record-mcp-session.mjs` records a real MCP session with the server into [the docs](https://stowaway.byharsh.cv/docs/mcp-session).
- **Routes between continents are weak, and the lists say so** (credit: Dr Hanno Seebens, FirstRecords). Section C of `results/BEYOND.md` (`stowaway beyond`, exploratory and post-hoc, parts checked against the registered per-100 numbers) splits the graph's top 100 in the back-test by where each pick's strongest route starts: same continent 10.0 per 100 (295/2,942), another continent 3.8 (116/3,058), against about 3.4 for the neighbour rule. New limit, docs and README quote, and a small "Route from another continent" token on watch-list rows (computed in the browser from the row's routes; no ranking changes).

- **A Plan view: how Relate answered each query.** The engine room's result pane has a third tab, **Plan**, and every query strip has a **Plan** link beside "Run it yourself" (`/engine?...&view=plan`). Relate profiles the query in your tab (`PROFILE`, read queries only) and the view draws its own plan (`relate.plan/v1`): each operator with the index it reads, estimated and actual rows, database hits and time, under one line such as "Relate answered in 4.2 ms: parse 0.3, plan 0.8, execute 3.1; 2 index seeks, 1,240 db hits; plan cache hit". `engine.profile()` (browser) and `nodeHost().profile()` (Node) return the plan and timing beside the rows; existing calls are unchanged. `pipeline/tests/test_plans.py` EXPLAINs the key queries on the sealed 2000 capsule and asserts the index seeks, and [How Relate answers each query](apps/docs/content/docs/plans.mdx) is generated from the same plans by `scripts/plans-doc.py` (`--check`, and a test, fail if the page goes stale).

## v3

- **Ask STOWAWAY**, an agent on the graph in your tab (`/ask`): ask in plain words; each answer lists its steps, and each step its Relate queries with their Cypher. 13 tools, seven that read and six that act (a what-if inside one Relate transaction, a shortlist, CSV export, links to views). A built-in planner answers with no key; with your own Anthropic key, Claude (Sonnet 5.5 by default) chooses the tools. (Issue 25)
- **STOWAWAY MCP server**: the same 13 tools, two prompts and two resources for Claude Code, Claude Desktop, Cursor or any MCP client (`pnpm build:mcp`, `agent/stowaway.mcp.json`). (Issue 25)
- The landing page answers for your country at once, from the sealed forecast, then Relate's live answer replaces it and is checked against it. Every row has **Ask why**. (Issue 25)
- `stowaway verify`: one command re-runs the registered test in Relate from the committed files and checks every published hash, in about 30 seconds at the time (about a minute now, with more checks). (Issue 25)
- Agent-ready: llms.txt lists the views, their URL parameters, the MCP setup and the data files; AGENTS.md for coding agents; an Agents page in the docs. (Issue 25)
- GBIF evidence loads one country at a time, so Today lists no longer wait about 10 seconds for it. (Issue 25)

- Stepping-stone places: the places species most often came through, from `queries/hubs.cypher`, on the Routes page, with a check of whether they work as early warning (results/HUBS.md). (Issue 23)
- The Routes table hides routes learned from fewer than 3 species of their group, after checking the model doesn't need them (results/EVIDENCE.md). (Issue 23)
- A Research page in the docs; the emerging-species limit in Limits. (Issue 23)
- A bug found in Relate (a forked process hangs opening a store): cause, workaround and a tested fix in `docs/upstream/`, filed upstream as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227). (Issue 23)
- CONTRIBUTING, SECURITY, CITATION.cff, issue and pull request templates, and a deploy workflow. (Issue 23)

- The Relate graph is drawn live: species, the places they are recorded in, and the routes into a place, laid out as the watch-list query's pattern. On the landing page, as a Board/Graph switch on every watch list, and on the engine page for any place, year and group, with a schema diagram counted by Relate. (Issue 21)
- New type: Overpass (from Highway Gothic, road-sign lettering) for signage and Atkinson Hyperlegible Next and Mono (Braille Institute) for reading and code, everywhere: site, docs, logo, social card, GIFs. (Issue 21)

- The landing page explains the model on one pinned map in five steps, from 267 places to ARRIVED 2004, with every number from Relate in the tab. The Relate section is a ledger of feature, use and file. (Issue 19)
- New top bar (sticky, blurred, a lamp bar under the open page) and a new footer with a full sitemap. The animated mark's resting frame is clean when motion is off.
- The docs site is designed as part of the same port: lamp-marked sidebar, signage titles over a quay line, container cards, manifest tables, a yard of numbers on the introduction, the animated lockup. (Issue 19)

- Design system version 3, "the port of entry": a container terminal instead of a dashboard. Scenes with a sky, cranes and a quay; containers that carry the numbers; arrivals boards with split-flap tiles; charts that count in containers; a dossier beside each board. Every page rebuilt. (Issue 17)
- The mark is animated: one six-second loop (look, duck, scan, peek) defined once in the brand script and exported as animated SVG, GIF, MP4 and the site's inline mark.
- New type: Big Shoulders for signage, IBM Plex Sans for reading, Newsreader italic for scientific names, IBM Plex Mono for code only. Eight container paints as the categorical palette. Light mode is harbour mist.
- The pill in the top bar names every Relate query as it finishes, with its rows and milliseconds.
- Motion patterns rewritten from React Bits (Split Flap Text, Count Up, Decrypted Text) and beUI (Dynamic Island) in `apps/web/src/fx/`.
- Source downloads retry, and CI caches them: two CI runs had failed on HTTP 500 from Zenodo.
- Published to GitHub: eight issues, eight squash-merged pull requests, small fixes straight to main.

## v2 (3 December 2026)

Tracked in [docs/REDTEAM.md](docs/REDTEAM.md) and [docs/issues/](docs/issues).

- Route learning runs inside Relate as Cypher (`queries/learn/`); each sealed capsule learns from its own records. Back-test unchanged. (Issue 1)
- Robustness report: 75 other settings, bootstrap intervals, shuffled-route placebo, ablations, more places, by continent. `stowaway robustness`. (Issue 2)
- Today's watch lists are checked against GBIF occurrence records; species already recorded in the country are set aside. Common names from GBIF, searchable. (Issue 3)
- Species page: where one species is likely to turn up next, with Reveal. Labelled as the weaker view. (Issue 4)
- CSV export, share links that can carry a reveal, GBIF and Species links, a filter for the dataset's 20 groups. (Issue 5)
- Sealed forecasts for 2024 to 2033 with a published hash. (Issue 6)
- Design system v2 on Astryx, Meta's open-source design system; the mark redrawn on a grid; fonts served from the site. (Issue 7)
- End-to-end and accessibility tests in a real browser; contrast pairs as unit tests. (Issue 8)
- `watchlist.cypher` and both baselines take an optional `$fine` group and the watch list returns names and the GBIF key. With `$fine` null the ranking is unchanged.
- Faster size-rule query, absolute social image URL, clearer wording on missed picks.

## v1 (3 December 2026)

- Brand kit and design system.
- Pipeline: FirstRecords v4.0 to a single-file Relate store and four sealed capsules.
- Pre-registered back-test: PASS in 1990 and 2000.
- Site: landing page, watch list with Reveal, routes, scorecard, engine. Relate runs as WebAssembly in the browser.
- Docs site, agent setup over MCP, tests and CI.
