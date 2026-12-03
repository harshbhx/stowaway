<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/lockup-animated-dark.svg">
    <img src="brand/logo/lockup-animated-light.svg" alt="STOWAWAY" width="520">
  </picture>
</p>

<p align="center"><b>Which invasive species reaches your country next?</b><br>
A Relate graph of 79,621 first sightings that ranks what's coming, shows the routes behind each name, and grades its own past warnings.</p>

<p align="center">
  <a href="https://stowaway.byharsh.cv">Live site</a> ·
  <a href="https://stowaway.byharsh.cv/docs">Docs</a> ·
  <a href="results/RESULTS.md">Results</a> ·
  <a href="results/ROBUSTNESS.md">Stress tests</a> ·
  <a href="docs/PREREG.md">Pre-registration</a> ·
  <a href="results/FORECASTS.md">Sealed forecasts</a> ·
  <a href="DESIGN.md">Design system</a>
</p>

![The landing page: containers on the quay carry the numbers, and under them Spain's arrivals board as of 2000, with the Asian tiger mosquito stamped ARRIVED 2004](docs/media/landing.png)

**Result: PASS.** In a test written down before it ran, the graph's watch lists put 2.4 times (1990) and 2.7 times (2000) as many real arrivals in their top 100 as the "most widespread species" rule, and about 2 times as many as the "already in your neighbours" rule. Then we tried to break it: it passes at 75 other settings, and routes pointed from random places fall to the level of the simple rules. Most picks still miss, and the site shows the misses. [Results](results/RESULTS.md) · [Stress tests](results/ROBUSTNESS.md)

## Use case

Plant-protection officers, port inspectors and farm advisers choose, every season, which few foreign species to watch for. Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)). A useful watch list is short, ranked and explained.

STOWAWAY answers: **given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?**

The relationships that matter form a three-step, time-ordered path:

```
(species) -[RECORDED_IN, by year T]-> (place it's already in) -[ROUTE learned from the decade before T]-> (your place)
```

A route from place A to place B is how often species that were in A turned up next in B during the last ten years. A species scores high when it already sits in places with strong routes into yours. A flat "where is this species" table can't see this; you need the hop through the places and the time on every edge.

**Who benefits:** biosecurity and plant-protection officers (a shortlist with reasons, as CSV), farm advisers (what's one step away, in plain words), students and researchers (an open graph and an honest back-test), and AI agents (grounded answers from a sealed graph over MCP).

![The Relate graph behind Spain's insect board: species, the places they are recorded in, and the routes into Spain](docs/media/graph.png)

![How a species reaches the board: the Asian tiger mosquito already sits on five of the insect routes into Spain](docs/media/story.png)

![Watch list with Reveal: 4 of the top 20 arrived, against 3 for each simple rule](docs/media/watch-reveal.png)

**What you can do on the site**

| | |
| --- | --- |
| [Watch list](https://stowaway.byharsh.cv/watch) | Pick a place, a year and a group. Press Reveal to see what really arrived, next to both simple rules. Download it as CSV or copy a link. |
| [Today, checked against GBIF](https://stowaway.byharsh.cv/watch?place=67&year=2023&group=all) | Today's lists set aside species GBIF already holds records of in that country, and show the count. |
| [Species](https://stowaway.byharsh.cv/species) | Search by scientific or common name and see where one species is likely to turn up next. (The weaker view; the page says so.) |
| [Routes](https://stowaway.byharsh.cv/routes) | Where a place's new species come from, and what is already within 800 km. |
| [Scorecard](https://stowaway.byharsh.cv/scorecard) | The registered test, the stress tests, where it fails, and the sealed forecasts. |
| [Engine](https://stowaway.byharsh.cv/engine) | Every query, runnable, and a Cypher console on the graph in your tab. |

![Germany's list today: species GBIF already holds records of are set aside, and the American grapevine leafhopper tops what is left](docs/media/today-gbif.png)

## How it uses Relate

- **Mode: single file.** `data/stowaway.rl` (7.6 MB, 26,596 nodes, 349,131 relationships), plus four sealed capsules in `data/capsules/` (3 to 4 MB each).
- **Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule can be handed to an agent as one read-only file that holds nothing after its year. The website runs Relate's WebAssembly build, which can't open a `.rl` bundle, so it rebuilds the same graph from an export of this file. A test checks the two answer identically.
- **The model is Cypher.** Relate learns the routes ([`queries/learn/`](queries/learn)) and ranks the species ([`queries/watchlist.cypher`](queries/watchlist.cypher)). Each sealed capsule learns from its own records only.
- **What the graph models:**

| | |
| --- | --- |
| `(:Taxon)` 26,303 | species, with group, taxonomy, a common name where GBIF has one, and a 24-number spread vector |
| `(:Region)` 267 | countries, islands and large regions, with a point location |
| `(:Subregion)` 12, `(:Continent)` 7 | the world regions the neighbour rule and native flag use |
| `(:Capsule)` 5, `(:Meta)` 1, `(:Evidence)` 1 | which years exist, where the data came from, and when GBIF was asked |
| `-[:RECORDED_IN {year}]->` 79,621 | species first recorded in a place |
| `-[:ROUTE {asOf, group, q, moved, eligible}]->` 160,200 | the 40 strongest routes into each place, per group and capsule, learned in Relate |
| `-[:SEEN_IN {records}]->` 109,031 | GBIF already holds occurrence records of this species in this country (full store only) |

**Relate features doing real work:**

| Feature | Where |
| --- | --- |
| Route learning in Cypher: counts, smoothing and top-40 pruning | [`queries/learn/`](queries/learn): each sealed capsule learns from its own records |
| Multi-hop, year-filtered Cypher with `NOT EXISTS` subqueries | [`watchlist.cypher`](queries/watchlist.cypher), [`where_next.cypher`](queries/where_next.cypher): shared by site, CLI, tests and agents |
| Single-file bundles, `relate clone` to compact them, read-only opens | [`pipeline/stowaway/store.py`](pipeline/stowaway/store.py) |
| Sealed capsules: the graph cut at a year | [`data/capsules/`](data/capsules) |
| Full-text indexes over scientific and common names | [`search_species.cypher`](queries/search_species.cypher), [`search_place.cypher`](queries/search_place.cypher) |
| Vector index and `SEARCH` | [`spreads_like.cypher`](queries/spreads_like.cypher) |
| Point index and `point.distance` | [`near_border.cypher`](queries/near_border.cypher) |
| A write, re-score and delete inside one statement (one transaction) | [`whatif.cypher`](queries/whatif.cypher) |
| WebAssembly in a dedicated worker, kept in browser storage (OPFS) | [`apps/web/src/engine/`](apps/web/src/engine) |
| MCP server: read-only on a capsule, writable on a shared forecast ledger | [`agent/`](agent) |
| Agent skill, HTTP and Bolt servers | [docs: CLI recipes](https://stowaway.byharsh.cv/docs/cli) |

**What Relate doesn't do here:** pandas cleans the raw CSV before loading, and GBIF's counts arrive as a CSV. Everything after that, learning the routes and ranking species, is Cypher running in Relate. A numpy twin exists only as a cross-check and for the stress tests; it learns the same routes and agrees on 100% of every top 100.

## Setup and run

**Fastest:** open the [live site](https://stowaway.byharsh.cv). Nothing to install, no account, no key; the graph runs in your tab and nothing leaves it.

**Query the committed file** with the Relate CLI (1.5.0):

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

**Give an agent the graph** over MCP: config in [`agent/mcp.json`](agent/mcp.json), brief in [`agent/PROMPT.md`](agent/PROMPT.md).

```sh
relate serve --mcp stdio --database data/capsules/2000.rl --read-only
```

**Run the site and docs locally** (Node 20+, pnpm):

```sh
pnpm install
pnpm dev          # site on http://localhost:5173
pnpm dev:docs     # docs on http://localhost:3001/docs
pnpm test         # browser graph answers exactly like data/stowaway.rl; theme contrast
pnpm build        # site + docs in apps/web/dist
pnpm --filter @stowaway/web e2e   # every page in a real browser, with axe
```

**Rebuild everything from the source data** (Python 3.10+, the Relate CLI on your PATH):

```sh
pip install -e "pipeline[dev]"
stowaway all            # download (checksums checked), build stores, run the back-test, export for the browser
stowaway robustness     # the stress tests
pytest pipeline/tests
```

## Where the data lives

| Path | What |
| --- | --- |
| `data/stowaway.rl` | The full graph: every record to 2023, routes for 1980, 1990, 2000, 2010 and today, GBIF evidence |
| `data/capsules/<year>.rl` | Sealed capsules for 1980, 1990, 2000 and 2010 |
| `data/gbif/` | Cached GBIF occurrence counts by country and common names |
| `data/BUILD.json` | Counts and SHA-256 of every store |
| `apps/web/public/graph/` | The export the website rebuilds the graph from |
| `results/` | The back-test, the stress tests and the sealed forecasts |
| `queries/*.cypher`, `queries/learn/*.cypher` | Every query |

## Results

Hits per 100 picks in each place's top 100, averaged over the 30 places with the most records up to that year:

| As of | Graph, in Relate | Size rule | Neighbour rule | Chance |
| --- | --- | --- | --- | --- |
| 1990 (test) | **8.17** | 3.47 | 3.93 | 0.44 |
| 2000 (test) | **5.53** | 2.07 | 2.83 | 0.34 |

Pass rule, fixed in advance: at least 1.5 times the size rule and 1.25 times the neighbour rule in both years. [`docs/PREREG.md`](docs/PREREG.md) SHA-256: `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`.

**Stress tests** (defined afterwards, so exploratory; [`results/ROBUSTNESS.md`](results/ROBUSTNESS.md)):

| Question | Answer |
| --- | --- |
| Does the pass depend on the settings carried over from a prototype? | No: 75 of 75 other settings pass. Worst margins 1.79 and 1.45 against bars of 1.5 and 1.25 |
| How uncertain are the ratios? | Graph ÷ size rule: 1.78 to 3.10 (1990), 1.83 to 4.40 (2000), 95% intervals over places |
| Would any routes do? | No: routes pointed from random places score 3.96 and 2.67, the level of the simple rules |
| Only the 30 best-recorded places? | No: over every place with enough arrivals the ratios are 2.10 and 1.65 (1990), 2.54 and 1.64 (2000) |
| Where does it fail? | 17 of the 30 scored places are in Europe. In the two African places the graph loses to a simple rule |

![Stress tests on the scorecard: 75 of 75 settings pass, shuffled routes fall to baseline level](docs/media/stress-tests.png)

**Sealed forecasts.** [`results/forecasts-2023.json`](results/forecasts-2023.json) holds Today's top 20 for every place and group, for 2024 to 2033. SHA-256: `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`. It can't be graded before the mid-2030s; the point is that it can't be changed. [How to check and grade it](results/FORECASTS.md).

Read with care: most picks miss; within one species group the gain is smaller; over the whole list the neighbour rule ranks about as well; a first record is a detection, not an arrival. See [Limits](https://stowaway.byharsh.cv/docs/limits).

## How it was built and checked

| | |
| --- | --- |
| [`docs/PRD.md`](docs/PRD.md) | The problem, users, requirements and their status |
| [Research it builds on](https://stowaway.byharsh.cv/docs/research) | Hubs, bridgeheads, emerging species: what the literature says and where STOWAWAY agrees or falls short |
| [`docs/upstream/`](docs/upstream) | A bug we found in Relate (a forked process hangs opening a store), its cause, a workaround and a tested fix, filed as [relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227) |
| [`docs/REDTEAM.md`](docs/REDTEAM.md) | Three rounds of attacking our own entry, the third against its design: 47 findings, each fixed with a check, accepted as a limit, or still open |
| [`docs/RESEARCH.md`](docs/RESEARCH.md), [`docs/DECISIONS.md`](docs/DECISIONS.md) | Sources, twelve experiments including the ideas that failed, and fifteen decisions with what was turned down |
| [`docs/issues/`](docs/issues) | One file per feature; each became an issue and a pull request |
| [`DESIGN.md`](DESIGN.md), [`brand/`](brand) | The design system (version 3, "the port of entry"), the animated mark and the brand kit |
| Tests | 30 pipeline tests, 70 browser-graph, contrast and paint tests, 27 end-to-end and accessibility tests |

## Statement of tools used

- **Relate 1.5.0** (Neo4j): the CLI, `relate-db` for Python, `@relate/relate-wasm` in the browser, and its MCP server. Features used are listed above.
- **Data:** FirstRecords v4.0, Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. GBIF.org (December 2026), occurrence counts by country and vernacular names, [gbif.org](https://www.gbif.org). Map: Natural Earth (public domain).
- **Third-party software:** pandas, numpy, React, React Router, Vite, Vitest, Playwright, axe-core, Astryx (Meta's open-source design system), StyleX, Motion, Fumadocs, Next.js, Tailwind CSS, fontTools; motion patterns rewritten from React Bits and beUI (see DESIGN.md, section 6); fonts Overpass and Atkinson Hyperlegible Next and Mono (SIL OFL).
- **AI tools:** the code, docs, brand and design were written with AI coding assistance, directed and reviewed by Harsh Bhanushali. The product itself makes no model calls.

## Licence

Code: MIT. The stores in `data/` are adapted from FirstRecords and shared under CC BY 4.0; please credit the dataset's authors. The STOWAWAY name and logo are not covered by the MIT licence.

<p align="center"><img src="brand/gif/mark.gif" width="120" alt="The mark: the stowaway ducks from the scanner, which shows it anyway"></p>
