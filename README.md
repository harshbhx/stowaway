<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/lockup-animated-dark.svg">
    <img src="brand/logo/lockup-animated-light.svg" alt="STOWAWAY" width="520">
  </picture>
</p>

<h3 align="center">Which foreign species could turn up in your country next?</h3>

<p align="center">A Relate graph of 79,621 first records that ranks what's coming,<br>shows the routes behind each name, explains it in plain words, and grades its own past warnings.</p>

<p align="center">
  <a href="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml"><img src="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/Relate-1.5.0-0B1524" alt="Relate 1.5.0">
  <a href="docs/PREREG.md"><img src="https://img.shields.io/badge/test-pre--registered-2E7D5B" alt="Pre-registered test"></a>
  <a href="https://doi.org/10.5281/zenodo.18759840"><img src="https://img.shields.io/badge/data-CC%20BY%204.0-1F5FAE" alt="Data: CC BY 4.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-555" alt="Code: MIT"></a>
  <a href="https://codespaces.new/harshbhx/stowaway?quickstart=1"><img src="https://img.shields.io/badge/open%20in-Codespaces-24292f?logo=github" alt="Open in GitHub Codespaces"></a>
</p>

<p align="center">
  <a href="https://stowaway.byharsh.cv"><b>Live site</b></a> ·
  <a href="https://youtu.be/NsQCyk3WTo4">Demo film (1:59)</a> ·
  <a href="https://stowaway.byharsh.cv/docs">Docs</a> ·
  <a href="results/RESULTS.md">Results</a> ·
  <a href="results/ROBUSTNESS.md">Stress tests</a> ·
  <a href="docs/PREREG.md">Pre-registration</a> ·
  <a href="results/FORECASTS.md">Sealed forecasts</a> ·
  <a href="DESIGN.md">Design system</a>
</p>

![The start page: the question on the left with a place picker, a dotted globe turned to India on the right with Pip in a cargo crate saying hello, and India's list under it, answered by Relate in the browser](docs/media/landing.png)

**In 2004 the Asian tiger mosquito, which can carry dengue, was found in Spain for the first time. Give STOWAWAY only the records up to 2000, and it puts that mosquito first on Spain's insect watch list.**

> **Result: PASS.** In a test written down before it ran, STOWAWAY's watch lists caught **2.4 times (1990) and 2.7 times (2000)** as many real arrivals in their top 100 as the "most widespread species" rule, and about **2 times** as many as the "already in your neighbours" rule. Then we tried to break it: it passes at 75 of 75 other settings, and routes pointed from random places fall to the level of the simple rules. Most picks still miss, and the site shows the misses.

**Built for the Relate by Neo4j Hackathon** (December 2026) by [Harsh Bhanushali](https://github.com/harshbhx). The whole thing runs on [Relate](https://github.com/relatedb/relate): the routes are learned in Cypher, the lists are ranked in Cypher, and the live site runs the same graph in your browser tab. **[Ask STOWAWAY](#ask-the-agent)**, an agent with 13 tools on that graph, answers in plain words and shows every query it ran; the same tools run as an **MCP server** for your own agent. While building it we also found, traced and fixed [a bug in Relate itself](#a-bug-we-found-in-relate).

**Check it in one command** (Python 3.10+, no download, about 30 seconds): `pip install -e pipeline && stowaway verify` re-runs the registered test in Relate from the committed files and checks every published hash. Or [open it in a Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1), where everything is already installed. [Details](#setup-and-run).

## Contents

- [Use case](#use-case)
- [How it works](#how-it-works)
- [What you can do on the site](#what-you-can-do-on-the-site)
- [Ask the agent](#ask-the-agent)
- [Design and accessibility](#design-and-accessibility)
- [How it uses Relate](#how-it-uses-relate)
- [Results](#results)
- [A bug we found in Relate](#a-bug-we-found-in-relate)
- [Setup and run](#setup-and-run)
- [Where the data lives](#where-the-data-lives)
- [What's in this repository](#whats-in-this-repository)
- [How it was built and checked](#how-it-was-built-and-checked)
- [Statement of tools used](#statement-of-tools-used)
- [Cite, licence and credits](#cite-licence-and-credits)

## Use case

Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)), and the cheapest place to stop one is before it settles. So every season, plant-protection officers, port inspectors and farm advisers choose a few foreign species to watch for out of tens of thousands. A useful watch list is **short, ranked and explained**: an officer has to know not just *what* to look for, but *why this one*.

STOWAWAY answers one question:

> **Given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?**

| Who | What they get |
| --- | --- |
| Biosecurity and plant-protection officers | A ranked shortlist for their country, with the routes behind every name, as CSV |
| Farm advisers and extension staff | What is one step away, in plain words, with common names |
| Students and researchers | An open graph, every query, and an honest back-test they can rerun |
| AI agents | Grounded answers from a sealed graph over MCP, unable to peek at the future |

## How it works

Species don't spread at random. They move along trade and travel routes, and places that keep sending species to each other tend to keep doing it. So the question becomes a three-step, time-ordered path through a graph:

```
(species) -[RECORDED_IN, by year T]-> (place it's already in) -[ROUTE learned from the decade before T]-> (your place)
```

```mermaid
graph LR
  T["(:Taxon)<br/>26,303 species"] -- "RECORDED_IN {year}<br/>79,621" --> A["(:Region)<br/>where it already is"]
  A -- "ROUTE {asOf, group, q}<br/>160,200" --> B["(:Region)<br/>your place"]
  T -. "SEEN_IN {records}<br/>109,031" .-> B
```

1. **Learn the routes.** For every pair of places, Relate counts how many species that were already in place A were first recorded in place B over the previous ten years, out of how many could have been. Small samples are pulled towards the average, and each place keeps its 40 strongest incoming routes, per species group. That strength is `q`.
2. **Score each species.** A species scores high when it already sits in places with strong routes into yours. Each route is a separate chance to make the jump:

   $$\text{score} = 1 - \prod_{\text{places } a \text{ it is in}} \left(1 - q_{a \to \text{you}}\right)^{w}$$

   where `w` is 1 if the species reached place `a` in the last 20 years and 0.3 if it has been there longer.
3. **Explain it.** Every name on the list carries its routes: which places it is already in, how strong each route is, and since when.

A flat "where is this species" table can't do this. You need the hop through the places, and you need time on every edge, so that a list made "as of 2000" knows nothing after 2000.

**A worked example: Spain, insects, as of 2000.** This is what the graph knew at the end of 2000, and what happened next:

| Rank | Species | Score | Routes into Spain it already sat on | Recorded in Spain by 2023? |
| --- | --- | --- | --- | --- |
| 1 | *Aedes albopictus*, Asian tiger mosquito | 0.416 | 5: Fiji, Cuba, Argentina, Dominican Republic, Barbados | **Yes, 2004** |
| 2 | *Apis mellifera*, honey bee | 0.292 | 3: Panama, Argentina, Puerto Rico | No |
| 3 | *Cinara cupressi*, cypress aphid | 0.278 | 2: Malawi, Yemen | No |
| 4 | *Thrips palmi* | 0.212 | 2 | No |
| 5 | *Monomorium destructor*, destructive trailing ant | 0.156 | 1 | No |

The top pick, a mosquito that carries dengue and chikungunya, was first recorded in Spain four years later. The next four were not. That is what a good watch list looks like in this field: it is much better than the alternatives, and most of its picks still miss. STOWAWAY shows both.

## What you can do on the site

Open [stowaway.byharsh.cv](https://stowaway.byharsh.cv). Nothing to install, no account, no key: the graph loads into your tab and nothing you do leaves it, unless you ask Claude (then your question goes to Anthropic).

<img src="brand/pip/pip-crate-idle.svg" width="88" align="right" alt="">

**No science background needed.** The first time you open a page of the app, a short note from **Pip**, a beetle who crossed the world hidden in cargo, says what the page shows and one thing to try; after that it waits, folded, as **Explain this page**. Words that may be new (route, first record, score) carry a small (i) that explains them, everyday names come before scientific ones everywhere (lists, search, the agent's answers, the graph drawing), dates are written out, and the track record is counted in plain numbers ("about 6 in every 100 species named"). Pip also sits in the corner of every app page: select any word and press **Ask Pip** to have it explained. Turn Pip off in the sidebar and the words stay. ([DESIGN.md](DESIGN.md#6a-pip-the-guide) has the rules Pip follows.)

| Page | What it does |
| --- | --- |
| [Start page](https://stowaway.byharsh.cv) | The question, and your country's answer on the first screen: the globe turned to it with the routes in, and its top species, from the sealed forecast at once, then Relate's live answer. How it works, the track record and plain answers, for anyone |
| [Overview](https://stowaway.byharsh.cv/dashboard) | The app's home for your place (picked once, remembered): the answer in a sentence, how the method did there last time (in squares), the top 10 to watch with where each would come from and a **Why?** for each, a map of routes, a question for the agent, what to do if you see one |
| [Map of routes](https://stowaway.byharsh.cv/map) | Every route into your place on real country shapes, shaded in five named classes, with the ten strongest drawn. Zoom, pan, pick a country or a row for its route in sentences ("2 of 48 plants found in New Caledonia…"). The stepping-stone places species pass through |
| [Watch list](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects) | Any place, year and species group. Pick a species for why it is on the list: its routes in numbers, its journey so far, a what-if, and species that spread like it. Press **Reveal** to see what really arrived, next to both simple rules; switch to **Graph** for the Relate graph behind the list; download as CSV or copy a link (a link to today's list previews that place's own top three wherever it is shared) |
| [Today, checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all) | Today's lists set aside species GBIF already holds records of in that country, and say how many |
| [Follow a species](https://stowaway.byharsh.cv/species) | Search by everyday or scientific name (the species people mean comes first) and see where one species is likely to turn up next (the weaker view; the page says so) |
| [Ask](https://stowaway.byharsh.cv/ask) | An agent: ask in plain words, see every lookup it made, let it act. [More below](#ask-the-agent) |
| [Agent's trail](https://stowaway.byharsh.cv/trail) | Every lookup the agent made in your browser and every answer, kept in the graph and read back with Cypher: each answer drawn with the lookups behind it and the places and species they touched, how often each tool ran, acted or was refused, and what was looked at most. Kept between visits; only you can clear it |
| [Shortlist](https://stowaway.byharsh.cv/shortlist) | The species you saved, by place: a CSV, or a one-page printed briefing with the date, the source and who to tell. Kept in your browser |
| [For judges](https://stowaway.byharsh.cv/judges) | The criteria one by one, the one-command check, the architecture, the test and every Relate feature in use |
| [Scorecard](https://stowaway.byharsh.cv/scorecard) | The registered test, every capsule, the stress tests, where it fails, and the sealed forecasts |
| [Engine room](https://stowaway.byharsh.cv/engine) | The live schema, the graph behind one list, every query (runnable), and a read-only Cypher console on the graph in your tab |
| [Docs](https://stowaway.byharsh.cv/docs) | A user guide for newcomers, and the model, architecture, data, results and limits in full |

It works on a phone: the app's panels become sheets, the links move into a menu, and wide tables and drawings scroll in their own box.

![The Relate graph behind Spain's insect list as of 2000: the top species on the left, the places they were already recorded in, and the routes from those places into Spain, drawn as the pattern the watch-list query matches](docs/media/graph.png)

<table>
  <tr>
    <td width="50%"><img src="docs/media/dashboard.png" alt="The overview for India: Pip's note, the answer in a sentence, last time's record as squares, three counts, the top ten with where each would come from, and a map of the routes in"></td>
    <td width="50%"><img src="docs/media/map.png" alt="The map of routes into India on real country shapes, shaded in five classes from very weak to very strong, with the route from New Caledonia opened in the side panel and explained in sentences, one per species group"></td>
  </tr>
  <tr>
    <td>The overview: your place at a glance</td>
    <td>The map of routes: pick a country to see its route</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/story.png" alt="How a species reaches the list, step by step on the judges' page: 267 places keep records of foreign species, drawn as dots on a world map"></td>
    <td width="50%"><img src="docs/media/watch-reveal.png" alt="Spain's insect list as of 2000, revealed: 4 of the top 20 were first recorded within ten years, against 3 for each simple rule; the Asian tiger mosquito is marked Arrived 2004 and its panel says why it was on the list"></td>
  </tr>
  <tr>
    <td>How a species reaches the list, step by step</td>
    <td>Reveal: what really arrived, against both simple rules</td>
  </tr>
  <tr>
    <td><img src="docs/media/today-gbif.png" alt="Germany's list today: 13 species GBIF already holds records of are set aside, and the American grapevine leafhopper tops what is left, each row marked GBIF: none in Germany"></td>
    <td><img src="docs/media/engine.png" alt="The engine room: the watch-list query in Cypher with a Run it button, after the graph behind Spain's list"></td>
  </tr>
  <tr>
    <td>Today's list, checked against GBIF</td>
    <td>The engine room: schema, queries, console</td>
  </tr>
</table>

## Ask the agent

The hackathon's theme is agents that understand how data connects. STOWAWAY's agent answers from the routes between places, and every number it gives can be traced to a query and checked against what really happened.

![Ask STOWAWAY: why the Asian tiger mosquito is on Spain's insect list in 2000. Above the answer, the trace of the four lookups it made (find_species, run_cypher, watch_list, route_evidence), each a Relate call that opens onto its Cypher; then the answer with the route counts behind it, and the question box with who answers](docs/media/ask.png)

**Ask in plain words** on [the Ask page](https://stowaway.byharsh.cv/ask): *What should India watch for next? Why is the red palm weevil on the USA's list? Was the insect list for Spain in 2000 right? If the stink bug turns up in Belgium, how worried should France be?* Above each answer, under **What it looked up in the records**, a summary line ("Looked it up in 4 steps, 2.9 s", with a clock that ticks while it works) opens onto every lookup in order: the tool and a plain title, with what it was asked, the Cypher, its parameters, rows and milliseconds one click away. Each answer has **Copy**, **Ask again** and **Answer looks wrong? Tell us**; you can also ask by voice, and suggested next questions follow the answer.

**Every lookup is kept in the graph.** Each tool call is written into the Relate graph in your tab as a `ToolCall` node, linked to the places and species it read and to the answer written from it. This follows Relate's [tool-call provenance recipe](https://relatedb.ai/cookbook/tool-call-provenance/):

```
(:Session)-[:HAS_CALL {ts}]->(:ToolCall {seq, name, ask, status, rows})-[:TOUCHED]->(:Region | :Taxon)
(:Session)-[:ANSWERED {ts}]->(:Answer {turn, ask, text})-[:BASED_ON]->(:ToolCall)
```

![An answer's trail, read back from the graph under the answer on the Ask page: the answer on the left, the four numbered lookups it was based on, and the places and species they touched. Pointing at lookup 3, Rank the watch list, lights the places and species it touched, from Spain to the Asian tiger mosquito](docs/media/trail.png)

Under each answer, **Kept in the graph** draws its trail as read back with Cypher. [The agent's trail](https://stowaway.byharsh.cv/trail) lists every answer, how often each tool ran, acted or was refused, and the places and species looked at most. A refused call is kept as `rolled_back` with its reason, and touches nothing. `(session, seq)` is a `NODE KEY` and each call's time a typed relationship property, so a call can't be stored twice or without its time. The trail stays in browser storage between visits. Claude can read it with `run_cypher` (to answer "what did you look up earlier?") but can't change it, and only you can clear it. The MCP server keeps one too, for as long as it runs. The queries are in [`queries/trail/`](queries/trail).

**It acts, not just answers.** 13 tools, defined once in [`apps/web/src/agent/registry.ts`](apps/web/src/agent/registry.ts) (reads in `tools.ts`, actions in `actions.ts`):

| Reads the graph | Acts |
| --- | --- |
| `find_place`, `find_species` (full-text indexes), `watch_list`, `where_next`, `route_evidence` (the counts behind a route), `what_arrived` (grades a past list), `run_cypher` (read-only) | `what_if` (writes a sighting, re-scores a list and deletes it, in one Relate transaction), `add_to_shortlist`, `remove_from_shortlist`, `view_shortlist`, `export_csv`, `open_view` |

**Two answerers, the same tools:**

- **Built-in, no key.** A fixed plan reads the question for a place, a species, a year and a group, calls the tools and writes the answer from their rows. Nothing to set up; no model is involved.
- **Claude, on the site's key.** Provider: **Anthropic**. Model: **Claude Sonnet 5.5** (`claude-sonnet-5-5`) by default, or Haiku 5.5. Nothing to set up: pick it under **Who answers** in the question box (it is the default when the site's key is set up). The site's one server route, `/api/claude`, adds the site's key and passes the conversation to Anthropic with the site's own system prompt and tools, so the key can't be used for anything else. Only your question and the compact results of the tools Claude calls go to Anthropic; the graph and every tool still run in your tab, and the route keeps no record. If the site's key is missing or refused, the Ask page says so and the built-in planner answers from then on.
- **Claude, with your own key.** Switch on **Use my own Anthropic key** in the Ask page's side panel and paste your key: it then goes from your browser straight to `api.anthropic.com`, not through the site, and Opus 5.5 can be chosen too.

**Ask Pip, on every page.** Pip, the beetle in the corner of every app page, opens **Ask Pip**, a side drawer that explains what something means. Select any word on a page and an **Ask Pip** button appears beside it. A word STOWAWAY uses is explained at once from its word list ([`lib/words.ts`](apps/web/src/lib/words.ts), the same list as [the glossary](https://stowaway.byharsh.cv/docs/words)), with no model. Anything else goes to Claude (the site's key or your own), which can look things up with the same tools; every lookup is shown and kept in the trail. The drawer suggests questions that fit the page you are on.

![Ask Pip open beside the map of routes: Pip answers "What is a route?" from the word list at once, with no model, and suggests other questions the map leans on](docs/media/ask-pip.png)

**From your own agent, over MCP.** The same 13 tools, plus two prompts (`watch_briefing`, `check_past_list`) and two resources, as a stdio MCP server:

```sh
pnpm install && pnpm build:mcp
claude mcp add stowaway -- node "$PWD/apps/web/dist-mcp/main.js"     # Claude Code
# Claude Desktop or Cursor: agent/stowaway.mcp.json
```

And for an agent that must not see the future, Relate's own MCP server on a sealed capsule: `relate serve --mcp stdio --database data/capsules/2000.rl --read-only` ([the blind forecasting test](agent/README.md)).

**Agent-ready site.** [`/llms.txt`](https://stowaway.byharsh.cv/llms.txt) lists the views, their URL parameters (stable: `place`, `year`, `group`, `reveal`, `taxon`, `q`), the MCP setup and the data files; [`/llms-full.txt`](https://stowaway.byharsh.cv/llms-full.txt) has every docs page. [`AGENTS.md`](AGENTS.md) briefs coding agents working on this repository.

Tested three ways: the tools, planner and trail on the real graph ([`agent.test.ts`](apps/web/src/agent/agent.test.ts), [`trail.test.ts`](apps/web/src/agent/trail.test.ts)), Claude's tool loop in a real browser against a stubbed API ([`ask.spec.ts`](apps/web/e2e/ask.spec.ts)), and the MCP server through a real MCP client ([`mcp.test.ts`](apps/web/src/mcp/mcp.test.ts)). The site's route is tested against a stubbed Anthropic API ([`site-claude.test.ts`](apps/web/src/agent/site-claude.test.ts)), and [`spec.test.ts`](apps/web/src/agent/spec.test.ts) keeps the prompt and tools it sends identical to the agent's source.

## Design and accessibility

<img src="docs/media/phone.png" width="200" align="right" alt="The overview for India on a phone: the app's menu button, Pip's note and the answer in a sentence">

**Built from one design system, end to end.** Every screen is made from [Astryx](https://github.com/facebook/astryx), Meta's open-source design system: about 60 of its components, from a status dot to the app's frame. STOWAWAY's own theme ([`apps/web/src/themes/stowaway/`](apps/web/src/themes/stowaway)) maps the brand's tokens, including its headline sizes, onto Astryx's semantic tokens for dark and light.

| Where | Astryx parts |
| --- | --- |
| Frames | `AppShell` and `SideNav` for the app, `TopNav` and a `MobileNav` drawer for the site, `Layout` with a side panel that becomes a `BottomSheet` on a phone |
| Lists and facts | `List` rows (an everyday name, a group `Token`, a `ProgressBar` against number 1, a `StatusDot` for what arrived), `Table` for routes, capsules and the Relate ledger, `MetadataList` for a species' facts and the glossary |
| The agent | `ChatMessage` and `ChatMessageList`, `Collapsible` for the trace of lookups behind each answer, `ChatComposer` with a `Selector` for who answers and a dictation button, `Drawer` for Ask Pip |
| Everything else | `Card`, `ClickableCard`, `Heading`, `Text`, `Banner`, `CollapsibleGroup`, `CodeBlock` (with copy, for hashes and commands), `TextArea` (the Cypher console), `SegmentedControl`, `Typeahead`, `Badge`, `InfoTip`, `EmptyState` |

What Astryx doesn't have is drawn by hand, and nothing else is: the dotted globe, the map of routes, the graph drawing, the track-record squares and Pip.

**Accessible, and checked on every push.** Every page passes axe-core (WCAG 2.2 AA) in a real browser in dark and light mode, on a desktop and a phone. Every colour pair is measured in a unit test, so an edit that breaks contrast fails CI. It works with a keyboard and a screen reader, Pip and the globe keep still under reduced motion, and the shortlist prints black on white. [`DESIGN.md`](DESIGN.md) is the full system: principles, colour roles, type, layout, the parts and what each is for, motion, voice and Pip's rules.

**Audited as a product.** Before submission, every screen was swept in dark mode, in light mode and on a phone, and the main flows were run end to end: reveal, follow a species, pick a route, ask, and keep and print a shortlist. Everything that turned up is fixed and listed in [issue 40](docs/issues/040-product-audit.md) and the [red team's ninth round](docs/REDTEAM.md). The worst find was that leaving during the first visit could stop the graph from ever opening again in that browser. It is fixed, with a test that leaves at the bad moment.

## How it uses Relate

**Mode: single file.** `data/stowaway.rl` (7.6 MB, 26,596 nodes, 349,131 relationships), plus four sealed capsules in `data/capsules/` (3 to 4 MB each).

**Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule can be handed to an agent as one read-only file that holds nothing after its year. The website runs Relate's WebAssembly build, which can't open a `.rl` bundle, so it rebuilds the same graph from an export of this file. A test checks that the two answer identically.

**The model is Cypher.** Relate learns the routes ([`queries/learn/`](queries/learn)) and ranks the species ([`queries/watchlist.cypher`](queries/watchlist.cypher)). Each sealed capsule learns from its own records only.

```mermaid
flowchart LR
  FR["FirstRecords v4.0<br/>(checksummed)"] --> PD["pandas: clean"]
  PD --> ST[("data/stowaway.rl")]
  GB["GBIF: counts by country,<br/>common names"] --> ST
  ST -- "queries/learn/*.cypher" --> RT["ROUTE edges<br/>per year and group"]
  RT --> ST
  ST -- "records up to a year only" --> CP[("data/capsules/<br/>1980 1990 2000 2010")]
  ST -- "watchlist.cypher" --> WL["watch lists, back-test,<br/>sealed forecasts"]
  ST -- "export" --> WEB["live site: Relate WASM<br/>in a web worker"]
  CP -- "relate serve --mcp" --> AG["agents, read-only"]
```

**What the graph models:**

| | |
| --- | --- |
| `(:Taxon)` 26,303 | species, with group, taxonomy, a common name where GBIF has one, and a 24-number spread vector |
| `(:Region)` 267 | countries, islands and large regions, with a point location |
| `(:Subregion)` 12, `(:Continent)` 7 | the world regions the neighbour rule and the native flag use |
| `(:Capsule)` 5, `(:Meta)` 1, `(:Evidence)` 1 | which years exist, where the data came from, and when GBIF was asked |
| `-[:RECORDED_IN {year}]->` 79,621 | a species first recorded in a place |
| `-[:ROUTE {asOf, group, q, moved, eligible}]->` 160,200 | the 40 strongest routes into each place, per group and capsule, learned in Relate |
| `-[:SEEN_IN {records}]->` 109,031 | GBIF already holds occurrence records of this species in this country (full store only) |
| `-[:IN]->` 279 | a place in its world region, and a region in its continent |

**Relate features doing real work:**

| Feature | Where |
| --- | --- |
| Route learning in Cypher: counts, smoothing and top-40 pruning | [`queries/learn/`](queries/learn): each sealed capsule learns from its own records |
| Multi-hop, year-filtered Cypher with `NOT EXISTS` subqueries | [`watchlist.cypher`](queries/watchlist.cypher), [`where_next.cypher`](queries/where_next.cypher): shared by site, CLI, tests and agents |
| Aggregation over the route graph | [`hubs.cypher`](queries/hubs.cypher): the stepping-stone places on the map page |
| Single-file bundles, `relate clone` to compact them, read-only opens | [`pipeline/stowaway/store.py`](pipeline/stowaway/store.py) |
| Sealed capsules: the graph cut at a year | [`data/capsules/`](data/capsules) |
| Full-text indexes over scientific and common names | [`search_species.cypher`](queries/search_species.cypher), [`search_place.cypher`](queries/search_place.cypher) |
| Vector index and `SEARCH` | [`spreads_like.cypher`](queries/spreads_like.cypher) |
| Point index and `point.distance` | [`near_border.cypher`](queries/near_border.cypher) |
| A write, re-score and delete inside one statement (one transaction) | [`whatif.cypher`](queries/whatif.cypher) |
| WebAssembly in a dedicated worker, kept in browser storage (OPFS) | [`apps/web/src/engine/`](apps/web/src/engine) |
| An agent whose 13 tools are Relate queries, including a write-and-undo what-if | [`apps/web/src/agent/`](apps/web/src/agent) |
| Tool-call provenance (the cookbook's recipe): every lookup a `ToolCall` node with `TOUCHED` edges, every answer `BASED_ON` its calls, a `NODE KEY` and typed relationship-property constraints, kept in browser storage | [`queries/trail/`](queries/trail), [`/trail`](https://stowaway.byharsh.cv/trail) |
| MCP: STOWAWAY's own server, and Relate's read-only on a capsule, writable on a shared forecast ledger | [`apps/web/src/mcp/`](apps/web/src/mcp), [`agent/`](agent) |
| Agent skill, HTTP and Bolt servers | [docs: CLI recipes](https://stowaway.byharsh.cv/docs/cli) |

**What Relate doesn't do here:** pandas cleans the raw CSV before loading, and GBIF's counts arrive as a CSV. Everything after that, learning the routes and ranking species, is Cypher running in Relate. A numpy twin exists only as a cross-check and for the stress tests; it learns the same routes and agrees on 100% of every top 100.

## Results

**The registered test.** Hits per 100 picks in each place's top 100, averaged over the 30 places with the most records up to that year. A hit is a species on the list that was first recorded in that place in the following ten years.

| As of | Graph, in Relate | Size rule | Neighbour rule | Chance |
| --- | --- | --- | --- | --- |
| 1990 | **8.17** | 3.47 | 3.93 | 0.44 |
| 2000 | **5.53** | 2.07 | 2.83 | 0.34 |

The pass rule was fixed in advance: at least 1.5 times the size rule and 1.25 times the neighbour rule, in both years. The rule, the places, the years and the baselines are in [`docs/PREREG.md`](docs/PREREG.md), committed before the test ran, SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`. Both years pass with room to spare. [Full results](results/RESULTS.md).

**Stress tests.** These were defined after the test, so they are exploratory ([`results/ROBUSTNESS.md`](results/ROBUSTNESS.md)):

| Question | Answer |
| --- | --- |
| Does the pass depend on the settings carried over from a prototype? | No: 75 of 75 other settings pass. Worst margins 1.79 and 1.45 against bars of 1.5 and 1.25 |
| How uncertain are the ratios? | Graph ÷ size rule: 1.78 to 3.10 (1990), 1.83 to 4.40 (2000), 95% intervals over places |
| Would any routes do? | No: routes pointed from random places score 3.96 and 2.67, the level of the simple rules |
| Only the 30 best-recorded places? | No: over every place with enough arrivals the ratios are 2.10 and 1.65 (1990), 2.54 and 1.64 (2000) |
| Do routes need evidence from their own species group? | Barely matters: requiring it moves hits per 100 by under 0.3 either way, so the registered model stands ([`results/EVIDENCE.md`](results/EVIDENCE.md)) |
| Are "stepping-stone" places a forecast? | No: species new in a top-10 place spread 0.72 times as far as others in 1990 and 1.30 times in 2000, so the site shows them as description only ([`results/HUBS.md`](results/HUBS.md)) |
| Where does it fail? | 17 of the 30 scored places are in Europe. In the two African places the graph loses to a simple rule |

![Stress tests on the scorecard: 75 of 75 settings pass, shuffled routes fall to baseline level](docs/media/stress-tests.png)

**Sealed forecasts.** [`results/forecasts-2023.json`](results/forecasts-2023.json) holds today's top 20 for every place and group, for 2024 to 2033, committed with its SHA-256: `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`. It can't be graded before the mid-2030s; the point is that nobody, including us, can change it before then. [How to check and grade it](results/FORECASTS.md).

**Read with care.** Most picks miss. Within one species group the gain is smaller. Over the whole list, the neighbour rule ranks about as well. And a first record is a detection, not an arrival: a species can be present for years before anyone records it. All of this is on the site, not just here. See [Limits](https://stowaway.byharsh.cv/docs/limits) and the [research it builds on](https://stowaway.byharsh.cv/docs/research).

## A bug we found in Relate

Building the sealed forecasts in parallel, every worker process hung forever at 0% CPU, with no error. We traced it to Relate's load pool: after a process has loaded a store on several threads, a child made with `fork()` inherits the channels to those threads but not the threads, so the child's own `connect` waits for workers that don't exist. It affects Python's `multiprocessing` and `ProcessPoolExecutor` on Linux.

| | |
| --- | --- |
| **Found** | Reduced to a 15-line script; `gdb` on the stuck child pointed into `relate_core::load_pool` |
| **Fixed** | The pool remembers which process spawned its workers and starts fresh ones after a fork, with a regression test that fails without the fix |
| **Reported** | [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227), with the cause, a workaround and the diff |
| **Ready to take** | Branch [`fix/load-pool-after-fork`](https://github.com/harshbhx/relate/tree/fix/load-pool-after-fork) on our fork, on top of Relate's `main`; the [fork's README](https://github.com/harshbhx/relate#relate-with-a-fix-for-hangs-after-fork) tells the whole story |
| **Here** | STOWAWAY builds with the `spawn` start method, which avoids it. Notes in [`docs/upstream/`](docs/upstream) |

## Setup and run

**Fastest:** open the [live site](https://stowaway.byharsh.cv).

**Nothing to install:** [![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/harshbhx/stowaway?quickstart=1)

The Codespace installs what CI installs: the pipeline with Relate 1.5.0, the latest Relate CLI, pnpm and the site's packages. When it is ready, everything below works in its terminal: `stowaway verify`, the `relate` queries, `pnpm test`, and `pnpm dev`, which opens the site on a forwarded port. The same container is built and checked in CI ([`.devcontainer/`](.devcontainer), [`devcontainer.yml`](.github/workflows/devcontainer.yml)), and it works in any editor that opens dev containers.

**Verify the result in one command** (Python 3.10+; no download, no rebuild, about 30 seconds):

```sh
git clone https://github.com/harshbhx/stowaway && cd stowaway
pip install -e pipeline
stowaway verify      # 16 checks: every published hash, every capsule sealed, the registered test re-run in Relate
```

**Query the committed graph** with the Relate CLI (1.5.0):

```sh
curl -sSfL https://relatedb.ai/install.sh | bash
git clone https://github.com/harshbhx/stowaway && cd stowaway

# Spain's insect watch list as of 2000 (top: Aedes albopictus, the Asian tiger mosquito; first recorded in Spain in 2004)
relate -d data/stowaway.rl --param place=80 --param asOf=2000 --param limit=10 --param group=insects --param fine=null \
  "$(cat queries/watchlist.cypher)"

# find a species by common name, then ask where it goes next
relate -d data/stowaway.rl --param text='tiger AND mosquito' --param limit=3 "$(cat queries/search_species.cypher)"

# a sealed capsule knows nothing after its year
relate -d data/capsules/2000.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"
```

**Give your agent STOWAWAY's tools** over MCP (Node 20+): `pnpm install && pnpm build:mcp`, then add `node apps/web/dist-mcp/main.js` to your client (see [Ask the agent](#ask-the-agent)). Options: `--graph-dir DIR`, `--shortlist FILE` (or `STOWAWAY_SHORTLIST`; default `~/.stowaway/shortlist.json`), `--help`.

**Give an agent a sealed past graph** over Relate's own MCP server. The config is in [`agent/mcp.json`](agent/mcp.json) and the brief in [`agent/PROMPT.md`](agent/PROMPT.md):

```sh
relate serve --mcp stdio --database data/capsules/2000.rl --read-only
```

**Run the site and docs locally** (Node 20+, pnpm):

```sh
pnpm install
pnpm dev          # site on http://localhost:5173
pnpm dev:docs     # docs on http://localhost:3001/docs
pnpm test         # the browser graph answers exactly like data/stowaway.rl; theme contrast
pnpm build        # site + docs in apps/web/dist
pnpm --filter @stowaway/web e2e   # every page in a real browser, with axe
```

`pnpm dev` also serves `/api/claude`, from the same code as the live site, with `ANTHROPIC_API_KEY` from your environment if it is set; `STOWAWAY_SITE_KEY=0` turns it off. `vite preview`, which the browser tests use, only uses a key with `STOWAWAY_SITE_KEY=1`, so the tests never spend a real key.

**Rebuild everything from the source data** (Python 3.10+, the Relate CLI on your PATH):

```sh
pip install -e "pipeline[dev]"
stowaway all            # download (checksums checked), build stores, run the back-test, export for the browser
stowaway robustness     # the stress tests
pytest pipeline/tests
```

## Where the data lives

The persistent store is one file in this repository, committed as built, so you can open it without building anything:

| Path | What it holds |
| --- | --- |
| [`data/stowaway.rl`](data) | The Relate store, a single file (7.6 MB): 26,596 nodes and 349,131 relationships, every first record to 2023, the learned routes for 1980, 1990, 2000, 2010 and today, and the GBIF evidence |
| [`data/capsules/1980.rl`, `1990.rl`, `2000.rl`, `2010.rl`](data/capsules) | Four sealed single-file stores, each holding records up to its year and nothing after it; open them with `--read-only` |
| [`data/BUILD.json`](data/BUILD.json) | The node and relationship counts and the SHA-256 of every store, which `stowaway verify` checks |
| [`apps/web/public/graph/`](apps/web/public/graph) | The export the website loads; your browser rebuilds the same graph from it in Relate's WebAssembly build and keeps it in the tab's private storage (OPFS) for the next visit |

Look at the graph with the Relate CLI from a fresh clone:

```sh
relate -d data/stowaway.rl --read-only "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS nodes ORDER BY nodes DESC"
relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r) AS rel, count(*) AS n ORDER BY n DESC"
```

## What's in this repository

| Path | What |
| --- | --- |
| [`data/stowaway.rl`](data) | The full graph: every record to 2023, routes for 1980, 1990, 2000, 2010 and today, GBIF evidence |
| [`data/capsules/<year>.rl`](data/capsules) | Sealed capsules for 1980, 1990, 2000 and 2010 |
| [`data/gbif/`](data/gbif) | Cached GBIF occurrence counts by country, and common names |
| [`data/BUILD.json`](data/BUILD.json) | Counts and SHA-256 of every store |
| [`queries/`](queries) | Every Cypher query, shared by the site, the CLI, the tests and the agent |
| [`pipeline/`](pipeline) | Download, clean, load, learn, back-test, stress-test and export (Python) |
| [`apps/web/`](apps/web) | The live site (React, Vite, Astryx, Relate WASM in a worker) |
| [`apps/web/worker/`](apps/web/worker), [`wrangler.jsonc`](wrangler.jsonc) | The site's one server route, `/api/claude`: Claude on the site's key, with the site's own prompt and tools (`agent-spec.json`, generated from the agent's source) |
| [`apps/web/src/agent/`](apps/web/src/agent), [`apps/web/src/mcp/`](apps/web/src/mcp) | The agent's tools, the built-in planner, the Claude loop, and the MCP server |
| [`apps/docs/`](apps/docs) | The docs site (Fumadocs, Next.js) |
| [`agent/`](agent) | MCP configs (STOWAWAY's server, Relate's on a capsule) and the blind forecasting brief |
| [`results/`](results) | The back-test, the stress tests, the exploratory checks and the sealed forecasts |
| [`brand/`](brand) | The animated mark, wordmark, social card, fonts and the script that builds them |
| [`apps/web/public/og/`](apps/web/public/og) | One share card per place, drawn from the sealed forecast (`pnpm --filter @stowaway/web cards`); the static `/s/<place>` pages that show them are written at build time |
| [`video/`](video) | The first demo film, made in code from recordings of the real site ([how](video/README.md)). The submitted film (D48) is made outside this repo |
| [`docs/`](docs) | Requirements, pre-registration, decisions, research log, red team, issues, upstream notes |
| [`.devcontainer/`](.devcontainer) | The GitHub Codespaces container: Python, the Relate CLI, Node and pnpm, set up as CI sets them up |

## How it was built and checked

| | |
| --- | --- |
| Tests | **31** pipeline tests (including `stowaway verify`), **126** unit tests (browser-graph parity, the agent's tools and planner on the real graph, the agent's trail and its constraints, the MCP server through an MCP client, colour contrast, the share pages against the sealed forecast), **64** browser tests (every page in a real browser checked with axe in both colour modes, phone widths, the main flows, Claude's tool loop against a stubbed API, the trail read back after a reload, a visit that leaves mid-build, and shared links), all run in CI |
| [`docs/PREREG.md`](docs/PREREG.md) | The test, written down and hashed before it ran. Never edited since |
| [`docs/PRD.md`](docs/PRD.md) | The problem, users, requirements and their status |
| [`docs/REDTEAM.md`](docs/REDTEAM.md) | Ten rounds of attacking our own entry, from the science to the design to Relate itself to an end-to-end product audit: 93 findings, each fixed with a check, accepted as a limit, or still open |
| [`docs/RESEARCH.md`](docs/RESEARCH.md) | Sources and 22 experiments, including the ideas that failed |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | 52 decisions, each with what was turned down |
| [Research it builds on](https://stowaway.byharsh.cv/docs/research) | Hubs, bridgeheads, emerging species: what the literature says and where STOWAWAY agrees or falls short |
| [`docs/issues/`](docs/issues) | One file per feature or fix; each became an issue and a pull request |
| [`DESIGN.md`](DESIGN.md), [`brand/`](brand) | The design system (version 4.2, "Night watch, with Pip", built on Astryx), the animated mark and the brand kit |

## Statement of tools used

- **Relate 1.5.0** (Neo4j): the CLI, `relate-db` for Python, `@relate/relate-wasm` in the browser, and its MCP server. The features used are listed [above](#how-it-uses-relate).
- **Data:** FirstRecords v4.0, Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. GBIF.org (December 2026), occurrence counts by country and vernacular names, [gbif.org](https://www.gbif.org). Map: Natural Earth (public domain).
- **AI in the product (optional):** the Ask page and Ask Pip can use Anthropic's Claude (Messages API with tool use; Sonnet 5.5 by default on the Ask page), on the site's own key through one Worker route, or with the visitor's own API key. The built-in planner, the word list and every other feature use no model.
- **Third-party software:** the MCP TypeScript SDK, pandas, numpy, React, React Router, Vite, Vitest, Playwright, axe-core, Astryx (Meta's open-source design system), StyleX, Motion, Fumadocs, Next.js, Tailwind CSS, fontTools; motion patterns rewritten from React Bits and beUI (see [DESIGN.md](DESIGN.md), section 6); fonts Inter and Geist Mono (SIL OFL); design references read through getdesign.md (Linear, Vercel, Raycast).
- **The demo film:** Remotion, from recordings of the live site; scenes built from bought getdesign.md HyperFrames video templates, filled with STOWAWAY's own tools, numbers and results and labelled as illustrations; voices from Sarvam's Bulbul v4; music written in code ([D48](docs/DECISIONS.md)).
- **AI tools:** the code, docs, brand and design were written with AI coding assistance (Claude), directed and reviewed by Harsh Bhanushali. The product calls Claude only when a visitor asks Claude on the Ask page or in Ask Pip.

## Cite, licence and credits

If you use STOWAWAY or its sealed forecasts, cite it with [`CITATION.cff`](CITATION.cff) (GitHub's "Cite this repository" button), and cite FirstRecords for the data.

Code: MIT. The stores in `data/` are adapted from FirstRecords and shared under CC BY 4.0; please credit the dataset's authors. The STOWAWAY name and logo are not covered by the MIT licence.

Thanks to the FirstRecords team for an open, carefully dated record of where species turned up, to GBIF and everyone who records there, and to the Relate team for an engine that fits in one file.

<p align="center"><img src="brand/gif/mark.gif" width="120" alt="The mark: the stowaway ducks from the scanner, which shows it anyway"></p>
