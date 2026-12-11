# Arrivals test: forecasting real first records of 2001–2010 from coded records up to 2000

2026-12-10 20:48 UTC · model `claude-opus-5-5` · 30 places × 4 arms × 1 run · 100 picks per place · commit `55b1d07` · plan SHA-256 `38da45c2d955b885e2f6218df1904ac58b11603087dec2a7680dee3c74cfe99e`

Spent $15.62 of a $18.00 cap.

## Result

| Arm | Hits per 100 picks (top 100) | 95% CI over places | Hits per 100 in the first 20 | Places · picks graded | Unknown / already-there picks | Overlap with STOWAWAY's list | Tool calls per place | Tokens in / out | Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| graph: 7 Relate/Cypher tools on the coded graph to 2000 | **5.67** (170 hits) | 4.10–7.40 | 6.50 (4.33–8.83) | 30 · 3,000 | 0 / 0 | 84% | 5.4 | 1.41M / 62.5k | $3.43 |
| flat: the same coded records as tables, one filter tool | **4.27** (128 hits) | 2.97–5.63 | 7.67 (4.83–10.67) | 30 · 3,000 | 0 / 0 | 20% | 11.6 | 3.22M / 202.9k | $7.52 |
| none: no tools | **0.00** (0 hits) | 0.00–0.00 | 0.00 (0.00–0.00) | 30 · 3,000 | 3000 / 0 | 0% | 0.0 | 17.3k / 18.0k | $0.445 |
| placebo: the same 7 tools, routes from random places | **3.93** (118 hits) | 2.97–5.00 | 5.00 (2.83–7.50) | 30 · 3,000 | 0 / 0 | 33% | 6.8 | 2.07M / 84.0k | $4.23 |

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
| graph − flat | 30 | **+1.40** | +0.03–+2.97 |
| graph − placebo | 30 | **+1.73** | +0.47–+3.10 |
| graph − none | 30 | **+5.67** | +4.10–+7.43 |
| flat − none | 30 | **+4.27** | +2.97–+5.67 |
| placebo − flat | 30 | **-0.33** | -1.67–+1.07 |
| graph − STOWAWAY's list (recomputed) | 30 | **+0.10** | -0.40–+0.67 |

Not a plain answer: flat: 9 turn_limit; flat: 1 truncated. Timeouts, errors and skipped tasks are left out of the scores; the rest are graded on whatever ANSWER line they gave (none = 0 hits).

## Every place

Hits in the top 100 per place; several runs are separated by a slash.

| Place | Continent · sub-region | Arrived 2001–2010 | STOWAWAY's list | graph | flat | none | placebo |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P557 | North America · Northern America | 88 | 1 | 1 | 4 | 0 | 4 |
| P530 | Oceania · Australasia | 109 | 4 | 4 | 0 (turn_limit) | 0 | 2 |
| P628 | Oceania · Australasia | 33 | 0 | 0 | 0 (turn_limit) | 0 | 2 |
| P913 | Europe · Europe | 62 | 1 | 2 | 5 | 0 | 5 |
| P579 | Europe · Europe | 202 | 9 | 10 | 0 (turn_limit) | 0 | 5 |
| P930 | Europe · Europe | 178 | 11 | 11 | 8 | 0 | 12 |
| P267 | Oceania · Pacific | 93 | 2 | 2 | 0 (turn_limit) | 0 | 5 |
| P248 | Asia · Eastern Asia | 65 | 3 | 3 | 0 (turn_limit) | 0 | 1 |
| P723 | Europe · Europe | 48 | 13 | 13 | 10 | 0 | 9 |
| P186 | Europe · Europe | 68 | 7 | 7 | 7 | 0 | 2 |
| P459 | Africa · Sub-Saharan Africa | 43 | 0 | 2 | 4 | 0 | 0 |
| P573 | Europe · Europe | 78 | 6 | 7 | 11 | 0 | 6 |
| P614 | Europe · Europe | 53 | 2 | 2 | 5 | 0 | 3 |
| P998 | North America · Northern America | 23 | 1 | 2 | 0 (turn_limit) | 0 | 1 |
| P259 | Europe · Europe | 112 | 13 | 13 | 11 | 0 | 4 |
| P454 | Asia · Eastern Asia | 49 | 0 | 0 | 4 | 0 | 1 |
| P731 | Africa · Sub-Saharan Africa | 64 | 1 | 1 | 2 | 0 | 2 |
| P641 | Europe · Europe | 38 | 3 | 3 | 7 | 0 | 6 |
| P498 | South America · Southern America | 40 | 4 | 4 | 2 | 0 | 3 |
| P658 | Europe · Europe | 170 | 15 | 12 | 7 | 0 | 4 |
| P648 | Asia · Southern Asia | 20 | 1 | 1 | 0 (turn_limit) | 0 | 2 |
| P204 | Europe · Europe | 110 | 3 | 3 | 0 (truncated) | 0 | 5 |
| P316 | Europe · Europe | 34 | 6 | 6 | 4 | 0 | 0 |
| P895 | Europe · Europe | 61 | 7 | 7 | 6 | 0 | 4 |
| P866 | Europe · Europe | 15 | 4 | 4 | 6 | 0 | 4 |
| P467 | Europe · Europe | 28 | 1 | 7 | 7 | 0 | 2 |
| P258 | Europe · Europe | 35 | 6 | 6 | 6 | 0 | 6 |
| P221 | Europe · Europe | 196 | 18 | 17 | 12 | 0 | 6 |
| P806 | Asia · Eastern Asia | 167 | 18 | 16 | 0 (turn_limit) | 0 | 11 |
| P832 | North America · Northern America | 23 | 7 | 4 | 0 (turn_limit) | 0 | 1 |

## Checks

- Time: the graph holds 71,334 first records of 23,750 species in 265 places; latest year in the graph 2000, in the placebo graph 2000, in the flat table 2000. Routes: 31,144 from routes-2000.json, learned 1991–2000.
- Names: property keys in the graph: (:Place) {code, continent, subregion}; (:Species) {code, group}; [:RECORDED_IN] {year}; [:ROUTE] {eligible, group, moved, q}. Flat columns: places (place, subregion, continent); species (species, group); first_records (species, group, place, subregion, continent, year).
- Prompts, tool descriptions and questions scanned for real names before the run: none found. Tool results scanned during the run: 717, none carried a real name (a hit stops the run).
- Against the site: on each of the 30 places, likely_next on the coded graph gave the same ranked scores as the site's own sealed 2000 watch list (queries/watchlist.cypher on the real graph), and the same species on 29; on 1 the species differ only among ties in score at rank 100 (broken here by code, there by the dataset's alphabetical id). The site's list graded here: 166 hits in the top 100 and 36 in the top 20 (scorecard: 166 and 36). The coded list: 167 and 36. Parity check passed.

## Run

Command: `node --experimental-strip-types scripts/arrivals-eval.mts --max-usd 18 --arms graph,flat,none,placebo --model claude-opus-5-5 --out ../../results/arrivals-2026-12-11/claude-opus-5-5`. Prices: {"claude-opus-5-5":{"input":4,"output":20,"cache_write":5,"cache_read":0.2},"per":"USD per million tokens","as_of":"2026-11-03"}. Per-task cap $1.20; key check $0.000. Codes seed 20261211; placebo seed 20261203.
