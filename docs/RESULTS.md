# Every result, with its caveats

The README's results in full: the registered test, the stress tests, the exploratory checks, the sealed forecasts, the agent test, and what STOWAWAY does not claim. The files behind each number are in [`results/`](../results), and [JUDGE.md](../JUDGE.md) maps every headline number to its file and command. [Back to the README](../README.md).

## With the graph, and without it

Give STOWAWAY the records up to 1990, or up to 2000, and nothing after. Each method names 100 species for each of the 30 places with the most records, and we count how many were first recorded there in the next ten years. The rules were written down and hashed before the test ran: [`docs/PREREG.md`](PREREG.md).

| Hits per 100 picks, in each place's top 100 | As of 1990 | As of 2000 |
| --- | ---: | ---: |
| **Routes learned in Relate** (the graph) | **8.17** | **5.53** |
| Shuffled routes: the same strengths, pointed from random places (a graph with the wrong edges)\* | 3.96 | 2.67 |
| Neighbour rule: species already in the most places of the same world region (a flat rule, no routes) | 3.93 | 2.83 |
| Size rule: the most widespread species (a flat rule, no routes) | 3.47 | 2.07 |
| Chance | 0.44 | 0.34 |

**Result: PASS** in both years. The graph found 2.36 and 2.68 times as many real arrivals as the size rule (the bar was 1.5), and 2.08 and 1.95 times as many as the neighbour rule (the bar was 1.25). Most picks still miss, because a first record in a given place within ten years is rare: picking at random finds 0.44 and 0.34 per 100. The site shows the misses. [Full results](../results/RESULTS.md) · [stress tests](../results/ROBUSTNESS.md).

<sub>\* The shuffled routes are a stress test defined after the registered one: the average of 200 shuffles.</sub>

![Hits per 100 picks as of 1990 and as of 2000. Routes learned in Relate: 8.17 and 5.53. Neighbour rule: 3.93 and 2.83. Size rule: 3.47 and 2.07. Shuffled routes: 3.96 and 2.67. Pre-registered test, passed.](media/graph-vs-no-graph.png)

- **An agent with the graph, and without it.** Claude (Sonnet 5.5) answered 24 officer questions three ways: with STOWAWAY's 13 graph tools (all it had on 9 December; the 14th, route chains, came after) it got **24/24**; with the same records as flat tables, 15/24 at four times the cost; with no tools, 3/24. On lookups the tables tie the graph; only the graph can answer the forecast questions. Read it with its limits: we wrote the questions and the grading, on the forecast questions the gold answer is STOWAWAY's own ranking (so they test whether an agent can use the routes, not whether the routes are right), and the three-arm test ran once. **A placebo control** on 10 December gave the same tools a graph whose routes were shuffled: it scored 0/9 on the forecast questions and still 15/15 on the look-ups, while the real graph scored 24/24 again, so the forecast answers come from the learned routes ([placebo results](../results/placebo-2026-12-10/AGENT-EVAL.md)). [Results and caveats](../results/AGENT-EVAL.md#caveats), with every answer and its cost.
- **The same Cypher everywhere.** Every query is one file in [`queries/`](../queries). The pipeline runs it in Python, the site runs it in your browser tab (Relate WebAssembly), the MCP server runs it under Node, and you can paste it into the Relate CLI. [`parity.test.ts`](../apps/web/src/engine/parity.test.ts) checks that the browser's graph returns exactly the rows `data/stowaway.rl` returns, and [`test_learn_parity.py`](../pipeline/tests/test_learn_parity.py) that every sealed capsule learns the same routes as the full store.
- **Checked by invasion scientists.** Seven researchers in six countries checked the list for their own country and wrote back. Two are quoted and one is named, each with permission ([what they said](../README.md#what-invasion-scientists-said)); their checks led to three fixes on the live site.
- **Fixed upstream.** Building the sealed forecasts, we found and traced a hang in Relate itself and reported it with the cause and a diff ([relatedb/relate#1227](https://github.com/relatedb/relate/issues/1227)); the Relate team merged the fix, with a regression test, as [relatedb/relate#1410](https://github.com/relatedb/relate/pull/1410) on 8 December ([the story](UPSTREAM.md#a-bug-we-found-and-fixed-in-relate)). In all we reported seven issues, and the Relate team fixed every one on `main` (six are closed; #1449's fix, [#1511](https://github.com/relatedb/relate/pull/1511), is merged while the issue stays open): the four after #1227 each came with a reproduction run on GitHub Actions and the line in Relate's source it comes from, and two of the fixes credit Harsh Bhanushali as co-author ([all seven](UPSTREAM.md#everything-we-reported-to-relate)).

## The registered test

Hits per 100 picks in each place's top 100, averaged over the 30 places with the most records up to that year. A hit is a species on the list that was first recorded in that place in the following ten years. The "in Relate" column is [`watchlist.cypher`](../queries/watchlist.cypher) running on each sealed capsule file.

| As of | Role | Arrivals | Graph, in Relate | Size rule | Neighbour rule | Chance |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 1980 | tuning | 1,785 | 6.50 | 2.73 | 3.83 | 0.36 |
| 1990 | **test** | 2,413 | **8.17** | 3.47 | 3.93 | 0.44 |
| 2000 | **test** | 2,118 | **5.53** | 2.07 | 2.83 | 0.34 |
| 2010 | partial | 666 | 2.58 | 0.73 | 1.00 | 0.12 |

| Test year | Graph ÷ size rule (needed 1.5) | Graph ÷ neighbour rule (needed 1.25) |
| --- | --- | --- |
| 1990 | 2.36 ✓ | 2.08 ✓ |
| 2000 | 2.68 ✓ | 1.95 ✓ |

The pass rule was fixed in advance: at least 1.5 times the size rule and 1.25 times the neighbour rule, in both years. The rule, the places, the years and the baselines are in [`docs/PREREG.md`](PREREG.md), committed before the test ran, SHA-256 `51413d7602249e6d3aa418c7303dd6fcfb7b3fa35a52a8e370cd4d238509311c`. Both years pass with room to spare. [Full results](../results/RESULTS.md).

## Stress tests

These were defined after the test, so they are exploratory ([`results/ROBUSTNESS.md`](../results/ROBUSTNESS.md)). They can't make the result stronger than the registered claim; they show whether it is fragile.

In short: all 75 of 75 other settings pass, with worst margins of 1.79 and 1.45 against bars of 1.5 and 1.25; routes pointed from random places score 3.96 and 2.67, the level of the simple rules; and in the two African places the graph loses to a simple rule.

| Question | Answer |
| --- | --- |
| Does the pass depend on the settings carried over from a prototype? | No: 75 of 75 other settings pass. Worst margins 1.79 and 1.45 against bars of 1.5 and 1.25 |
| How uncertain are the ratios? | Graph ÷ size rule: 1.78 to 3.10 (1990), 1.83 to 4.40 (2000), 95% intervals over places. The direction is consistent; the size of the gain is not pinned down |
| Place by place? | The graph beats the size rule in 23 of 30 places in 1990 and 20 of 30 in 2000, and the neighbour rule in 22 and 19 |
| Would any routes do? | No: routes pointed from random places score 3.96 and 2.67, the level of the simple rules |
| Only the 30 best-recorded places? | No: over every place with enough arrivals the ratios are 2.10 and 1.65 (1990), 2.54 and 1.64 (2000) |
| Do routes need evidence from their own species group? | Barely matters: requiring it moves hits per 100 by under 0.3 either way, so the registered model stands ([`results/EVIDENCE.md`](../results/EVIDENCE.md)) |
| Are "stepping-stone" places a forecast? | No: species new in a top-10 place spread 0.72 times as far as others in 1990 and 1.30 times in 2000, so the site shows them as description only ([`results/HUBS.md`](../results/HUBS.md)) |
| Where does it fail? | 17 of the 30 scored places are in Europe. In the two African places the graph loses to a simple rule in both years |

**More: ranking the whole list (AUC), what each part adds, and the reverse question**

**Across the whole candidate list** the neighbour rule is about as good as the graph. The graph's advantage is at the top of the list, which is what a watch list is for, and that is the metric fixed in advance.

| AUC | Graph | Size rule | Neighbour rule |
| --- | --- | --- | --- |
| 1980 | 0.789 | 0.750 | 0.798 |
| 1990 | 0.800 | 0.757 | 0.797 |
| 2000 | 0.766 | 0.733 | 0.770 |
| 2010 | 0.814 | 0.762 | 0.796 |

**What each part adds** (hits per 100 picks). Each part helps a little and none is essential; most of the signal is in *which* routes exist.

| Variant | 1990 | 2000 |
| --- | --- | --- |
| Full model (registered) | 8.17 | 5.53 |
| No recency: old and new sources count the same | 7.40 | 4.73 |
| One set of routes for all species groups | 7.00 | 5.17 |
| No pruning: every route kept | 8.17 | 5.43 |
| No smoothing of small samples | 7.73 | 4.63 |
| Same strength on every kept route | 7.67 | 5.33 |

**The reverse question** (which places next, for one species) was never part of the registered test, and it is weaker: the share of possible hits in a species' top 20 places was 52% for the graph against 46% and 45% for simple rules in 1990, and 46% against 46% and 39% in 2000. The Species page says so.

![Stress tests on the scorecard: 75 of 75 settings pass, shuffled routes fall to baseline level](media/stress-tests.png)

## What earns the result, and what it would have caught

Exploratory and post-hoc. Taking out the routes, or pointing them from the wrong places, costs more than half the hits; the smaller parts each cost a little.

Exploratory and post-hoc, defined after the registered test; it changes nothing in it. [`stowaway ablate`](../results/ABLATION.md) re-runs the same test (30 places, top 100, hits per 100 picks) with one ingredient of the route model removed at a time (7 seconds):

| Removed | 1990 | 2000 |
| --- | ---: | ---: |
| Nothing (the registered model) | 8.17 | 5.53 |
| All routes (this is the size rule) | 3.47 | 2.07 |
| Which place a route comes from (shuffled) | 3.96 | 2.67 |
| Combining routes (strongest single route only) | 6.83 | 5.00 |
| Species group (one set of routes) | 7.00 | 5.17 |
| Recency weighting | 7.40 | 4.73 |
| Smoothing by record counts | 7.73 | 4.63 |

Taking out the routes, or pointing them from the wrong places, costs more than half the hits; the smaller parts each cost a little. [`stowaway impact`](../results/IMPACT.md) counts what the same lists would have caught: 411 place-and-species pairs (245 in 1990, 166 in 2000), 288 distinct species, such as the sycamore lace bug, first on Portugal's 1990 list and first recorded there in 1994 ([`results/impact.json`](../results/impact.json) has every one).

## Beyond the obvious

Exploratory and post-hoc. Most of the graph's picks, and most of its hits, are not on the neighbour rule's list, and they do as well as the obvious ones.

Exploratory and post-hoc, defined after the registered test; it changes nothing in it. A reviewer who looked at Germany's top five noted that the species are already in the surrounding countries, so a Germany record is not surprising. [`stowaway beyond`](../results/BEYOND.md) asks what the graph adds beyond that. In the registered back-test (30 places, 1990 and 2000) it splits each place's top 100 into picks the neighbour rule (species already in the most places of the same world region) also has in its top 100, and picks it does not. Hits are graded as registered; each cell is hits per 100 picks (hits/picks), pooled over both years:

| Top 100 | Hits per 100 (hits/picks) | 95% interval over places |
| --- | ---: | ---: |
| Graph picks the neighbour rule also has ("obvious") | 6.8 (88/1,293) | 5.0 to 8.6 |
| Graph picks the neighbour rule does not have ("graph only") | 6.9 (323/4,707) | 5.3 to 8.4 |
| Neighbour picks the graph does not have ("neighbour only") | 2.4 (115/4,707) | 1.8 to 3.1 |

Most of the graph's picks, and most of its hits (323 of 411), are not on the neighbour rule's list, and they do as well as the obvious ones. In the top 20 the same holds (9.7 for graph only, 98/1,014, against 10.2 for obvious, 19/186 and 3.3 for neighbour only). The obvious part is small, so its rate is the less certain one; the sample is 30 places in each of two years, 17 of them in Europe. Examples of graph-only hits: the sycamore lace bug (*Corythucha ciliata*) first on Portugal's 1990 list, recorded there in 1994; *Dorypteryx domestica* on Hungary's 1990 list, recorded in 1993; the western corn rootworm (*Diabrotica virgifera virgifera*) in the Czech Republic, listed in 2000 and recorded in 2002.

## Which groups the lists favour

Exploratory. The back-test lists lean towards insects, birds and fishes and away from plants, which are over half of what arrived.

Same exploratory status. FirstRecords gives every species a taxonomic group but not whether it is a pest, so this is about groups, not pests. In the back-test the graph's top 100 is 24% insects, 22% vascular plants, 18% birds and 17% fishes, while what actually arrived in the same places was 19% insects and 53% vascular plants (Europe alone: 35% insects and 15% plants against 22% and 48%). So the back-test lists lean towards insects, birds and fishes and away from plants, and the plant picks are the graph's strongest relative to the neighbour rule in Europe (9.7 against 2.2 hits per 100). Germany's sealed top 20 is 18 insects, one fungus and one mollusc; the data cannot say which of those are plant pests. The record of what actually arrived in Germany in 2014 to 2023 is 25 records, mostly marine invertebrates and algae (one vascular plant, no insects), and in Europe 11% insects and 25% plants, so recent arrivals are not dominated by plant pests in this data, and a decade that thin cannot confirm or refute the lists. Full tables, with counts, are in [`results/BEYOND.md`](../results/BEYOND.md).

## Sealed forecasts

[`results/forecasts-2023.json`](../results/forecasts-2023.json) holds today's top 20 for every place and group, 1,068 lists (18,319 picks), for 2024 to 2033. It was committed with its SHA-256, `33a574379721a06901f0b9bc5dfe32481f6d01ff0125e742bfe77a04a259acc5`, and carries no timestamps, so the same store always produces the same bytes. It can't be graded before the mid-2030s; the point is that nobody, including us, can change it before then. [How to check and grade it](../results/FORECASTS.md).

## Early signals since sealing, checked daily

Early and thin, and not the grading: on the first run (9 December 2026), 256 of 12,904 sealed picks had a GBIF record in that country dated 2024 or later and none before.

A daily job (kept outside this repository, so the repository stays frozen at the submission) asks GBIF whether the species on the sealed forecast (made from records up to 2023) have started turning up where we said: a record in that country dated 2024 or later, and none before. The snapshot committed in `results/` is from the submission, on its first run (9 December 2026), when **256 of 12,904 sealed picks** had such a signal, among them the Asian tiger mosquito in the United Arab Emirates (first on its insect list; first GBIF record March 2026), the eastern mosquitofish in Belgium and the Alexandrine parakeet in Hungary (both first on their lists). Every signal is early and thin (fewer than ten records so far), and a GBIF record is a signal, not a confirmed first record: the sealed lists are graded properly in the 2030s, and nothing here changes them. [`results/LIVE-SCORE.md`](../results/LIVE-SCORE.md) lists every signal in that snapshot with a GBIF link and the trend. The daily update is on the live site's [judges](https://stowaway.byharsh.cv/judges) and [scorecard](https://stowaway.byharsh.cv/scorecard) pages (the route `/api/live-score`); `stowaway score-live` re-runs the check, and the "Live score" workflow can refresh the snapshot by hand through a normal pull request.

## Checked against official watch lists

<!-- validation headline -->
An exploratory check, defined after the registered test, against the lists agencies actually use. The result is mixed, and stated as it is:

| Official list | STOWAWAY (graph) | Neighbour rule | Size rule |
| --- | --- | --- | --- |
| **EPPO A1, A2 and Alert lists, today**: place-and-pest pairs on today's sealed lists for EPPO's member countries | **402** | 297 | 304 |
| **EU Union list, named ahead of the listing**: of the 100 species the EU listed from 2016 on, how many the top 20 made from records up to 2000 named for at least one member state | 13 | **19** | 5 |

On EPPO's plant-pest lists the graph does better than both rules; on the EU list the simple "already in your neighbours" rule does better. They also name different species: 7 of the EU-listed species were named only by the graph (among them the little fire ant, *Wasmannia auropunctata*, and the water lettuce, *Pistia stratiotes*), and 12 only by the neighbour rule, so an agency would do best to read both. All three are far above chance. The method, every match and miss, and the caveats (official lists cover some groups and regions only; a first record is a detection, not an arrival) are in [`results/VALIDATION.md`](../results/VALIDATION.md); `stowaway validate` re-runs it from the committed files in under a minute.

## An agent with the graph's tools, and without them

Exploratory, run once: Claude Sonnet 5.5 passed 24 of 24 officer questions with STOWAWAY's 13 graph tools (the 14th came after the test), 15 with the same records as flat tables, and 3 with no tools.

Exploratory, run once on 9 December 2026. Claude Sonnet 5.5 answered 24 questions an officer might ask, with gold answers computed from the graph and graded automatically, three ways, with the same prompt ([`results/AGENT-EVAL.md`](../results/AGENT-EVAL.md); `node --experimental-strip-types scripts/agent-eval.mts` in `apps/web` re-runs it on your own key, about $1.50):

| Claude with | Passed | Forecast questions (9) | Connected records (7) | Single records (8) | Cost | Median time |
| --- | --- | --- | --- | --- | --- | --- |
| **STOWAWAY's 13 graph tools** | **24/24** | 9/9 | 7/7 | 8/8 | $0.24 | 5.4 s |
| The same records as flat tables, one filter tool | 15/24 | 0/9 | 7/7 | 8/8 | $0.95 | 9.9 s |
| No tools | 3/24 | 0/9 | 0/7 | 3/8 | $0.18 | 5.9 s |

**Placebo control, 10 December** ([`results/placebo-2026-12-10/AGENT-EVAL.md`](../results/placebo-2026-12-10/AGENT-EVAL.md)): the same 13 tools on a copy of the graph in which every learned route keeps its strength but starts from a random place (seed 20261203), run beside the graph arm with the same model and questions, $0.49 of a $2 cap.

| Claude with | Passed | Forecast questions (9) | Connected records (7) | Single records (8) |
| --- | --- | --- | --- | --- |
| **STOWAWAY's 13 graph tools** (second run) | **24/24** | 9/9 | 7/7 | 8/8 |
| The same tools, routes shuffled | 15/24 | **0/9** | 7/7 | 8/8 |

Read it fairly: on lookups, flat tables get there too, at four times the cost and twice the time. The forecast questions (watch lists, where a species goes next, a what-if) need the learned routes, which only the graph has; their gold answers are STOWAWAY's own ranking, so they show an agent can use the routes, not that the routes are right. Whether they are right is the registered test above. The questions and grading are ours, and it ran once.

## Read with care

- **Most picks miss.** At best about 8 of every 100 top picks were recorded within ten years. The list narrows the search; it doesn't name the next arrival.
- **Within one species group the gain is smaller**, often 1.1 to 1.5 times the neighbour rule, and for plants in 2010 the neighbour rule wins.
- **Some settings came from a prototype that saw every year**, including the test years: the smoothing (20), the old-source weight (0.3) and the 20-year recency window. PREREG.md says so; the stress tests re-run the test at 75 other settings.
- **A first record is a detection, not an arrival.** A species can be present for years before anyone records it, and places that survey more record more.
- **It is mostly a European result**, and records after 2010 are thin (2,493 first records in the 2010s, 65 after), so 2010 and today are partial.

The data's own gaps, counted, are in [`results/GAPS.md`](../results/GAPS.md). All of this is on the site, not just here. See [Limits](https://stowaway.byharsh.cv/docs/limits) and the [research it builds on](https://stowaway.byharsh.cv/docs/research).

## What this does not claim

Short and checkable; each line says where the evidence is shown.

- **A pick is not a forecast that the species will arrive, establish or do harm.** In the back-test a hit means one thing: the species was first recorded in that place within ten years of the list. The test says nothing about whether it established or what it did ([the registered test](#the-registered-test), [`results/IMPACT.md`](../results/IMPACT.md)).
- **Most picks miss.** At best about 8 of every 100 top picks were hits, against 0.44 and 0.34 by chance in the two test years ([the registered test](#the-registered-test)).
- **The routes are not observed transport.** A route is learned from species that were in one place and were later first recorded in another. FirstRecords does not record how a species travelled, and its pathway column is blank in most rows ([the model](https://stowaway.byharsh.cv/docs/model), [`results/GAPS.md`](../results/GAPS.md)).
- **Recording effort differs by country.** Places that survey more record more, so the model partly learns where people look, and many places have very few first records ([`results/GAPS.md`](../results/GAPS.md), section 1).
- **It was tested on 30 places, mostly European.** 17 of the 30 are in Europe, and in the two African places the graph loses to a simple rule in both test years ([stress tests](#stress-tests)).
- **The sealed forecasts cannot be graded yet.** They cover 2024 to 2033, so grading waits for a later FirstRecords release, not before the mid-2030s ([sealed forecasts](#sealed-forecasts), [`results/FORECASTS.md`](../results/FORECASTS.md)).
- **An early GBIF signal is not a confirmation.** It is a record dated 2024 or later in that country, and the sealed lists are not graded by it ([early signals](#early-signals-since-sealing-checked-daily), [`results/LIVE-SCORE.md`](../results/LIVE-SCORE.md)).
- **The exploratory results are not part of the registered claim.** The stress tests, the ablation, the "beyond the obvious" split, the official-list check and the agent test were defined after the registered test and cannot make it stronger. In the agent test the forecast questions are graded against STOWAWAY's own ranking, so they show an agent can use the routes, not that the routes are right ([`results/ROBUSTNESS.md`](../results/ROBUSTNESS.md), [`results/ABLATION.md`](../results/ABLATION.md), [`results/VALIDATION.md`](../results/VALIDATION.md), [`results/AGENT-EVAL.md`](../results/AGENT-EVAL.md)).
- **Recent years are thin.** First records fall away after 2010, partly because they are published years late, so the 2010 and today lists lean on older routes ([`results/GAPS.md`](../results/GAPS.md), section 2).
- **A miss is not always a wrong pick.** FirstRecords mostly records established aliens: a species intercepted at the border and eradicated never enters it, even when the routes rank it highly, and a species can be introduced years before anyone detects or reports it (the introduction debt), at a pace that differs between groups. Both points are Prof. Cang Hui's ([what he said](../README.md#what-invasion-scientists-said)).
- **It is a research tool, not advice.** Surveillance decisions belong to the agencies responsible for them ([limits](https://stowaway.byharsh.cv/docs/limits)).

The same list is on the site as [What STOWAWAY does not claim](https://stowaway.byharsh.cv/docs/not-claimed).

## What the data cannot tell, and a traced spot check

[`stowaway gaps`](../results/GAPS.md) counts what FirstRecords and the learned routes cannot support: places with very few first records, how first records thin out after 2010, species without a taxonomic group, learned routes that rest on fewer than three observed moves, and how concentrated the sources are. [`stowaway spotcheck`](../results/SPOT-CHECK.md) draws a fixed-seed random sample of 30 of the registered test's hits and traces each to its FirstRecords row, with the source it cites, so a reader can check each against the paper; the page says what was checked by machine and what a person still has to. Both are exploratory and change nothing in the registered test. [On the site](https://stowaway.byharsh.cv/docs/data-gaps).
