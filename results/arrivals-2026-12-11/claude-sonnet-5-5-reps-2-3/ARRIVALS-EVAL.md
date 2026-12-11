# Arrivals test: forecasting real first records of 2001–2010 from coded records up to 2000

2026-12-10 20:52 UTC · model `claude-sonnet-5-5` · 30 places × 4 arms × 2 runs · 100 picks per place · commit `55b1d07` · plan SHA-256 `38da45c2d955b885e2f6218df1904ac58b11603087dec2a7680dee3c74cfe99e`

Spent $12.58 of a $14.00 cap.

## Result

| Arm | Hits per 100 picks (top 100) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graph: 7 Relate/Cypher tools on the coded graph to 2000 | **5.58** (335 hits) | 3.85–7.57 | 6.00 (4.00–8.17) | 30 · 6,000 | 0 / 0 | 94% | 3.9 | 1.48M / 70.8k | $2.37 |
| flat: the same coded records as tables, one filter tool | **4.85** (291 hits) | 3.63–6.12 | 8.58 (5.83–11.50) | 30 · 6,000 | 0 / 23 | 23% | 10.0 | 4.98M / 408.6k | $7.25 |
| none: no tools | **0.00** (0 hits) | 0.00–0.00 | 0.00 (0.00–0.00) | 30 · 6,000 | 5988 / 1 | 0% | 0.0 | 34.6k / 36.2k | $0.448 |
| placebo: the same 7 tools, routes from random places | **2.62** (157 hits) | 1.83–3.63 | 3.00 (1.50–4.67) | 30 · 6,000 | 0 / 0 | 24% | 4.0 | 1.52M / 79.6k | $2.51 |

## Reference lines (from results/scorecard.json, the registered back-test, same 30 places)

| Method | Hits per 100 picks, top 100 | Hits per 100 picks, top 20 |
| --- | --- | --- |
| STOWAWAY's sealed 2000 list (registered back-test) | 5.53 (166 hits) | 6.00 (36 hits) |
| Neighbour rule (registered back-test) | 2.83 (85) | 3.50 (21) |
| Size rule (registered back-test) | 2.07 (62) | 2.33 (14) |
| Chance (share of candidates that arrived) | 0.34 | 0.34 |

## Paired differences

| Difference (hits per 100 picks, top 100) | Places | Difference | 95% CI (paired bootstrap over places) |
| --- | --- | --- | --- |
| graph − flat | 30 | **+0.73** | -0.50–+2.02 |
| graph − placebo | 30 | **+2.97** | +1.58–+4.43 |
| graph − none | 30 | **+5.58** | +3.85–+7.53 |
| flat − none | 30 | **+4.85** | +3.63–+6.15 |
| placebo − flat | 30 | **-2.23** | -3.30–-1.15 |
| graph − STOWAWAY's list (recomputed) | 30 | **+0.02** | -0.12–+0.17 |

Not a plain answer: flat: 5 turn_limit; placebo: 1 no_answer. Timeouts, errors and skipped tasks are left out of the scores; the rest are graded on whatever ANSWER line they gave (none = 0 hits).

The model wrote a real species or place name (it was asked not to guess) in: flat 2 task(s). See model_named in the JSON.

## Every place

Hits in the top 100 per place; several runs are separated by a slash.

| Place | Continent · sub-region | Arrived 2001–2010 | STOWAWAY's list | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P557 | North America · Northern America | 88 | 1 | 0 / 1 | 0 (turn_limit) / 0 (turn_limit) | 0 / 0 | 3 / 3 |
| P530 | Oceania · Australasia | 109 | 4 | 4 / 4 | 0 (turn_limit) / 0 (turn_limit) | 0 / 0 | 1 / 1 |
| P628 | Oceania · Australasia | 33 | 0 | 0 / 0 | 2 / 2 | 0 / 0 | 2 / 2 |
| P913 | Europe · Europe | 62 | 1 | 2 / 1 | 4 / 5 | 0 / 0 | 5 / 2 |
| P579 | Europe · Europe | 202 | 9 | 9 / 9 | 12 / 10 | 0 / 0 | 5 / 5 |
| P930 | Europe · Europe | 178 | 11 | 11 / 11 | 6 / 8 | 0 / 0 | 0 / 3 |
| P267 | Oceania · Pacific | 93 | 2 | 2 / 1 | 2 / 2 | 0 / 0 | 4 / 4 |
| P248 | Asia · Eastern Asia | 65 | 3 | 3 / 3 | 0 (turn_limit) / 1 | 0 / 0 | 1 / 1 |
| P723 | Europe · Europe | 48 | 13 | 13 / 13 | 8 / 9 | 0 / 0 | 5 / 5 |
| P186 | Europe · Europe | 68 | 7 | 7 / 7 | 7 / 4 | 0 / 0 | 2 / 2 |
| P459 | Africa · Sub-Saharan Africa | 43 | 0 | 0 / 0 | 4 / 1 | 0 / 0 | 0 / 0 |
| P573 | Europe · Europe | 78 | 6 | 6 / 6 | 10 / 8 | 0 / 0 | 2 / 2 |
| P614 | Europe · Europe | 53 | 2 | 2 / 2 | 5 / 3 | 0 / 0 | 1 / 1 |
| P998 | North America · Northern America | 23 | 1 | 1 / 1 | 1 / 2 | 0 / 0 | 0 / 0 |
| P259 | Europe · Europe | 112 | 13 | 13 / 13 | 12 / 8 | 0 / 0 | 3 / 3 |
| P454 | Asia · Eastern Asia | 49 | 0 | 0 / 0 | 0 / 3 | 0 / 0 | 1 / 1 |
| P731 | Africa · Sub-Saharan Africa | 64 | 1 | 1 / 1 | 2 / 1 | 0 / 0 | 2 / 2 |
| P641 | Europe · Europe | 38 | 3 | 3 / 3 | 8 / 9 | 0 / 0 | 3 / 3 |
| P498 | South America · Southern America | 40 | 4 | 4 / 4 | 2 / 2 | 0 / 0 | 3 / 3 |
| P658 | Europe · Europe | 170 | 15 | 15 / 13 | 5 / 6 | 0 / 0 | 4 / 4 |
| P648 | Asia · Southern Asia | 20 | 1 | 1 / 1 | 3 / 2 | 0 / 0 | 2 / 2 |
| P204 | Europe · Europe | 110 | 3 | 3 / 3 | 6 / 7 | 0 / 0 | 1 / 1 |
| P316 | Europe · Europe | 34 | 6 | 6 / 6 | 4 / 5 | 0 / 0 | 0 / 0 |
| P895 | Europe · Europe | 61 | 7 | 7 / 7 | 3 / 2 | 0 / 0 | 4 / 4 |
| P866 | Europe · Europe | 15 | 4 | 4 / 4 | 6 / 6 | 0 / 0 | 1 / 1 |
| P467 | Europe · Europe | 28 | 1 | 1 / 4 | 7 / 7 | 0 / 0 | 2 / 2 |
| P258 | Europe · Europe | 35 | 6 | 7 / 5 | 5 / 5 | 0 / 0 | 0 (no_answer) / 2 |
| P221 | Europe · Europe | 196 | 18 | 19 / 18 | 13 / 13 | 0 / 0 | 6 / 6 |
| P806 | Asia · Eastern Asia | 167 | 18 | 18 / 18 | 10 / 11 | 0 / 0 | 14 / 13 |
| P832 | North America · Northern America | 23 | 7 | 7 / 7 | 2 / 0 | 0 / 0 | 1 / 1 |

## Checks

- Time: the graph holds 71,334 first records of 23,750 species in 265 places; latest year in the graph 2000, in the placebo graph 2000, in the flat table 2000. Routes: 31,144 from routes-2000.json, learned 1991–2000.
- Names: property keys in the graph: (:Place) {code, continent, subregion}; (:Species) {code, group}; [:RECORDED_IN] {year}; [:ROUTE] {eligible, group, moved, q}. Flat columns: places (place, subregion, continent); species (species, group); first_records (species, group, place, subregion, continent, year).
- Prompts, tool descriptions and questions scanned for real names before the run: none found. Tool results scanned during the run: 1,073, none carried a real name (a hit stops the run).
- Against the site: on each of the 30 places, likely_next on the coded graph gave the same ranked scores as the site's own sealed 2000 watch list (queries/watchlist.cypher on the real graph), and the same species on 29; on 1 the species differ only among ties in score at rank 100 (broken here by code, there by the dataset's alphabetical id). The site's list graded here: 166 hits in the top 100 and 36 in the top 20 (scorecard: 166 and 36). The coded list: 167 and 36. Parity check passed.

## Run

Command: `node --experimental-strip-types scripts/arrivals-eval.mts --max-usd 14 --arms graph,flat,none,placebo --model claude-sonnet-5-5 --reps 2 --out ../../results/arrivals-2026-12-11/claude-sonnet-5-5-reps-2-3`. Prices: {"claude-sonnet-5-5":{"input":2,"output":10,"cache_write":2.5,"cache_read":0.1},"per":"USD per million tokens","as_of":"2026-11-03"}. Per-task cap $0.600; key check $0.000. Codes seed 20261211; placebo seed 20261203.
