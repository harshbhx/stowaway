# How STOWAWAY uses Relate, in full

The README's Relate sections in full: the store, the graph model, how the routes are learned, every query, Relate in the browser, the sealed capsules, every Relate feature in use, the versions tested and what Relate does not do here. The agent's tools and its trail in the graph are in [AGENT.md](AGENT.md); what we reported to Relate is in [UPSTREAM.md](UPSTREAM.md). [Back to the README](../README.md).

Relate is the engine here, not a store on the side. Relate learns the routes in Cypher, ranks the species in Cypher, runs the same graph in your browser tab, answers every agent tool, and keeps the agent's own lookups as nodes in the graph. Each claim below links to the file that shows it.

## Mode: single file, and why

**Mode: single file.** [`data/stowaway.rl`](../data) is one Relate bundle: 7.6 MB, 26,596 nodes, 349,131 relationships. Four sealed capsules sit beside it in [`data/capsules/`](../data/capsules), 3 to 4 MB each.

**Why this mode:** judges, agents and the CLI open the exact file the results came from; it lives in git; and a capsule can be handed to an agent as one read-only file that holds nothing after its year. Each store is written, then compacted with `relate clone` (about 80 MB to 7.6 MB, [`store.py`](../pipeline/stowaway/store.py)). Relate's WebAssembly build can't open a `.rl` bundle, so the website rebuilds the same graph from an export of this file, and a test checks that the two answer identically ([D3, D4](DECISIONS.md)).

## Where the data lives

The store is committed as built, so you can open it without building anything: `data/stowaway.rl`, four sealed capsules in `data/capsules/`, and `data/BUILD.json` with every count and hash.

The persistent store is committed as built, so you can open it without building anything:

| Path | What it holds |
| --- | --- |
| [`data/stowaway.rl`](../data) | The Relate store, a single file (7.6 MB): every first record to 2023, the learned routes for 1980, 1990, 2000, 2010 and today, and the GBIF evidence |
| [`data/capsules/1980.rl`, `1990.rl`, `2000.rl`, `2010.rl`](../data/capsules) | Four sealed single-file stores, each holding records up to its year and nothing after it; open them with `--read-only` |
| [`data/BUILD.json`](../data/BUILD.json) | The node and relationship counts and the SHA-256 of every store, which `stowaway verify` checks |
| [`data/gbif/`](../data/gbif) | Cached GBIF occurrence counts by country, and common names, so a rebuild needs no network |
| [`apps/web/public/graph/`](../apps/web/public/graph) | The export the website loads; your browser rebuilds the same graph from it in Relate's WebAssembly build and keeps it in the tab's private storage (OPFS) for the next visit. Relate 1.6.0's WebAssembly build can't open a `.rl` file directly; the Relate team has landed `RelateDb.openBundle` for the next release ([relatedb/relate#1382](https://github.com/relatedb/relate/issues/1382), where we added this project as a use case), which would let the browser open `data/stowaway.rl` itself |

<!-- runnable -->
```sh
relate -d data/stowaway.rl --read-only "MATCH (n) RETURN labels(n)[0] AS label, count(*) AS nodes ORDER BY nodes DESC"
relate -d data/stowaway.rl --read-only "MATCH ()-[r]->() RETURN type(r) AS rel, count(*) AS n ORDER BY n DESC"
```

## The graph model

```mermaid
graph LR
  T["(:Taxon)<br/>26,303 species"] -- "RECORDED_IN {year}<br/>79,621" --> A["(:Region)<br/>a place it is already in"]
  A -- "ROUTE {asOf, group, q, moved, eligible}<br/>160,200" --> B["(:Region)<br/>your place"]
  T -. "SEEN_IN {records}<br/>109,031, GBIF, full store only" .-> B
  B -- "IN" --> S["(:Subregion)<br/>12"]
  S -- "IN" --> C["(:Continent)<br/>7"]
```

| | |
| --- | --- |
| `(:Taxon)` 26,303 | species, with group, taxonomy, a common name where GBIF has one (4,986 of them), and a 24-number spread vector |
| `(:Region)` 267 | countries, islands and large regions, with a point location |
| `(:Subregion)` 12, `(:Continent)` 7 | the world regions the neighbour rule and the native flag use |
| `(:Capsule)` 5, `(:Meta)` 1, `(:Evidence)` 1 | which years exist, where the data came from, and when GBIF was asked |
| `-[:RECORDED_IN {year, confidence}]->` 79,621 | a species first recorded in a place |
| `-[:ROUTE {asOf, group, q, moved, eligible}]->` 160,200 | the 40 strongest routes into each place, per group (3) and capsule (5), learned in Relate: 40 × 3 × 267 × 5 |
| `-[:SEEN_IN {records}]->` 109,031 | GBIF already holds occurrence records of this species in this country (full store only) |
| `-[:IN]->` 279 | a place in its world region, and a region in its continent |

**Correction (9 December 2026).** The GBIF key stored for a species (`Taxon.gbif`, from FirstRecords) is sometimes a synonym's key, and GBIF holds almost no occurrence records under a synonym key. Example: *Quercus rubra* is stored as "Quercus borealis" (key 9231809): 0 records in Belgium under that key, 39,017 under the accepted key 2880539. So some species GBIF already holds plenty of records of were not set aside. As of 9 December 2026 the live lists are corrected: `stowaway gbif-accepted` resolves each of the 4,697 checked species' key to its accepted key (638 were synonyms) and re-asks GBIF for the country counts of those keys. 15,575 (species, country) pairs, 607 species, now count as already recorded at the same threshold of 10 records. The result is the committed [`results/gbif-accepted.json`](../results/gbif-accepted.json); Today's lists, the agent's tools, the CSV and the export apply it on top of `SEEN_IN`. `data/stowaway.rl` and its hashes are unchanged. The sealed 2023 forecast is hashed and was not changed: it still lists these species as they were, so a later "hit" on one of them should be read with that in mind.

**A second check (suggested by Tim Adriaens).** Today's lists also set aside a species that is on the country's GRIIS checklist of introduced species (published on GBIF by ISSG), because a checklist can hold species GBIF has no record of. `stowaway griis` maps 232 of the 307 checklists to our places and writes [`results/griis.json`](../results/griis.json): 48,888 (species, place) pairs among the species that can be on a Today list, 19,775 of them not already set aside by GBIF. The sealed forecast is unchanged. See [Data](https://stowaway.byharsh.cv/docs/data).

Sealed capsules hold `RECORDED_IN` up to their year and their own `ROUTE`s only: no `SEEN_IN`, no `Evidence`, no common names, because a present-day record or a famous name could hint at what happened next ([D11](DECISIONS.md)). The full property list is in [the docs](https://stowaway.byharsh.cv/docs/relate).

## Routes are learned in Cypher, inside Relate

```
(species) -[RECORDED_IN, by year T]-> (place it's already in) -[ROUTE learned from the decade before T]-> (your place)
```

1. **Learn the routes.** For every pair of places and every species group, Relate counts how many species that were already in place A were first recorded in place B over the previous ten years, out of how many could have been. Small samples are pulled towards the average (a pseudo-count of 20), and each place keeps its 40 strongest incoming routes, per group. That strength is `q`.
2. **Score each species.** A species scores high when it already sits in places with strong routes into yours. Each route is a separate chance to make the jump:

   $$\text{score} = 1 - \prod_{\text{places } a \text{ it is in}} \left(1 - q_{a \to \text{you}}\right)^{w}$$

   where `w` is 1 if the species reached place `a` in the last 20 years and 0.3 if it has been there longer.
3. **Explain it.** Every name on the list carries its routes: which places it is already in, how strong each route is, and since when.

The learning is four Cypher files, run by [`learn_relate.py`](../pipeline/stowaway/learn_relate.py) once per capsule (20.9 to 34.5 seconds each, [`BUILD.json`](../data/BUILD.json)):

| File | What it does |
| --- | --- |
| [`01_all_species.cypher`](../queries/learn/01_all_species.cypher) | Counts, over every species, what each place already held and how many species moved between each pair of places |
| [`02_base_rate.cypher`](../queries/learn/02_base_rate.cypher) | The global base rate (all moves over all chances to move) that small samples are smoothed towards |
| [`03_one_group.cypher`](../queries/learn/03_one_group.cypher) | Once per group (plants, insects, other): the same counts, smoothed towards the all-species route, and writes the 40 strongest `ROUTE` edges into every place |
| [`04_cleanup.cypher`](../queries/learn/04_cleanup.cypher) | Removes the working counts |

Each sealed capsule learns from its own records. [`test_learn_parity.py`](../pipeline/tests/test_learn_parity.py) checks that a capsule's routes equal the full store's for the same year, and that a numpy twin of the model learns the same routes. The twin exists only as a cross-check and for the stress tests; it agrees on 100% of every top 100.

**A worked example: Spain, insects, as of 2000.** This is what the graph knew at the end of 2000, and what happened next:

| Rank | Species | Score | Routes into Spain it already sat on | Recorded in Spain by 2023? |
| --- | --- | --- | --- | --- |
| 1 | *Aedes albopictus*, Asian tiger mosquito | 0.416 | 5: Fiji, Cuba, Argentina, Dominican Republic, Barbados | **Yes, 2004** |
| 2 | *Apis mellifera*, honey bee | 0.292 | 3: Panama, Argentina, Puerto Rico | No |
| 3 | *Cinara cupressi*, cypress aphid | 0.278 | 2: Malawi, Yemen | No |
| 4 | *Thrips palmi* | 0.212 | 2 | No |
| 5 | *Monomorium destructor*, destructive trailing ant | 0.156 | 1 | No |

The mosquito's five routes have strengths 0.119 (Barbados, there since 1993), 0.106 (Dominican Republic, 1993), 0.099 (Argentina, 1988), 0.095 (Cuba, 1995) and 0.091 (Fiji, 1988). All five arrivals are recent, so every weight is 1: 1 − (0.881 × 0.894 × 0.901 × 0.905 × 0.909) = 0.416. The top pick was first recorded in Spain four years later; the next four were not. That is what a good watch list looks like in this field: much better than the alternatives, and most picks still miss. Read the routes with care, too: the Barbados → Spain insect route rests on 1 species out of 2 that could have moved, and the site shows `moved` and `eligible` for every route.

![The Relate graph behind Spain's insect list as of 2000: the top species on the left, the places they were already recorded in, and the routes from those places into Spain, drawn as the pattern the watch-list query matches](media/graph.png)

<sub>The Relate graph behind Spain's list, drawn as the query's own pattern: `(:Taxon)-[:RECORDED_IN]->(:Region)-[:ROUTE]->(:Region {Spain})`. [Open it live](https://stowaway.byharsh.cv/watch?place=80&year=2000&view=graph).</sub>

## The key queries

Every query is a file in [`queries/`](../queries), used unchanged by the pipeline, the site, the agent, the MCP server and the tests. The site imports them at build time ([`graph.ts`](../apps/web/src/engine/graph.ts)); nothing on the site queries the graph any other way.

| Query | What it answers | Relate features |
| --- | --- | --- |
| [`watchlist.cypher`](../queries/watchlist.cypher) | The ranked watch list for a place, year and group, with the routes behind each species and the native flag | Three hops, every one filtered by year; `NOT EXISTS { … }`; parameters |
| [`reveal.cypher`](../queries/reveal.cypher) | Which of a list's species were first recorded there in the next ten years | Parameters, list input |
| [`size_rule.cypher`](../queries/size_rule.cypher), [`neighbour_rule.cypher`](../queries/neighbour_rule.cypher) | The two simple rules the graph is tested against | Aggregation, the `IN` hierarchy |
| [`where_next.cypher`](../queries/where_next.cypher) | The watch list turned around: for one species, the places it is most likely to reach | The same routes, pivoted |
| [`routes_into.cypher`](../queries/routes_into.cypher) | The strongest routes into a place, with `moved` and `eligible` counts | Relationship properties |
| [`list_sources.cypher`](../queries/list_sources.cypher) | The map page: your list's score split by source place (each place's contribution, and how many listed species it holds) | The same routes, summed per source |
| [`hubs.cypher`](../queries/hubs.cypher) | The stepping-stone places on the map page | Aggregation over the route graph |
| [`route_chains.cypher`](../queries/route_chains.cypher) | How the routes connect a species to a place: chains of up to three `ROUTE` hops from where it is recorded, ranked by the product of the hops' strengths. Agent tool `how_it_could_get_here` | Variable-length path `[:ROUTE*1..2]` with the capsule and group filtered inside the pattern, list comprehensions, `reduce`, `OPTIONAL MATCH`, `UNWIND` |
| [`search_species.cypher`](../queries/search_species.cypher), [`search_place.cypher`](../queries/search_place.cypher) | Find a species or place by any part of its scientific or common name ("tiger AND mosquito") | Full-text indexes |
| [`spreads_like.cypher`](../queries/spreads_like.cypher) | Species whose spread across 12 world regions looks most alike, and where they went | Vector index and `SEARCH` |
| [`near_border.cypher`](../queries/near_border.cypher) | Species already within 800 km of a place | Point index and `point.distance` |
| [`whatif.cypher`](../queries/whatif.cypher) | The list if a species turned up somewhere new: writes the sighting, re-scores and deletes it | A write, a re-score and a delete in one statement, so one transaction |
| [`seen_in.cypher`](../queries/seen_in.cypher) | GBIF records of these species in the place's country (today's lists only) | Relationship properties |

The rest ([`species_card`](../queries/species_card.cypher), [`species_path`](../queries/species_path.cypher), [`arrivals_of`](../queries/arrivals_of.cypher), [`fine_groups`](../queries/fine_groups.cypher), [`capsule_info`](../queries/capsule_info.cypher)) fill in the species pages and the app's labels. All are listed with their parameters in [the docs](https://stowaway.byharsh.cv/docs/queries).

**The watch-list query, in full**

```cypher
MATCH (b:Region {id: $place})<-[rt:ROUTE {asOf: $asOf}]-(a:Region)<-[r:RECORDED_IN]-(t:Taxon)
WHERE r.year <= $asOf AND rt.group = t.group AND ($group IS NULL OR t.group = $group)
  AND ($fine IS NULL OR t.taxaGroup = $fine)
  AND NOT EXISTS { MATCH (t)-[r2:RECORDED_IN]->(b) WHERE r2.year <= $asOf }
WITH b, t,
     sum(log(1 - rt.q) * CASE WHEN r.year > $asOf - 20 THEN 1.0 ELSE 0.3 END) AS lq,
     collect({place: a.name, placeId: a.id, q: rt.q, since: r.year}) AS via
MATCH (t)-[s:RECORDED_IN]->(p:Region)
WHERE s.year <= $asOf
WITH b, t, lq, via, count(p) AS spread, min(s.year) AS firstSeen,
     sum(CASE WHEN p.subregion = b.subregion THEN 1 ELSE 0 END) AS inSubregion
WITH t, via, spread, firstSeen,
     (spread >= 5 AND firstSeen <= $asOf - 50 AND inSubregion = 0) AS possiblyNative,
     1 - exp(lq) + 0.000001 * spread AS score
RETURN t.id AS id, t.name AS name, t.common AS common, t.gbif AS gbifKey, t.group AS group, t.taxaGroup AS fine,
       score, spread, firstSeen, possiblyNative, via
ORDER BY possiblyNative ASC, score DESC, id ASC
LIMIT $limit
```

The sum of logs is the product in the score formula; `via` is the list of routes the site shows beside each name. The tiny last term breaks ties by how widespread the species is.

## Relate in your browser tab

The live site has no database server. [`worker.ts`](../apps/web/src/engine/worker.ts) starts `@relate/relate-wasm` 1.5.0 in a dedicated web worker and every page asks it.

- **First visit:** the worker reads the export ([`apps/web/public/graph/`](../apps/web/public/graph)) and replays it into Relate with batched `UNWIND … CREATE` statements, then builds the full-text, vector and point indexes. Relate and the first records download in parallel, and the progress counts their real bytes.
- **Every visit after:** the graph opens from browser storage (OPFS) in a few seconds. It is reused only if its `Meta` node carries this export's SHA-256; anything else, including a store left half-built by a visit that closed mid-build, is reset and rebuilt (a browser test leaves at that moment).
- **Only what is needed:** a capsule's routes load the first time its year is opened; GBIF evidence loads one country at a time.
- **An answer at once:** the start page and the overview show the sealed forecast for your place immediately, then replace it with Relate's live answer and say whether the two agree ([D34](DECISIONS.md)).
- **Proof that it matches:** [`parity.test.ts`](../apps/web/src/engine/parity.test.ts) rebuilds the browser graph under Node and checks the rows of each recorded query case against what `data/stowaway.rl` returns for the same `.cypher` file ([`make_fixtures.py`](../pipeline/tests/make_fixtures.py) records them). It also checks that a what-if leaves no sighting behind, that the console refuses writes, that the Graph tab draws exactly the nodes and relationships `relate-db`'s `Cursor.graph()` collects from the store for the same query, and that `SHOW INDEXES`, `SHOW CONSTRAINTS` and `db.schema.visualization()` report the store's schema.
- **Measured** in headless Chrome on a laptop-class machine: graph ready on a first visit in about 9 seconds, a watch-list query in 0.4 to 1.4 seconds.

The [engine room](https://stowaway.byharsh.cv/engine) shows the live schema, every query (runnable) and a read-only Cypher console on this graph; `isReadOnly` in [`graph.ts`](../apps/web/src/engine/graph.ts) keeps it read-only. Any answer made of nodes, relationships or paths gets a **Graph** tab beside the table, drawn as Neo4j Browser draws one: a force layout you can drag, zoom and click, coloured by label with a legend, an inspector for every property, and keyboard and screen-reader access ([`ui/graph/`](../apps/web/src/ui/graph)). Ready-made graph queries ([`queries/graph/`](../queries/graph)) draw the schema as Relate reports it, the routes into Spain, how the Asian tiger mosquito could reach Spain, and where the agent's last answer came from.

## Sealed capsules

A capsule is the graph cut at the end of one year: records up to that year, the routes learned from the decade before, and nothing after. It is how STOWAWAY stops the model, an agent or a judge from peeking at the answer.

| File | Records up to | Routes learned from | Graded against | Role |
| --- | --- | --- | --- | --- |
| [`1980.rl`](../data/capsules) | 1980 | 1971 to 1980 | 1981 to 1990 | tuning |
| [`1990.rl`](../data/capsules) | 1990 | 1981 to 1990 | 1991 to 2000 | **test** |
| [`2000.rl`](../data/capsules) | 2000 | 1991 to 2000 | 2001 to 2010 | **test** |
| [`2010.rl`](../data/capsules) | 2010 | 2001 to 2010 | 2011 to 2020 | partial |

The back-test opens each capsule read-only, makes its lists, and only then opens the full store to see what arrived ([`evaluate.py`](../pipeline/stowaway/evaluate.py)). For an agent that must not see the future, Relate's own MCP server serves a capsule read-only:

<!-- runnable stays-up timeout=30 -->
```sh
relate -d data/capsules/2000.rl --read-only "MATCH ()-[r:RECORDED_IN]->() RETURN max(r.year) AS latest"   # 2000
relate serve --mcp stdio --database data/capsules/2000.rl --read-only
```

## Every Relate feature in use

| Feature | Where |
| --- | --- |
| Single-file bundles, `relate clone` to compact them, read-only opens | [`pipeline/stowaway/store.py`](../pipeline/stowaway/store.py), [`verify.py`](../pipeline/stowaway/verify.py) |
| Route learning in Cypher: counts, smoothing and top-40 pruning | [`queries/learn/`](../queries/learn): each sealed capsule learns from its own records |
| Multi-hop, year-filtered Cypher with `NOT EXISTS` subqueries and parameters | [`watchlist.cypher`](../queries/watchlist.cypher), [`where_next.cypher`](../queries/where_next.cypher): shared by site, CLI, tests and agents |
| Aggregation over the route graph | [`hubs.cypher`](../queries/hubs.cypher): the stepping-stone places on the map page |
| Variable-length paths over the route graph | [`route_chains.cypher`](../queries/route_chains.cypher): chains of up to three routes from where a species is recorded to a place, with each hop's strength (a description of how the routes connect, not a forecast) |
| Graph results: queries that answer with nodes, relationships and paths, and `elementId()` to fetch what an answer left out | [`queries/graph/`](../queries/graph), drawn by the engine room's Graph tab ([`ui/graph/`](../apps/web/src/ui/graph)). The browser collects the graph from Relate's answer the way `relate-db`'s `Cursor.graph()` does; [`parity.test.ts`](../apps/web/src/engine/parity.test.ts) checks it draws exactly what `Cursor.graph()` collects from `data/stowaway.rl`, and [`model.test.ts`](../apps/web/src/ui/graph/model.test.ts) that it finds what Relate's own formatter (`renderResult`) finds |
| Schema introspection: `CALL db.schema.visualization()`, `SHOW INDEXES`, `SHOW CONSTRAINTS` | [`graph/schema.cypher`](../queries/graph/schema.cypher), [`indexes.cypher`](../queries/indexes.cypher), [`constraints.cypher`](../queries/constraints.cypher): the engine room draws Relate's own account of the graph in your tab. [`test_graph_queries.py`](../pipeline/tests/test_graph_queries.py) checks every store and capsule keeps the indexes the queries use; the parity test checks your tab's graph keeps the store's, less what the export leaves out on purpose (the 7 continents, and family and order in species search) |
| Uniqueness constraints and range indexes | store build: `Region.id`, `Taxon.id`, `RECORDED_IN.year`, `ROUTE.asOf` ([`store.py`](../pipeline/stowaway/store.py)) |
| Sealed capsules: the graph cut at a year | [`data/capsules/`](../data/capsules) |
| Full-text indexes over scientific and common names | [`search_species.cypher`](../queries/search_species.cypher), [`search_place.cypher`](../queries/search_place.cypher) |
| Vector index and `SEARCH` | [`spreads_like.cypher`](../queries/spreads_like.cypher) |
| Point index and `point.distance` | [`near_border.cypher`](../queries/near_border.cypher) |
| A write, re-score and delete inside one statement (one transaction) | [`whatif.cypher`](../queries/whatif.cypher) |
| WebAssembly in a dedicated worker, kept in browser storage (OPFS) | [`apps/web/src/engine/`](../apps/web/src/engine) |
| An agent whose 14 tools are Relate queries, including a write-and-undo what-if | [`apps/web/src/agent/`](../apps/web/src/agent) |
| Tool-call provenance (the cookbook's recipe): `ToolCall` nodes with `TOUCHED` edges, answers `BASED_ON` their calls, a `NODE KEY` and typed relationship-property constraints | [`queries/trail/`](../queries/trail), [`/trail`](https://stowaway.byharsh.cv/trail) |
| MCP: STOWAWAY's own server, and Relate's: read-only on a capsule, writable on a shared forecast ledger | [`apps/web/src/mcp/`](../apps/web/src/mcp), [`agent/`](../agent) |
| Agent skill (`relate skill install`), HTTP and Bolt servers | [docs: CLI recipes](https://stowaway.byharsh.cv/docs/cli) |

## Relate versions

STOWAWAY is built and pinned on Relate 1.5.0 (`relate-db` 1.5.0 in the pipeline, `@relate/relate-wasm` 1.5.0 in the browser). To check the committed result does not depend on that one release, the CI job [The same answers on other Relate versions](../.github/workflows/ci.yml) installs the pipeline, swaps in `relate-db` 1.4.0 or 1.6.0, and runs `stowaway verify` plus the 50 tests that read the committed stores and capsules. Run by hand on both versions (Windows, Python 3.13), all 16 checks held, with the same 8.17 and 5.53 hits per 100 as published, and all 50 tests passed. This covers the Python package and the stores in `data/`; the browser build stays on `@relate/relate-wasm` 1.5.0 and was not tested on other versions.

## What Relate doesn't do here

pandas cleans the raw CSV before loading, and GBIF's counts arrive as a CSV. Everything after that, learning the routes and ranking the species, is Cypher running in Relate. A numpy twin exists only as a cross-check and for the stress tests; it learns the same routes and agrees on 100% of every top 100.

**Shortest paths over one capsule's routes.** The route graph holds five capsules and three species groups, so a shortest path has to keep to one capsule's routes of one group. In Relate 1.5.0, `shortestPath()` refuses a property map on its relationship ("properties are not supported in the shortestPath() function"). With the filter in `WHERE all(r IN rs WHERE …)` it answers at once when the shortest path over all routes already passes the filter, and not when it doesn't: Crete is one route from Spain over all routes but four insect routes of 2000 away, and that search had not answered in three minutes, on a graph holding only the routes. `ANY SHORTEST` with the filter inside a quantified relationship answers once it is bounded (`{1,2}` from one place in 0.4 s), which is what a bounded chain already does. Relate 1.6.0's changelog lists shortest paths that honour relationship predicates inside the search. So [`route_chains.cypher`](../queries/route_chains.cypher) and [`graph/chains.cypher`](../queries/graph/chains.cypher) walk bounded chains, with the capsule and group in the variable-length pattern's property map; the chains into Spain answer in about 0.3 s in the browser.
