<p align="center">
  <img src="brand/logo/lockup-dark-1200.png" alt="STOWAWAY" width="520">
</p>

<p align="center"><b>Which invasive species reaches your country next?</b><br>
A Relate graph of 79,621 first sightings that ranks what's coming, shows the routes behind each name, and grades its own past warnings.</p>

<p align="center">
  <a href="https://stowaway.byharsh.cv">Live site</a> ·
  <a href="https://stowaway.byharsh.cv/docs">Docs</a> ·
  <a href="results/RESULTS.md">Results</a> ·
  <a href="docs/PREREG.md">Pre-registration</a> ·
  <a href="DESIGN.md">Design system</a>
</p>

![The landing page: Spain's insect watch list as of 2000, with the Asian tiger mosquito stamped ARRIVED 2004](docs/media/landing.png)

**Result: PASS.** In a test written down before it ran, the graph's watch lists put 2.4 times (1990) and 2.7 times (2000) as many real arrivals in their top 100 as the "most widespread species" rule, and about 2 times as many as the "already in your neighbours" rule. Most picks still miss, and the site shows the misses. [Read the results](results/RESULTS.md).

## Use case

Plant-protection officers, port inspectors and farm advisers choose, every season, which few foreign species to watch for. Invasive species cost the world more than $423 billion in 2019 ([IPBES 2023](https://www.ipbes.net/ias)). A useful watch list is short, ranked and explained.

STOWAWAY answers: **given everything recorded up to a year, which foreign species are most likely to be recorded in this place in the next ten years, and why?**

The relationships that matter form a three-step, time-ordered path:

```
(species) -[RECORDED_IN, by year T]-> (place it's already in) -[ROUTE learned from the decade before T]-> (your place)
```

A route from place A to place B is how often species that were in A turned up next in B during the last ten years. A species scores high when it already sits in places with strong routes into yours. A flat "where is this species" table can't see this; you need the hop through the places and the time on every edge.

**Who benefits:** biosecurity and plant-protection officers (a shortlist with reasons), farm advisers (what's one step away, in plain words), students and researchers (an open graph and an honest back-test), and AI agents (grounded answers from a sealed graph over MCP).

![Watch list with Reveal: 4 of the top 20 arrived, against 3 for each simple rule](docs/media/watch-reveal.png)

## How it uses Relate

- **Mode: single file.** `data/stowaway.rl` (6 MB, 26,595 nodes, 240,100 relationships), plus four sealed capsules in `data/capsules/` (3 to 4 MB each).
- **Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule can be handed to an agent as one read-only file that holds nothing after its year. The website runs Relate's WebAssembly build, which can't open a `.rl` bundle, so it rebuilds the same graph from an export of this file. A test checks the two answer identically.
- **What the graph models:**

| | |
| --- | --- |
| `(:Taxon)` 26,303 | species, with group (plants, insects, other), taxonomy and a 24-number spread vector |
| `(:Region)` 267 | countries, islands and large regions, with a point location |
| `(:Subregion)` 12, `(:Continent)` 7 | the world regions the neighbour rule and native flag use |
| `(:Capsule)` 5, `(:Meta)` 1 | which years exist, what they're for, and where the data came from |
| `-[:RECORDED_IN {year}]->` 79,621 | species first recorded in a place |
| `-[:ROUTE {asOf, group, q, moved, eligible}]->` 160,200 | the 40 strongest routes into each place, per group and capsule |

**Relate features doing real work:**

| Feature | Where |
| --- | --- |
| Route learning in Cypher: counts, smoothing and top-40 pruning | [`queries/learn/`](queries/learn): each sealed capsule learns from its own records |
| Multi-hop, year-filtered Cypher with `NOT EXISTS` subqueries | [`queries/watchlist.cypher`](queries/watchlist.cypher): the watch list, shared by site, CLI, test and agents |
| Single-file bundles, `relate clone` to compact them, read-only opens | [`pipeline/stowaway/store.py`](pipeline/stowaway/store.py) |
| Sealed capsules: the graph cut at a year | [`data/capsules/`](data/capsules) |
| Full-text indexes | [`search_species.cypher`](queries/search_species.cypher), [`search_place.cypher`](queries/search_place.cypher) |
| Vector index and `SEARCH` | [`spreads_like.cypher`](queries/spreads_like.cypher) |
| Point index and `point.distance` | [`near_border.cypher`](queries/near_border.cypher) |
| A write, re-score and delete inside one statement (one transaction) | [`whatif.cypher`](queries/whatif.cypher) |
| WebAssembly in a dedicated worker, kept in browser storage (OPFS) | [`apps/web/src/engine/`](apps/web/src/engine) |
| MCP server: read-only on a capsule, writable on a shared forecast ledger | [`agent/`](agent) |
| Agent skill, HTTP and Bolt servers | [docs: CLI recipes](https://stowaway.byharsh.cv/docs/cli) |

**What Relate doesn't do here:** pandas cleans the raw CSV before loading. Everything after that, learning the routes and ranking species, is Cypher running in Relate. A numpy twin exists only as a cross-check and for AUC; it learns the same routes and agrees on 100% of every top 100.

## Setup and run

**Fastest:** open the [live site](https://stowaway.byharsh.cv). Nothing to install, no account, no key; the graph runs in your tab.

**Query the committed file** with the Relate CLI (1.5.0):

```sh
curl -sSfL https://relatedb.ai/install.sh | bash
git clone https://github.com/harshbhx/stowaway && cd stowaway

# Spain's insect watch list as of 2000 (top: Aedes albopictus, the Asian tiger mosquito; first recorded in Spain in 2004)
relate -d data/stowaway.rl --param place=80 --param asOf=2000 --param limit=10 --param group=insects --param fine=null \
  "$(cat queries/watchlist.cypher)"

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
pnpm test         # browser graph answers exactly like data/stowaway.rl
pnpm build        # site + docs in apps/web/dist
```

**Rebuild everything from the source data** (Python 3.10+, the Relate CLI on your PATH):

```sh
pip install -e "pipeline[dev]"
stowaway all            # download (checksums checked), build stores, run the back-test, export for the browser
pytest pipeline/tests
```

## Where the data lives

| Path | What |
| --- | --- |
| `data/stowaway.rl` | The full graph: every record to 2023, routes for 1980, 1990, 2000, 2010 and today |
| `data/capsules/<year>.rl` | Sealed capsules for 1980, 1990, 2000 and 2010 |
| `data/BUILD.json` | Counts and SHA-256 of every store |
| `apps/web/public/graph/` | The export the website rebuilds the graph from |
| `results/scorecard.json`, `results/RESULTS.md` | The back-test |
| `queries/*.cypher` | Every query |

## Results

Hits per 100 picks in each place's top 100, averaged over the 30 places with the most records up to that year:

| As of | Graph, in Relate | Size rule | Neighbour rule | Chance |
| --- | --- | --- | --- | --- |
| 1990 (test) | **8.17** | 3.47 | 3.93 | 0.44 |
| 2000 (test) | **5.53** | 2.07 | 2.83 | 0.34 |

Pass rule, fixed in advance: at least 1.5 times the size rule and 1.25 times the neighbour rule in both years. [`docs/PREREG.md`](docs/PREREG.md) SHA-256: `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`.

**Sealed forecasts.** [`results/forecasts-2023.json`](results/forecasts-2023.json) holds Today's top 20 for every place and group, for 2024 to 2033. SHA-256: `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`. [How to check and grade it](results/FORECASTS.md).

Read with care: within one species group the gain is smaller; over the whole list the neighbour rule ranks about as well; some settings came from a prototype that had seen every year (PREREG.md says which). See [Limits](https://stowaway.byharsh.cv/docs/limits).

## Statement of tools used

- **Relate 1.5.0** (Neo4j): the CLI, `relate-db` for Python, `@relate/relate-wasm` in the browser, and its MCP server. Features used are listed above.
- **Data:** FirstRecords v4.0, Seebens & Renard Truong (2026), [doi:10.5281/zenodo.18759840](https://doi.org/10.5281/zenodo.18759840), CC BY 4.0. Map: Natural Earth (public domain).
- **Third-party software:** pandas, numpy, React, React Router, Vite, Vitest, Fumadocs, Next.js, Tailwind CSS, fontTools; fonts Space Grotesk and IBM Plex Mono (SIL OFL).
- **AI tools:** the code, docs, brand and design were written with Claude (Anthropic) through Claude Code, directed and reviewed by Harsh Bhanushali. The product itself makes no AI calls.

## Licence

Code: MIT. The stores in `data/` are adapted from FirstRecords and shared under CC BY 4.0; please credit the dataset's authors. The STOWAWAY name and logo are not covered by the MIT licence.

<p align="center"><img src="brand/gif/mark-peek.gif" width="96" alt=""></p>
