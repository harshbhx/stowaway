# Arrivals test: can Claude forecast real first records from coded records up to 2000?

**Claude found about 5.6 real 2001–2010 arrivals per 100 picks with STOWAWAY's Relate graph tools in all three models. That is clearly more than with a placebo graph or no tools. On the pre-registered primary model, Sonnet 5.5, it was not clearly more than with the same records as a flat table: 5.59 against 4.72, a difference of +0.87 with a 95% interval of −0.47 to +2.29.**

This test is exploratory. It was designed and run on 11 December 2026, with [a plan](PLAN.md) committed and pushed before any paid run. The existing agent test ([AGENT-EVAL.md](../AGENT-EVAL.md)) grades its forecast questions against STOWAWAY's own ranking. This one grades the forecasts against what really happened.

## What was tested

- **Task.** For each of the 30 places of the registered 2000 back-test, the model is told that it is the end of 2000. It must name the 100 foreign species not yet recorded there that are most likely to get their first record there in 2001–2010, most likely first.
- **Grading.** A pick is a hit when FirstRecords has that species' first record in that place in 2001–2010. The answer's first 100 distinct species codes are its picks. A shorter list, an unknown code or a species already recorded there all count as misses, so every place has a denominator of 100. Hits per 100 picks are pooled over the 30 places. The 95% intervals are percentile bootstraps over places (10,000 draws). Differences between arms are paired by place.
- **Hindsight kept out, by time.** The model sees only first records dated 2000 or earlier: 71,334 records in 265 places (the two places with no record by 2000 are left out). It also sees the routes the registered model learned from 1991–2000, which is the same cutoff data the back-test used. The prompt gives no back-test score.
- **Hindsight kept out, by names.** Every species and place is a random code: species run from S10000 to S99999 and places from P100 to P999, from seed 20261211. A species keeps only its group (plants, insects or other); a place keeps only its continent and world sub-region. There are no names, GBIF keys, dataset ids or coordinates. The model was trained on literature written after 2000, so real names would give answers away.
- **Arms.** Every arm has the same question, the same prompt apart from one sentence about its tools, max_tokens 4096, at most 12 rounds of tool calls and tool results cut at 9,000 characters.
  - **graph:** seven tools that run Cypher on an in-memory Relate graph (the WebAssembly build the site uses) of the coded records and routes. They are `list_places`, `place_summary`, `records_in`, `species_records`, `routes_into`, `likely_next` and read-only `run_cypher`. `likely_next` is the registered watch-list score, [`queries/watchlist.cypher`](../../queries/watchlist.cypher), on the coded graph.
  - **flat:** the same coded records as three tables, queried with the existing `query_table` filter-and-count tool. There are no links, routes or scores.
  - **none:** no tools.
  - **placebo:** the graph arm's tools, prompt and descriptions word for word, on a graph whose learned routes start from random places (seed 20261203).
- **Models and runs.**
  - Claude Sonnet 5.5 (`claude-sonnet-5-5`, the primary model): 3 runs.
  - Claude Haiku 5.5: 3 runs.
  - Claude Opus 5.5: 1 run.
  - All runs used GitHub Actions. With several runs, a place's hits are averaged over the runs first.

## Result

Hits per 100 picks in the top 100, pooled over the 30 places:

| Model | Arm | Hits per 100 picks | 95% CI | Hits per 100 in the first 20 picks | Picks graded | Overlap with STOWAWAY's list | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Sonnet 5.5 (3 runs) | **graph** | **5.59** | 3.87–7.57 | 6.00 | 9,000 | 95% | $3.54 |
| | flat | 4.72 | 3.59–5.88 | 8.61 | 9,000 | 23% | $10.77 |
| | placebo | 2.58 | 1.84–3.54 | 2.94 | 9,000 | 24% | $3.82 |
| | none | 0.00 | 0.00–0.00 | 0.00 | 9,000 | 0% | $0.67 |
| Haiku 5.5 (3 runs) | **graph** | **5.57** | 3.83–7.53 | 6.00 | 9,000 | 100% | $0.14 |
| | flat | 4.34 | 3.34–5.44 | 8.94 | 9,000 | 21% | $0.69 |
| | placebo | 2.40 | 1.60–3.47 | 2.83 | 9,000 | 23% | $0.14 |
| | none | 0.00 | 0.00–0.00 | 0.00 | 9,000 | 0% | $0.04 |
| Opus 5.5 (1 run) | **graph** | **5.67** | 4.10–7.40 | 6.50 | 3,000 | 84% | $3.43 |
| | flat | 4.27 | 2.97–5.63 | 7.67 | 3,000 | 20% | $7.52 |
| | placebo | 3.93 | 2.97–5.00 | 5.00 | 3,000 | 33% | $4.23 |
| | none | 0.00 | 0.00–0.00 | 0.00 | 3,000 | 0% | $0.45 |

Paired differences in hits per 100 picks, with 95% paired bootstrap intervals over places:

| Model | graph − flat | graph − placebo | graph − none | graph − STOWAWAY's list |
| --- | --- | --- | --- | --- |
| Sonnet 5.5 | +0.87 (−0.47 to +2.29) | **+3.01 (+1.63 to +4.48)** | +5.59 (+3.86 to +7.54) | +0.02 (−0.07 to +0.12) |
| Haiku 5.5 | +1.22 (−0.20 to +2.72) | **+3.17 (+1.73 to +4.70)** | +5.57 (+3.83 to +7.53) | 0.00 (0.00 to 0.00) |
| Opus 5.5 | +1.40 (+0.03 to +2.97) | **+1.73 (+0.47 to +3.10)** | +5.67 (+4.10 to +7.43) | +0.10 (−0.40 to +0.67) |

Every run's numbers, tokens and per-place hits are in [TABLES.md](TABLES.md), generated from the four run files, and in each run's folder.

## The plan's rule, and what it says

The plan was fixed before any paid run. For a model, graph **beats** flat (or placebo) when the 95% paired interval of the difference lies entirely above 0. The primary model is Sonnet 5.5. The claim "the graph tools help Claude forecast real arrivals" needs graph to beat both flat and placebo on Sonnet; Haiku and Opus are replications.

- **Graph against placebo: a win in all three models.** The same tools on shuffled routes found 2.4 to 3.9 per 100 picks against about 5.6. So the forecasts come from the learned routes, not from having graph-shaped tools.
- **Graph against flat: not a win on Sonnet, the primary model, nor on Haiku.** Both intervals include 0. On Opus, a single run, the interval just clears 0 (+0.03). That is part of the replications and doesn't change the primary result.
- **So the plan's claim is not met.** On real arrivals, Claude with the graph did better than Claude with shuffled routes or no tools. It did not do clearly better than Claude with a flat table of the same records.

## What the arms did

- **graph.** Claude mostly called `likely_next` and returned its list: 95% of Sonnet's picks, 100% of Haiku's and 84% of Opus's were in STOWAWAY's own top 100. It scored what that list scores. The reference line is 5.53 per 100, and the difference from the list is within ±0.1 per 100 in every model. Claude did not improve on the list, and the 16% of picks where Opus departed from it added nothing measurable.
- **flat.** Claude worked out a rule of its own. It ranked species by how many places on the same continent (or sub-region) had recorded them recently, since about 1985, and dropped those already in the place. In one Sonnet answer: "I took species with first records in European places since 1985, then removed any already recorded in P579. The more European places a species had reached in that window, the higher I ranked it."
  - That recency-weighted neighbour rule did much better than the registered neighbour rule (2.83 per 100).
  - In the first 20 picks it did better than the graph arm in all three models: 8.6, 8.9 and 7.7 against 6.0, 6.0 and 6.5. This is a secondary metric with wide intervals.
  - It cost about three times as much (Sonnet $10.77 against $3.54).
  - It sometimes ran out of rounds before answering: 8 of 90 Sonnet tasks and 9 of 30 Opus tasks hit the 12-round limit. Each counts as 0 hits, as the plan says, which lowers flat's score, most of all on Opus.
- **placebo.** Claude used the placebo's `likely_next` much less (23% to 33% overlap) and found 2.4 to 3.9 per 100. Opus scored highest of the three there.
- **none.** Claude found 0 hits in every model and run. With no data it could only make up codes, and none was a real arrival. That is what the blinding should give.

## Reference lines

These come from [`results/scorecard.json`](../scorecard.json), the registered back-test, on the same 30 places and N. They are not recomputed.

| Method | Hits per 100 picks, top 100 | Hits per 100 picks, top 20 |
| --- | --- | --- |
| STOWAWAY's sealed 2000 list | 5.53 (166 hits) | 6.00 (36 hits) |
| Neighbour rule | 2.83 (85 hits) | 3.50 (21 hits) |
| Size rule | 2.07 (62 hits) | 2.33 (14 hits) |
| Chance | 0.34 | 0.34 |

## Blinding and cutoff checks

All four runs passed every check.

- **Time.** In every run the latest year in the graph, the placebo graph and the flat table was 2000. The routes are `routes-2000.json`, learned 1991–2000.
- **Same as the site's own list.** In every run, on each of the 30 places, `likely_next` on the coded graph gave the same ranked scores as the site's own sealed 2000 watch list on the real graph. The species were the same on 29 places. On the 30th they differ only among species tied in score at rank 100: ties are broken here by code and there by the dataset's alphabetical id, so the coded list holds 167 hits where the real one holds 166.
- **The grader.** Graded here, the site's list scores exactly the scorecard's 166 hits in the top 100 and 36 in the top 20. That checks the grader and the record of what arrived.
- **Names sent to the model.** Before each run, every system prompt, tool description and question was scanned for any of the dataset's scientific names, common names and place names, and for GBIF keys of 6 or more digits. None were found.
- **Tool results.** During the runs, 3,463 tool results were scanned before going back to the model. None carried a real name or key; a hit would have stopped the run.
- **Graph contents.** The graph carries only `(:Species {code, group})`, `(:Place {code, continent, subregion})`, `[:RECORDED_IN {year}]` and `[:ROUTE {group, q, moved, eligible}]`.
- **Names the model wrote itself.** The model was told not to try to work out real names.
  - In the first Sonnet run all 10 flags were false. They came from the base64 signatures of thinking blocks (see the plan note below), and a rescan of the transcript found no real names.
  - In Sonnet runs 2 and 3 there was one false flag (the English word "animal") and one real guess. In one flat answer Sonnet wrote that a place "looks like a Canada-type place, but that is a guess from its record counts". The species stayed coded, so knowing a place cannot point to which codes arrived.
  - In the Haiku and Opus runs there were no flags.
- **The dry run.** A scripted model with no network and no key passed on all 30 places before any paid run. So do the unit tests in [`arrivals.test.ts`](../../apps/web/src/eval/arrivals/arrivals.test.ts), which scan every message of a dry run for real names.

## Limits

- **Thinking.** The plan said "no extended thinking", which was wrong. The requests set no thinking option, as in the existing agent test, and these models think by default without returning the text. Every arm and model ran at its default. Dated note in the plan.
- **The plan's hash.**
  - The plan was committed in 7e8ced3 and pushed before the first paid run. SHA-256 `8ccc750636ec04be12bbfa0161a6944d8bce0c2f7d3c07d90edbc4df5133f3c8`.
  - After the first Sonnet run, and before any other, a dated note was added at the end in 55b1d07. It fixes the false name flags above (a reporting fix) and corrects the thinking sentence. The file's SHA-256 is now `38da45c2d955b885e2f6218df1904ac58b11603087dec2a7680dee3c74cfe99e`, and each run records the hash it ran under.
  - Rebasing this branch onto main renamed the commits (7e8ced3 is now 79147ac and 55b1d07 is now b8d4853). The file is byte for byte the same.
- **Blinding hides names, not structure.** A model could still try to recognise a place or species from its pattern of records. Once in 840 tasks it guessed a place; it never named a species.
- **Copying the list.** `likely_next` is STOWAWAY's own score, so a graph arm that returns it scores about what STOWAWAY's list scores. The test asks whether Claude with the graph does better than Claude without it, and the overlap column shows how much it copied.
- **Flat answers that ran out of rounds** count as 0 hits, as planned. This is a real cost of the flat arm, but it also widens the gap, most of all on Opus.
- **What a first record is.** It is when a species was noticed and published, which can be years after it arrived.
- **Size.** There is one cutoff (2000) and 30 places, and the intervals are over places. Opus ran once.
- **Authorship.** We wrote the prompt, the tools and the grader.

## Cost

$35.43 in all, against a limit of $60 for the whole test. Sonnet's three runs cost $18.80, Haiku's three $1.02 and Opus's one $15.62. Every run stayed under its own cap.

| Run | Model | Runs | GitHub Actions run | Cost | Cap | Folder |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Sonnet 5.5 | 1 | [48636390746](https://github.com/harshbhx/relate-hackathon-audit/actions/runs/48636390746) | $6.21 | $15 | [claude-sonnet-5-5](claude-sonnet-5-5/ARRIVALS-EVAL.md) |
| 2 | Haiku 5.5 | 3 | [48639612111](https://github.com/harshbhx/relate-hackathon-audit/actions/runs/48639612111) | $1.02 | $3 | [claude-haiku-5-5](claude-haiku-5-5/ARRIVALS-EVAL.md) |
| 3 | Opus 5.5 | 1 | [48639618218](https://github.com/harshbhx/relate-hackathon-audit/actions/runs/48639618218) | $15.62 | $18 | [claude-opus-5-5](claude-opus-5-5/ARRIVALS-EVAL.md) |
| 4 | Sonnet 5.5 | 2 | [48639685706](https://github.com/harshbhx/relate-hackathon-audit/actions/runs/48639685706) | $12.58 | $14 | [claude-sonnet-5-5-reps-2-3](claude-sonnet-5-5-reps-2-3/ARRIVALS-EVAL.md) |

## Reproduce

Run these from `apps/web`:

- `node --experimental-strip-types scripts/arrivals-eval.mts --dry-run` runs the scripted model: no network, no key, about 4 minutes.
- `node --experimental-strip-types scripts/arrivals-eval.mts --model claude-sonnet-5-5 --max-usd 15` does a real run with `ANTHROPIC_API_KEY`, which is read only from the environment.
- `node --experimental-strip-types scripts/arrivals-eval.mts --report ../../results/arrivals-2026-12-11` rebuilds [TABLES.md](TABLES.md) from the run files.

The code is in [`apps/web/src/eval/arrivals/`](../../apps/web/src/eval/arrivals) and [`apps/web/scripts/arrivals-eval.mts`](../../apps/web/scripts/arrivals-eval.mts).
