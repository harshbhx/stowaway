<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/lockup-animated-dark.svg">
    <img src="brand/logo/lockup-animated-light.svg" alt="STOWAWAY" width="520">
  </picture>
</p>

<h3 align="center">Which foreign species could turn up in your country next?</h3>

<p align="center">A Relate graph of 79,621 first records that ranks what's coming,<br>shows the routes behind each name, explains it in plain words, and grades its own past warnings.</p>

<p align="center">
  <a href="https://stowaway.byharsh.cv"><img src="https://img.shields.io/badge/Try%20it%20live-stowaway.byharsh.cv-5E6AD2?style=for-the-badge" alt="Try it live: stowaway.byharsh.cv"></a>
  <a href="JUDGE.md"><img src="https://img.shields.io/badge/For%20judges-one%20page-8A6D1F?style=for-the-badge" alt="For judges: the one-page guide"></a>
  <a href="https://youtu.be/NsQCyk3WTo4"><img src="https://img.shields.io/badge/Watch%20the%20film-1%3A59-B23A48?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch the film (1:59)"></a>
</p>

<p align="center">
  <a href="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml"><img src="https://github.com/harshbhx/stowaway/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/harshbhx/stowaway/actions/workflows/devcontainer.yml"><img src="https://github.com/harshbhx/stowaway/actions/workflows/devcontainer.yml/badge.svg?branch=main" alt="Codespace build"></a>
  <a href="https://relatedb.ai"><img src="https://img.shields.io/badge/built%20on-Relate%201.5.0-0B1524" alt="Built on Relate 1.5.0"></a>
  <a href="docs/PREREG.md"><img src="https://img.shields.io/badge/test-pre--registered-2E7D5B" alt="Pre-registered test"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/code-MIT-555" alt="Code: MIT"></a>
  <a href="https://doi.org/10.5281/zenodo.18759840"><img src="https://img.shields.io/badge/data-CC%20BY%204.0-1F5FAE" alt="Data: CC BY 4.0"></a>
</p>

## Try it in 30 seconds

1. **Open the site:** [stowaway.byharsh.cv](https://stowaway.byharsh.cv). No install, no account, no key; the graph builds in your tab. Then open [Spain's insect list as of 2000](https://stowaway.byharsh.cv/watch?place=80&year=2000&group=insects) and press **Reveal**.
2. **Ask the graph without cloning.** One command, with [uv](https://docs.astral.sh/uv/): it downloads the sealed 2000 capsule (3.7 MB) and [`watchlist.cypher`](queries/watchlist.cypher) from this repository, opens the capsule read-only in the pinned Relate 1.5.0 (`relate-db`), and prints Spain's insect watch list as of 2000.

<!-- runnable timeout=300 -->
```sh
uvx --with relate-db==1.5.0 python -c "import relate,tempfile,urllib.request as u;g='https://raw.githubusercontent.com/harshbhx/stowaway/main/';f=tempfile.mkdtemp()+'/2000.rl';u.urlretrieve(g+'data/capsules/2000.rl',f);c=relate.connect(f,read_only=True);q=u.urlopen(g+'queries/watchlist.cypher').read().decode();print('Latest record in the 2000 capsule:',c.execute('MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS y').fetchone()['y']);[print(i,r['name'],round(r['score'],3)) for i,r in enumerate(c.execute(q,{'place':80,'asOf':2000,'group':'insects','fine':None,'limit':5}).fetchall(),1)]"
```

It prints `Latest record in the 2000 capsule: 2000`, then `1 Aedes albopictus 0.416`, `2 Apis mellifera 0.292`, `3 Cinara cupressi 0.278`, `4 Thrips palmi 0.212`, `5 Monomorium destructor 0.156`. The file holds nothing after 2000; the Asian tiger mosquito, first on the list, was first recorded in Spain in 2004. With the Relate CLI instead: `relate --load https://raw.githubusercontent.com/harshbhx/stowaway/main/data/capsules/2000.rl "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"` prints 2000 (`--load` opens the download in memory, read-only, and keeps no copy).

3. **Check the result:** `stowaway verify` re-runs the registered test in Relate from the committed files: 16 checks, no download, about a minute.

<!-- runnable timeout=900 -->
```sh
git clone https://github.com/harshbhx/stowaway && cd stowaway
python3 -m venv .venv && . .venv/bin/activate
pip install -e pipeline
stowaway verify
```

Windows (PowerShell):

<!-- runnable skip-ci="PowerShell; the Windows job of A judge's first run runs these same commands" -->
```powershell
git clone https://github.com/harshbhx/stowaway; cd stowaway
python -m venv .venv; .venv\Scripts\Activate.ps1
pip install -e pipeline
stowaway verify
```

It ends `16 of 16 checks hold. Verdict PASS, reproduced.` The full output is in [JUDGE.md](JUDGE.md#2-the-one-minute-check-stowaway-verify) and [docs/REPRODUCE.md](docs/REPRODUCE.md#verify-in-about-a-minute).

## The problem, and who it's for

**In 2004 the Asian tiger mosquito, which can carry dengue, was found in Spain for the first time. Give STOWAWAY only the records up to 2000, and it puts that mosquito first on Spain's insect watch list.**

Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)), and the cheapest place to stop one is before it settles. Plant-protection officers, port inspectors and farm advisers choose a few foreign species to watch for out of tens of thousands, and they need a list that is **short, ranked and explained**. STOWAWAY answers: *given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?* Users, and why it needs a graph: [docs/PRODUCT.md](docs/PRODUCT.md#the-problem-and-who-its-for).

## What it does

![Spain's insect list as of 2000: pressing Reveal 2001 to 2010 shows 4 of the 20 were first recorded in Spain within ten years, against 3 for each simple rule, and marks each species Arrived or Not recorded](docs/media/gif/reveal.gif)

- **A ranked watch list for any of 267 places,** today or as of 1980, 1990, 2000 or 2010, for all species or for plants, insects or the rest. Every name carries its routes: which places it is already in, how strong each route into yours is, and since when.
- **It grades itself.** On a past list, **Reveal** marks what really arrived in the next ten years, next to both simple rules. Today's lists set aside species [GBIF](https://www.gbif.org) already holds records of in that country.
- **An agent that shows its work.** Ask STOWAWAY answers with 14 tools that are Relate queries, shows every lookup with its Cypher, and keeps each lookup in the graph. It answers with no key (a built-in planner) or with Claude, and the same tools run as an MCP server.
- **For people with no science background.** Pip, a beetle who crossed the world hidden in cargo, explains each page; every page passes axe at WCAG 2.2 AA in dark and light.

Every page, more screenshots, feeds and the Darwin Core checklist: [docs/PRODUCT.md](docs/PRODUCT.md).

## How it uses Relate

Relate is the engine, not a store on the side. One single-file store, [`data/stowaway.rl`](data) (26,596 nodes, 349,131 relationships), and four sealed capsules. In full: [docs/RELATE.md](docs/RELATE.md).

```mermaid
graph LR
  T["(:Taxon)<br/>26,303 species"] -- "RECORDED_IN {year}<br/>79,621" --> A["(:Region)<br/>a place it is already in"]
  A -- "ROUTE {asOf, group, q, moved, eligible}<br/>160,200" --> B["(:Region)<br/>your place"]
  T -. "SEEN_IN {records}<br/>109,031, GBIF, full store only" .-> B
  B -- "IN" --> S["(:Subregion)<br/>12"]
  S -- "IN" --> C["(:Continent)<br/>7"]
```

- **Routes are learned in Cypher.** Four files in [`queries/learn/`](queries/learn) count, for every pair of places and each species group, how many species already in place A were first recorded in place B over the decade before, smooth small samples, and write the 40 strongest `ROUTE` edges into each place:
  ```cypher
  MATCH (a:Region)<-[ra:RECORDED_IN]-(t:Taxon {group: $group})-[rb:RECORDED_IN]->(b:Region)
  WHERE ra.year <= $before AND rb.year > $before AND rb.year <= $until
  WITH a, b, count(t) AS v
  CREATE (a)-[:MOVED {v: v}]->(b);
  ```
- **Route chains.** [`route_chains.cypher`](queries/route_chains.cypher) walks variable-length paths of up to three routes, with the capsule and group inside the pattern: `MATCH p = (b:Region {id: $place})<-[hops:ROUTE*1..2 {asOf: $asOf, group: g}]-(a:Region)`. It describes how the routes connect; it is not the forecast.
- **The forecast itself is a sum over paths.** [`watchlist.cypher`](queries/watchlist.cypher) matches every *species → place it is in → route into your place* path, filtered by year, and sums `log(1 - q)` per species. That is the whole model; the depth is in how the routes are learned and sealed.
  ```cypher
  MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
  WHERE r.year <= $asOf AND rt.group = t.group
  ```
- **Time-sliced capsules.** Each capsule is the graph cut at the end of a year, with its own routes and nothing after; the back-test and an agent that must not see the future open them read-only.
- **Relate in your browser tab.** The site has no database server: `@relate/relate-wasm` 1.5.0 runs in a web worker, and [`parity.test.ts`](apps/web/src/engine/parity.test.ts) checks it returns exactly the rows `data/stowaway.rl` returns.
- **`ToolCall` and `Answer` nodes.** Every agent lookup is written into the graph as it happens, following Relate's tool-call provenance recipe, and read back on [the agent's trail](https://stowaway.byharsh.cv/trail) ([`queries/trail/`](queries/trail)).
- **MCP.** STOWAWAY's own MCP server lends the 14 tools to Claude Desktop, Cursor or Claude Code; Relate's own MCP server serves a sealed capsule read-only. [docs/AGENT.md](docs/AGENT.md).

## Results

### With the graph, and without it

Give STOWAWAY the records up to 1990, or up to 2000, and nothing after. Each method names 100 species for each of the 30 places with the most records, and we count how many were first recorded there in the next ten years. The rules were written down and hashed before the test ran: [`docs/PREREG.md`](docs/PREREG.md), SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`.

| Hits per 100 picks, in each place's top 100 | As of 1990 | As of 2000 |
| --- | ---: | ---: |
| **Routes learned in Relate** (the graph) | **8.17** | **5.53** |
| Shuffled routes: the same strengths, pointed from random places (a graph with the wrong edges)\* | 3.96 | 2.67 |
| Neighbour rule: species already in the most places of the same world region (a flat rule, no routes) | 3.93 | 2.83 |
| Size rule: the most widespread species (a flat rule, no routes) | 3.47 | 2.07 |
| Chance | 0.44 | 0.34 |

**Result: PASS** in both years. The graph found 2.36 and 2.68 times as many real arrivals as the size rule (the bar was 1.5), and 2.08 and 1.95 times as many as the neighbour rule (the bar was 1.25). Most picks still miss: picking at random finds 0.44 and 0.34 per 100. All 75 of 75 other settings pass. <sub>\* A stress test defined after the registered one: the average of 200 shuffles.</sub>

![Hits per 100 picks as of 1990 and as of 2000. Routes learned in Relate: 8.17 and 5.53. Neighbour rule: 3.93 and 2.83. Size rule: 3.47 and 2.07. Shuffled routes: 3.96 and 2.67. Pre-registered test, passed.](docs/media/graph-vs-no-graph.png)

Today's top 20 for every place are sealed in [`results/forecasts-2023.json`](results/forecasts-2023.json), SHA-256 `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`, to be graded in the 2030s. Stress tests, ablation, official watch lists and every caveat: [docs/RESULTS.md](docs/RESULTS.md).

### An agent with the graph's tools, and without them

Exploratory. Claude Sonnet 5.5 answered 24 officer questions: **24/24** with STOWAWAY's 13 graph tools (the 14th came after the test), 15/24 with the same records as flat tables at four times the cost, 3/24 with no tools. A placebo control on 10 December gave the same tools a graph whose routes were shuffled: 0/9 on the forecast questions, 15/15 on the look-ups. We wrote the questions and the grading, and the forecast questions are graded against STOWAWAY's own ranking, so they show an agent can use the routes, not that the routes are right. [Results and caveats](results/AGENT-EVAL.md#caveats), [placebo](results/placebo-2026-12-10/AGENT-EVAL.md).

### What invasion scientists said

Seven researchers in six countries (South Africa, Germany, Belgium, Austria, Spain and India) checked the list for their own country and wrote back. The three below gave permission to be quoted or named; we promised the others we would not quote them without asking, so we don't.

Prof. Cang Hui (Mathematics, Stellenbosch University; SARChI Chair in Mathematical and Theoretical Physical Biosciences) looked at South Africa's list and wrote, quoted with his permission:

> "STOWAWAY looks a very interesting tool."

He found that only one of the species on South Africa's list, the giant clam *Tridacna gigas*, is already on South Africa's national alien list, and added: "It’s nearly impossible to validate the prediction as you will need many years to have confirmed new arrivals." That is why the forecasts are sealed now and graded later. He also gave two reasons a pick can miss without being wrong, now in [What this does not claim](docs/RESULTS.md#what-this-does-not-claim).

Dr Hanno Seebens (Ecological Informatics Group, Justus-Liebig University Giessen; co-author of FirstRecords, the dataset STOWAWAY is built on) wrote, quoted with his permission:

> "This is indeed an impressive visualisation tool."

He found that the map highlighted countries that were not real source regions; that is fixed. And he added his view, in his words: predicting routes between continents "likely requires more information than first records only", and the approach can only be judged against held-out data. We ran that check, and it supports him: in the back-test, picks whose strongest route starts on the same continent as the place were recorded there 10.0 times in 100, picks whose strongest route comes from another continent 3.8 times in 100, about what the simple neighbour rule gets. [Limits](https://stowaway.byharsh.cv/docs/limits) has the numbers.

Dr Tim Adriaens (Research Institute for Nature and Forest, INBO, Belgium), named with his permission, went through Belgium's list name by name and found several species on it already recorded in Belgium, among them the red oak *Quercus rubra*, long established there. That led to two fixes now on the live site: the GBIF check looks every species up under its accepted name ([the correction](docs/RELATE.md#the-graph-model)), and today's lists also set aside species on the country's GRIIS checklist, at his suggestion.

### Fixed in Relate

We reported seven issues, and the Relate team fixed every one on `main` (six are closed; #1449's fix, [#1511](https://github.com/relatedb/relate/pull/1511), is merged while the issue stays open). Two of the fixes credit Harsh Bhanushali as co-author. Full story: [docs/UPSTREAM.md](docs/UPSTREAM.md).

| Issue | What we found | Where it stands |
| --- | --- | --- |
| [#1227](https://github.com/relatedb/relate/issues/1227) | A forked process hangs in its first `connect` | Fixed: [#1410](https://github.com/relatedb/relate/pull/1410) merged on 8 December |
| [#1449](https://github.com/relatedb/relate/issues/1449) | `EXPLAIN` shows a POINT index seek as a label scan | Fixed on `main` by [#1511](https://github.com/relatedb/relate/pull/1511), not yet in a release |
| [#1567](https://github.com/relatedb/relate/issues/1567) | Relate 1.6 converts a 1.5.0 store on a writable open that commits nothing | Fixed on `main`: [#1592](https://github.com/relatedb/relate/pull/1592), co-author credit |
| [#1580](https://github.com/relatedb/relate/issues/1580) | `PROFILE` of a `count()` over an index seek reports 1 row | Fixed on `main`: [#1601](https://github.com/relatedb/relate/pull/1601), co-author credit |
| [#1581](https://github.com/relatedb/relate/issues/1581) | `--param` turns a too-small integer into a FLOAT | Fixed on `main`: [#1590](https://github.com/relatedb/relate/pull/1590) |
| [#437](https://github.com/relatedb/relate/issues/437), [#438](https://github.com/relatedb/relate/issues/438) | A guide's undeclared search score; `SHORTEST k` with `->+` never returning | Fixed in [#510](https://github.com/relatedb/relate/pull/510); [#401](https://github.com/relatedb/relate/pull/401) and [#439](https://github.com/relatedb/relate/pull/439) |

## For judges

| Criterion | Strongest evidence | Check it |
| --- | --- | --- |
| **Relate and connected context** (30) | Routes learned in Cypher, time-sliced capsules, route chains, Relate WASM in the tab, `ToolCall` provenance, 7 upstream fixes | The one-liner above; [the graph behind Spain's list](https://stowaway.byharsh.cv/watch?place=80&year=2000&view=graph); [docs/RELATE.md](docs/RELATE.md) |
| **Functionality** (25) | A live site, an agent with 14 tools, an MCP server; pipeline, unit and browser tests in CI | [CI](https://github.com/harshbhx/stowaway/actions/workflows/ci.yml); [Ask](https://stowaway.byharsh.cv/ask); [docs/AGENT.md](docs/AGENT.md) |
| **Usefulness** (20) | A pre-registered back-test that passed; today's lists checked against GBIF; CSV and printed briefing | `stowaway verify`; [docs/RESULTS.md](docs/RESULTS.md) |
| **Documentation** (15) | Every headline number mapped to its file and command; documented commands run in CI | [JUDGE.md](JUDGE.md); [docs/REPRODUCE.md](docs/REPRODUCE.md) |
| **Creativity** (10) | Forecasts graded like an experiment: pre-registered, sealed, hashed; Pip for newcomers | [`docs/PREREG.md`](docs/PREREG.md); [scorecard](https://stowaway.byharsh.cv/scorecard) |

## Setup and reproduce

- Python 3.10+ for `stowaway verify` (above). Node 22.6+ and pnpm for the site: `pnpm install && pnpm dev`. Tests: `pytest pipeline/tests` and `pnpm test`. Or [open a Codespace](https://codespaces.new/harshbhx/stowaway?quickstart=1).
- **Relate 1.5 and 1.6.** STOWAWAY is pinned on Relate 1.5.0. A Relate 1.6 that opened a 1.5.0 store writable used to convert it. This is solved: every documented command opens the stores read-only, `stowaway verify` detects a converted store and prints the fix, and the Relate team fixed the cause upstream ([#1592](https://github.com/relatedb/relate/pull/1592), on `main`).
- Everything else, step by step: [docs/REPRODUCE.md](docs/REPRODUCE.md).

## Model and API keys

The agent uses Anthropic's Messages API with tool use: Claude Sonnet 5.5 by default and Haiku 5.5 on the site's key, Opus 5.5 with your own key. Your own key goes from your browser straight to `api.anthropic.com`, never through the site. With no key, the built-in planner calls the same tools and answers with no model; the site, `stowaway verify`, the one-liner and the MCP server need no key. [docs/AGENT.md](docs/AGENT.md#the-agent-provider-models-and-your-own-key).

## Limits

- **Most picks miss.** At best about 8 of every 100 top picks were recorded within ten years.
- **A first record is a detection, not an arrival,** and places that survey more record more.
- **It is mostly a European result** (17 of the 30 scored places), and records after 2010 are thin.
- **It is a research tool, not advice.** Surveillance decisions belong to the agencies responsible for them.

The full list: [What this does not claim](docs/RESULTS.md#what-this-does-not-claim).

## Cite, licence and credits

Cite STOWAWAY with [`CITATION.cff`](CITATION.cff), and cite FirstRecords for the data. Code: MIT. The stores in `data/` are adapted from FirstRecords v4.0 (Seebens & Renard Truong 2026, [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840)) and shared under CC BY 4.0. GBIF.org (December 2026); map: Natural Earth. The STOWAWAY name and logo are not covered by the MIT licence. Tools used: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#statement-of-tools-used).

Built for the Relate by Neo4j Hackathon (December 2026) by [Harsh Bhanushali](https://github.com/harshbhx).
